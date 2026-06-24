import { Module } from "@nestjs/common";
import { BookingModule } from "../booking/booking.module";
import { BookingHistoryUseCase } from "../booking/application/ports/in/booking.use-cases";
import { CatalogModule } from "../catalog/catalog.module";
import { CatalogReads } from "../catalog/application/ports/in/catalog-reads.port";
import { MemberDirectory } from "../members/application/ports/in/member-directory.port";
import { MembersModule } from "../members/members.module";
import { ClubNotesService } from "./application/club-notes.service";
import {
  ListClubNotesUseCase,
  PostClubNoteUseCase,
} from "./application/ports/in/club-notes.use-cases";
import { ClubNoteRepository } from "./application/ports/out/club-note.repository";
import { ClubNotesController } from "./infrastructure/http/club-notes.controller";
import { PrismaClubNoteRepository } from "./infrastructure/persistence/prisma-club-note.repository";

// Thin context above members, catalog and booking — depends one-way on all three
// published ports, none depend on it. Owns club_notes; the repository is internal.
@Module({
  imports: [MembersModule, CatalogModule, BookingModule],
  controllers: [ClubNotesController],
  providers: [
    { provide: ClubNoteRepository, useClass: PrismaClubNoteRepository },
    {
      provide: ClubNotesService,
      useFactory: (
        repo: ClubNoteRepository,
        members: MemberDirectory,
        catalog: CatalogReads,
        bookings: BookingHistoryUseCase,
      ) => new ClubNotesService(repo, members, catalog, bookings),
      inject: [ClubNoteRepository, MemberDirectory, CatalogReads, BookingHistoryUseCase],
    },
    { provide: ListClubNotesUseCase, useExisting: ClubNotesService },
    { provide: PostClubNoteUseCase, useExisting: ClubNotesService },
  ],
})
export class ClubNotesModule {}
