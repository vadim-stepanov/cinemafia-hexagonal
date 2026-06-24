import { Module } from "@nestjs/common";
import { MemberDirectory } from "../members/application/ports/in/member-directory.port";
import { MembersModule } from "../members/members.module";
import { DomainEventPublisher } from "../shared/kernel/domain/domain-event-publisher";
import { CreateSupportTicketService } from "./application/create-support-ticket.service";
import { CreateSupportTicketUseCase } from "./application/ports/in/create-support-ticket.use-case";
import { SupportTicketRepository } from "./application/ports/out/support-ticket.repository";
import { SupportController } from "./infrastructure/http/support.controller";
import { PrismaSupportTicketRepository } from "./infrastructure/persistence/prisma-support-ticket.repository";

// Thin emulated context: owns support_tickets, links to a member through the
// members port, and publishes SupportTicketCreated for the notifications listener.
@Module({
  imports: [MembersModule],
  controllers: [SupportController],
  providers: [
    { provide: SupportTicketRepository, useClass: PrismaSupportTicketRepository },
    {
      provide: CreateSupportTicketUseCase,
      useFactory: (
        tickets: SupportTicketRepository,
        members: MemberDirectory,
        events: DomainEventPublisher,
      ) => new CreateSupportTicketService(tickets, members, events),
      inject: [SupportTicketRepository, MemberDirectory, DomainEventPublisher],
    },
  ],
})
export class SupportModule {}
