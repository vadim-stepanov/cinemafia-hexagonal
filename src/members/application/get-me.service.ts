import { EntitlementsResolver } from "../../shared/kernel/domain/entitlements.resolver";
import { NotFoundError } from "../../shared/kernel/domain/errors";
import { GetMeQuery, GetMeUseCase, MeResult } from "./ports/in/get-me.use-case";
import { MemberRepository } from "./ports/out/member.repository";

// Use-case implementation: framework-free (no @nestjs/*). It
// orchestrates the driven port (MemberRepository) and the signature domain
// service (EntitlementsResolver); wired via useFactory in members.module.ts.
export class GetMeService implements GetMeUseCase {
  constructor(
    private readonly members: MemberRepository,
    private readonly entitlements: EntitlementsResolver,
  ) {}

  async execute({ userId }: GetMeQuery): Promise<MeResult> {
    const member = await this.members.findByUserId(userId);
    if (!member) {
      throw new NotFoundError(`No member profile for user ${userId}`);
    }

    const entitlements = this.entitlements.resolve(
      member.membership
        ? { tier: member.membership.tier, status: member.membership.status }
        : null,
      member.loyaltyDegree,
    );

    return {
      userId: member.userId,
      displayName: member.displayName,
      loyaltyDegree: member.loyaltyDegree,
      membership: member.membership
        ? {
            tier: member.membership.tier,
            status: member.membership.status,
            validUntil: member.membership.validUntil,
          }
        : null,
      entitlements,
    };
  }
}
