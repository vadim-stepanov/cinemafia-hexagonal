import { Entitlements } from "../../../../shared/kernel/domain/entitlements.resolver";
import { MembershipStatus, MembershipTier } from "../../../../shared/kernel/domain/membership";

// Driving (input) port + its command/result types. The HTTP adapter maps the
// transport DTO into GetMeQuery and the MeResult back into the response DTO; the
// use-case never sees transport types (the #3 DTO↔command decoupling).
export interface GetMeQuery {
  userId: string;
}

export interface MeMembershipResult {
  tier: MembershipTier;
  status: MembershipStatus;
  validUntil: Date;
}

export interface MeResult {
  userId: string;
  displayName: string;
  loyaltyDegree: number;
  membership: MeMembershipResult | null;
  entitlements: Entitlements;
}

export abstract class GetMeUseCase {
  abstract execute(query: GetMeQuery): Promise<MeResult>;
}
