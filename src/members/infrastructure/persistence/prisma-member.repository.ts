import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../shared/infrastructure/persistence/prisma.service";
import { MemberName, MemberRepository } from "../../application/ports/out/member.repository";
import { Member } from "../../domain/member";

// Driven adapter: implements the MemberRepository port over Prisma and maps the
// persistence row into the domain Member at the boundary.
@Injectable()
export class PrismaMemberRepository extends MemberRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByUserId(userId: string): Promise<Member | null> {
    const row = await this.prisma.member.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        displayName: true,
        loyaltyDegree: true,
        membership: { select: { tier: true, status: true, validUntil: true } },
      },
    });
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      userId: row.userId,
      displayName: row.displayName,
      loyaltyDegree: row.loyaltyDegree,
      membership: row.membership
        ? {
            tier: row.membership.tier,
            status: row.membership.status,
            validUntil: row.membership.validUntil,
          }
        : null,
    };
  }

  async incrementLoyaltyDegree(memberId: string, by: number): Promise<void> {
    await this.prisma.member.update({
      where: { id: memberId },
      data: { loyaltyDegree: { increment: by } },
    });
  }

  findDisplayNamesByIds(ids: string[]): Promise<MemberName[]> {
    return this.prisma.member.findMany({
      where: { id: { in: ids } },
      select: { id: true, displayName: true },
    });
  }
}
