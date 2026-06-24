import { SupportTicket } from "../../../domain/support-ticket";

export interface CreateSupportTicketCommand {
  userId: string;
  subject: string;
  body: string;
}

export abstract class CreateSupportTicketUseCase {
  abstract create(command: CreateSupportTicketCommand): Promise<SupportTicket>;
}
