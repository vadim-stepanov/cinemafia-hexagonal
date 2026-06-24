import { MemberDirectory } from "../../members/application/ports/in/member-directory.port";
import { DomainEventPublisher } from "../../shared/kernel/domain/domain-event-publisher";
import { SupportTicket } from "../domain/support-ticket";
import { SupportTicketCreated } from "../domain/events";
import {
  CreateSupportTicketCommand,
  CreateSupportTicketUseCase,
} from "./ports/in/create-support-ticket.use-case";
import { SupportTicketRepository } from "./ports/out/support-ticket.repository";

// Use-case (framework-free). Links the ticket to a member profile if there is
// one (resolved through the members port) and publishes SupportTicketCreated for
// the notifications listener.
export class CreateSupportTicketService implements CreateSupportTicketUseCase {
  constructor(
    private readonly tickets: SupportTicketRepository,
    private readonly members: MemberDirectory,
    private readonly events: DomainEventPublisher,
  ) {}

  async create(command: CreateSupportTicketCommand): Promise<SupportTicket> {
    const member = await this.members.findForBooking(command.userId);
    const ticket = await this.tickets.create(member?.id ?? null, command.subject, command.body);

    this.events.publish(new SupportTicketCreated(ticket.id, command.userId, ticket.subject));

    return ticket;
  }
}
