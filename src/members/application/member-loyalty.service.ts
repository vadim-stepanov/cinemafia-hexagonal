import { MemberLoyalty } from "./ports/in/member-loyalty.port";
import { MemberRepository } from "./ports/out/member.repository";

// Use-case implementation: framework-free, wired via useFactory.
export class MemberLoyaltyService implements MemberLoyalty {
  constructor(private readonly members: MemberRepository) {}

  increment(memberId: string, by: number): Promise<void> {
    return this.members.incrementLoyaltyDegree(memberId, by);
  }
}
