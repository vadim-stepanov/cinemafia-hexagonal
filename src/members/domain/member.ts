import { MembershipStatus, MembershipTier } from "../../shared/kernel/domain/membership";

// Domain types for the members context — plain TS, no framework, no Prisma. The
// persistence adapter maps its rows into these at the boundary.

export interface MemberMembership {
  tier: MembershipTier;
  status: MembershipStatus;
  validUntil: Date;
}

export interface Member {
  id: string;
  userId: string;
  displayName: string;
  loyaltyDegree: number;
  membership: MemberMembership | null;
}
