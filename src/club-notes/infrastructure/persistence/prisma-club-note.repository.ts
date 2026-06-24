import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../shared/infrastructure/persistence/prisma.service";
import { ClubNoteRepository } from "../../application/ports/out/club-note.repository";
import { ClubNote } from "../../domain/club-note";

const select = { id: true, body: true, createdAt: true, memberId: true };

@Injectable()
export class PrismaClubNoteRepository extends ClubNoteRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listForSession(sessionId: string): Promise<ClubNote[]> {
    return this.prisma.clubNote.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      select,
    });
  }

  create(memberId: string, sessionId: string, body: string): Promise<ClubNote> {
    return this.prisma.clubNote.create({ data: { memberId, sessionId, body }, select });
  }
}
