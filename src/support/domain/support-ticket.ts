export type SupportTicketStatus = "OPEN" | "CLOSED";

export const SUPPORT_TICKET_STATUSES: readonly SupportTicketStatus[] = ["OPEN", "CLOSED"];

export interface SupportTicket {
  id: string;
  subject: string;
  body: string;
  status: SupportTicketStatus;
  createdAt: Date;
}
