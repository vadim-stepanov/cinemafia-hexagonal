import {
  BASE_GUEST_QUOTA,
  DISCOUNT_PERCENT,
  EARLY_ACCESS_TIERS,
  LOYALTY_GUEST_BONUS_CAP,
  LOYALTY_GUEST_BONUS_PER_DEGREES,
} from "./entitlements.constants";
import { MembershipStatus, MembershipTier } from "./membership";

export interface MembershipSnapshot {
  tier: MembershipTier;
  status: MembershipStatus;
}

export interface Entitlements {
  effectiveGuestQuota: number;
  discountPercent: number;
  canEarlyAccess: boolean;
}

export interface SessionAccess {
  minLoyaltyDegree: number;
  earlyAccessUntil: Date | null;
}

/**
 * Signature domain logic: entitlements resolved from
 * (membership tier + loyalty degree). Pure and framework-free — the core's most
 * reusable piece, unit-tested without Nest or a database. Lives in the shared
 * kernel because both members and booking depend on it.
 */
export class EntitlementsResolver {
  resolve(membership: MembershipSnapshot | null, loyaltyDegree: number): Entitlements {
    const loyaltyBonus = Math.min(
      Math.floor(loyaltyDegree / LOYALTY_GUEST_BONUS_PER_DEGREES),
      LOYALTY_GUEST_BONUS_CAP,
    );

    // EXPIRED / absent membership grants no base — only loyalty-earned slots apply.
    if (!membership || membership.status !== "ACTIVE") {
      return { effectiveGuestQuota: loyaltyBonus, discountPercent: 0, canEarlyAccess: false };
    }

    return {
      effectiveGuestQuota: BASE_GUEST_QUOTA[membership.tier] + loyaltyBonus,
      discountPercent: DISCOUNT_PERCENT[membership.tier],
      canEarlyAccess: EARLY_ACCESS_TIERS[membership.tier],
    };
  }

  canAccessSession(
    loyaltyDegree: number,
    canEarlyAccess: boolean,
    session: SessionAccess,
    now: Date,
  ): boolean {
    if (loyaltyDegree < session.minLoyaltyDegree) {
      return false;
    }
    // Inside the early-access window only early-access members may enter.
    if (session.earlyAccessUntil && now < session.earlyAccessUntil && !canEarlyAccess) {
      return false;
    }
    return true;
  }
}
