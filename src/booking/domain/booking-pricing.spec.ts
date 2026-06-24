import { describe, expect, it } from "vitest";
import {
  applyDiscount,
  computeRefundCents,
  priceCabinCents,
  priceSeatsCents,
} from "./booking-pricing";

const prices = {
  basePriceStandardCents: 1500,
  basePriceReclinerCents: 2500,
  basePricePremiumCents: 4000,
};

describe("booking pricing", () => {
  it("applyDiscount floors the discounted amount", () => {
    expect(applyDiscount(1500, 10)).toBe(1350);
    expect(applyDiscount(1505, 10)).toBe(1355); // 1505 - floor(150.5) = 1505 - 150
    expect(applyDiscount(4000, 0)).toBe(4000);
  });

  it("prices seats by tier and applies the discount", () => {
    // STANDARD 1500 + PREMIUM 4000 = 5500, 10% off → 4950
    expect(priceSeatsCents(["STANDARD", "PREMIUM"], prices, 10)).toBe(4950);
  });

  it("prices a cabin with the discount", () => {
    expect(priceCabinCents(12000, 5)).toBe(11400);
  });
});

describe("computeRefundCents", () => {
  const startsAt = new Date("2026-06-20T18:00:00.000Z");

  it("full refund outside the window", () => {
    const now = new Date("2026-06-18T18:00:00.000Z"); // 48h before, window 24h
    expect(computeRefundCents(now, startsAt, 10000, 24, 50)).toBe(10000);
  });

  it("partial refund inside the window", () => {
    const now = new Date("2026-06-20T06:00:00.000Z"); // 12h before
    expect(computeRefundCents(now, startsAt, 10000, 24, 50)).toBe(5000);
  });
});
