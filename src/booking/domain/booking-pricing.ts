import { SeatTier } from "../../catalog/domain/session";

// Pure pricing/refund logic. Pricing is deliberately trivial;
// the signature lives in entitlements, not here.

export interface SeatPrices {
  basePriceStandardCents: number;
  basePriceReclinerCents: number;
  basePricePremiumCents: number;
}

export function applyDiscount(baseCents: number, discountPercent: number): number {
  return baseCents - Math.floor((baseCents * discountPercent) / 100);
}

export function priceSeatsCents(
  tiers: SeatTier[],
  prices: SeatPrices,
  discountPercent: number,
): number {
  const byTier: Record<SeatTier, number> = {
    STANDARD: prices.basePriceStandardCents,
    RECLINER: prices.basePriceReclinerCents,
    PREMIUM: prices.basePricePremiumCents,
  };
  const base = tiers.reduce((sum, tier) => sum + byTier[tier], 0);
  return applyDiscount(base, discountPercent);
}

export function priceCabinCents(cabinPriceCents: number, discountPercent: number): number {
  return applyDiscount(cabinPriceCents, discountPercent);
}

// Refund policy: full refund outside the window, partial inside,
// none implied after the session starts (the caller forbids that transition).
export function computeRefundCents(
  now: Date,
  startsAt: Date,
  totalCents: number,
  refundWindowHours: number,
  partialRefundPercent: number,
): number {
  const hoursBefore = (startsAt.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (hoursBefore >= refundWindowHours) {
    return totalCents;
  }
  return Math.floor((totalCents * partialRefundPercent) / 100);
}
