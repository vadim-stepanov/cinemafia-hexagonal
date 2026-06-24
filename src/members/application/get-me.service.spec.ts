import { describe, expect, it } from "vitest";
import { EntitlementsResolver } from "../../shared/kernel/domain/entitlements.resolver";
import { NotFoundError } from "../../shared/kernel/domain/errors";
import { Member } from "../domain/member";
import { GetMeService } from "./get-me.service";
import { MemberRepository } from "./ports/out/member.repository";

// Core tested with an in-memory driven adapter — no Nest, no Postgres.
class InMemoryMemberRepository extends MemberRepository {
  constructor(private readonly members: Member[]) {
    super();
  }

  findByUserId(userId: string): Promise<Member | null> {
    return Promise.resolve(this.members.find((m) => m.userId === userId) ?? null);
  }
  incrementLoyaltyDegree(): Promise<void> {
    return Promise.resolve();
  }
  findDisplayNamesByIds(): Promise<{ id: string; displayName: string }[]> {
    return Promise.resolve([]);
  }
}

function buildService(members: Member[]): GetMeService {
  return new GetMeService(new InMemoryMemberRepository(members), new EntitlementsResolver());
}

describe("GetMeService", () => {
  const proMember: Member = {
    id: "m1",
    userId: "u-pro",
    displayName: "Pro Fan",
    loyaltyDegree: 6,
    membership: {
      tier: "PRO",
      status: "ACTIVE",
      validUntil: new Date("2999-01-01T00:00:00.000Z"),
    },
  };

  it("returns the profile with resolved entitlements", async () => {
    const result = await buildService([proMember]).execute({ userId: "u-pro" });

    expect(result).toMatchObject({
      userId: "u-pro",
      displayName: "Pro Fan",
      loyaltyDegree: 6,
      membership: { tier: "PRO", status: "ACTIVE" },
      // PRO base 4 + loyalty bonus min(floor(6/3), 3) = 2 → 6
      entitlements: { effectiveGuestQuota: 6, discountPercent: 10, canEarlyAccess: true },
    });
  });

  it("resolves a member with no membership using loyalty only", async () => {
    const result = await buildService([
      { ...proMember, userId: "u-free", membership: null, loyaltyDegree: 9 },
    ]).execute({ userId: "u-free" });

    expect(result.membership).toBeNull();
    expect(result.entitlements).toEqual({
      effectiveGuestQuota: 3,
      discountPercent: 0,
      canEarlyAccess: false,
    });
  });

  it("throws NotFoundError when the user has no member profile", async () => {
    await expect(buildService([]).execute({ userId: "ghost" })).rejects.toBeInstanceOf(NotFoundError);
  });
});
