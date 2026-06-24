import { DomainEvent } from "../../shared/kernel/domain/domain-event-publisher";

export const SUPPORT_TICKET_CREATED = "support.ticket.created";

// Published when a ticket is opened; the notifications listener reacts to it.
export class SupportTicketCreated implements DomainEvent {
  readonly name = SUPPORT_TICKET_CREATED;

  constructor(
    readonly ticketId: string,
    readonly userId: string,
    readonly subject: string,
  ) {}
}
