import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../shared/infrastructure/persistence/prisma.service";
import { SupportTicketRepository } from "../../application/ports/out/support-ticket.repository";
import { SupportTicket } from "../../domain/support-ticket";

@Injectable()
export class PrismaSupportTicketRepository extends SupportTicketRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  create(memberId: string | null, subject: string, body: string): Promise<SupportTicket> {
    return this.prisma.supportTicket.create({
      data: { memberId, subject, body },
      select: { id: true, subject: true, body: true, status: true, createdAt: true },
    });
  }
}
