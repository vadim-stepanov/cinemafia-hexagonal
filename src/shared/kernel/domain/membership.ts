// Shared-kernel value types for the two status dimensions.
// Plain string unions — the domain never imports Prisma's generated enums; the
// persistence adapters map at their boundary. Lives in the kernel because the
// signature entitlement logic (its primary consumer) is cross-context.

export type MembershipTier = "BASIC" | "PLUS" | "PRO";
export type MembershipStatus = "ACTIVE" | "EXPIRED";

export const MEMBERSHIP_TIERS: readonly MembershipTier[] = ["BASIC", "PLUS", "PRO"];
export const MEMBERSHIP_STATUSES: readonly MembershipStatus[] = ["ACTIVE", "EXPIRED"];
