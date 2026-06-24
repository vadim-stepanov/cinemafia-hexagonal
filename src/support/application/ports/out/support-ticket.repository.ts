import { SupportTicket } from "../../../domain/support-ticket";

// Driven (output) port. memberId is nullable — anonymous tickets are allowed.
export abstract class SupportTicketRepository {
  abstract create(memberId: string | null, subject: string, body: string): Promise<SupportTicket>;
}
