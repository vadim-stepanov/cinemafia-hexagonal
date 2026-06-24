import { MemberDirectory, MemberForBooking } from "./ports/in/member-directory.port";
import { MemberName, MemberRepository } from "./ports/out/member.repository";

// Use-case implementation: framework-free, wired via useFactory.
export class MemberDirectoryService implements MemberDirectory {
  constructor(private readonly members: MemberRepository) {}

  async findForBooking(userId: string): Promise<MemberForBooking | null> {
    const member = await this.members.findByUserId(userId);
    if (!member) {
      return null;
    }
    return {
      id: member.id,
      loyaltyDegree: member.loyaltyDegree,
      membership: member.membership
        ? { tier: member.membership.tier, status: member.membership.status }
        : null,
    };
  }

  getDisplayNames(ids: string[]): Promise<MemberName[]> {
    return this.members.findDisplayNamesByIds(ids);
  }
}
