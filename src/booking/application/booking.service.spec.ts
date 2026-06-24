import { beforeEach, describe, expect, it } from "vitest";
import { CabinInfo, SeatInfo, SessionForBooking } from "../../catalog/domain/session";
import { MemberForBooking } from "../../members/application/ports/in/member-directory.port";
import { Clock } from "../../shared/kernel/domain/clock";
import { DomainEvent, DomainEventPublisher } from "../../shared/kernel/domain/domain-event-publisher";
import { EntitlementsResolver } from "../../shared/kernel/domain/entitlements.resolver";
import { ForbiddenError, PaymentRequiredError } from "../../shared/kernel/domain/errors";
import { BookingControl, BookingRecord } from "../domain/booking";
import { BOOKING_CONFIRMED } from "../domain/events";
import { BookingService } from "./booking.service";
import { BookingPolicy } from "./booking-policy";
import { CreateHoldInput, BookingRepository } from "./ports/out/booking.repository";
import { MemberPort } from "./ports/out/member.port";
import { PaymentGateway, PaymentOutcome, PaymentResult, RefundResult } from "./ports/out/payment-gateway";
import { SessionCatalogPort } from "./ports/out/session-catalog.port";

const POLICY: BookingPolicy = { holdTtlSeconds: 600, refundWindowHours: 24, partialRefundPercent: 50 };
const NOW = new Date("2026-06-15T12:00:00.000Z");

const proMember: MemberForBooking = {
  id: "m1",
  loyaltyDegree: 0,
  membership: { tier: "PRO", status: "ACTIVE" },
};

const session: SessionForBooking = {
  id: "s1",
  startsAt: new Date("2026-07-01T18:00:00.000Z"),
  hallId: "h1",
  minLoyaltyDegree: 0,
  earlyAccessUntil: null,
  basePriceStandardCents: 1500,
  basePriceReclinerCents: 2500,
  basePricePremiumCents: 4000,
  cabinPriceCents: 12000,
};

const seatA: SeatInfo = { id: "seatA", hallId: "h1", rowLabel: "A", number: 1, tier: "STANDARD" };

class FixedClock extends Clock {
  now(): Date {
    return NOW;
  }
}

class CapturingPublisher extends DomainEventPublisher {
  readonly events: DomainEvent[] = [];
  publish(event: DomainEvent): void {
    this.events.push(event);
  }
}

class StubPayment extends PaymentGateway {
  constructor(private readonly outcome: PaymentOutcome = "SUCCEEDED") {
    super();
  }
  charge(bookingId: string): Promise<PaymentResult> {
    return Promise.resolve({ outcome: this.outcome, providerRef: `pay_${bookingId}` });
  }
  refund(bookingId: string): Promise<RefundResult> {
    return Promise.resolve({ providerRef: `rfnd_${bookingId}` });
  }
}

class StubCatalog extends SessionCatalogPort {
  constructor(
    private readonly forBooking: SessionForBooking | null,
    private readonly seats: SeatInfo[] = [],
    private readonly cabin: CabinInfo | null = null,
  ) {
    super();
  }
  getSessionForBooking(): Promise<SessionForBooking | null> {
    return Promise.resolve(this.forBooking);
  }
  getSeatsByIds(ids: string[]): Promise<SeatInfo[]> {
    return Promise.resolve(this.seats.filter((s) => ids.includes(s.id)));
  }
  getCabinById(id: string): Promise<CabinInfo | null> {
    return Promise.resolve(this.cabin && this.cabin.id === id ? this.cabin : null);
  }
}

class StubMember extends MemberPort {
  constructor(private readonly member: MemberForBooking | null) {
    super();
  }
  findForBooking(): Promise<MemberForBooking | null> {
    return Promise.resolve(this.member);
  }
}

// In-memory driven adapter standing in for Postgres — the booking core runs with
// no database.
class InMemoryBookingRepository extends BookingRepository {
  private readonly store = new Map<string, BookingRecord>();
  private seq = 0;

  createHold(input: CreateHoldInput): Promise<string> {
    const id = `b${++this.seq}`;
    this.store.set(id, {
      id,
      memberId: input.memberId,
      sessionId: input.sessionId,
      cabinId: input.cabinId,
      status: "HELD",
      guestCount: input.guestCount,
      totalPriceCents: input.totalPriceCents,
      expiresAt: input.expiresAt,
      confirmedAt: null,
      cancelledAt: null,
      createdAt: NOW,
      seatIds: input.seatIds,
      payment: null,
    });
    return Promise.resolve(id);
  }
  findControl(id: string): Promise<BookingControl | null> {
    const r = this.store.get(id);
    return Promise.resolve(
      r
        ? {
            id: r.id,
            memberId: r.memberId,
            sessionId: r.sessionId,
            status: r.status,
            totalPriceCents: r.totalPriceCents,
            expiresAt: r.expiresAt,
          }
        : null,
    );
  }
  findRecord(id: string): Promise<BookingRecord | null> {
    return Promise.resolve(this.store.get(id) ?? null);
  }
  findRecordForMember(id: string, memberId: string): Promise<BookingRecord | null> {
    const r = this.store.get(id);
    return Promise.resolve(r && r.memberId === memberId ? r : null);
  }
  listForMember(memberId: string): Promise<BookingRecord[]> {
    return Promise.resolve([...this.store.values()].filter((r) => r.memberId === memberId));
  }
  markConfirmed(id: string, amountCents: number): Promise<boolean> {
    const r = this.store.get(id);
    if (!r || r.status !== "HELD") return Promise.resolve(false);
    r.status = "CONFIRMED";
    r.confirmedAt = NOW;
    r.expiresAt = null;
    r.payment = { status: "SUCCEEDED", amountCents };
    return Promise.resolve(true);
  }
  markPaymentFailed(id: string, amountCents: number): Promise<void> {
    const r = this.store.get(id);
    if (r) {
      r.status = "EXPIRED";
      r.expiresAt = null;
      r.seatIds = [];
      r.payment = { status: "FAILED", amountCents };
    }
    return Promise.resolve();
  }
  markCancelled(id: string): Promise<boolean> {
    const r = this.store.get(id);
    if (!r || r.status !== "CONFIRMED") return Promise.resolve(false);
    r.status = "CANCELLED";
    r.cancelledAt = NOW;
    r.seatIds = [];
    if (r.payment) r.payment = { ...r.payment, status: "REFUNDED" };
    return Promise.resolve(true);
  }
  releaseExpiredHold(id: string): Promise<void> {
    const r = this.store.get(id);
    if (r) {
      r.status = "EXPIRED";
      r.expiresAt = null;
      r.seatIds = [];
    }
    return Promise.resolve();
  }
  sweepExpiredHolds(now: Date): Promise<number> {
    let n = 0;
    for (const r of this.store.values()) {
      if (r.status === "HELD" && r.expiresAt && r.expiresAt <= now) {
        r.status = "EXPIRED";
        r.expiresAt = null;
        r.seatIds = [];
        n++;
      }
    }
    return Promise.resolve(n);
  }
  findActiveTakenSeatIds(sessionId: string): Promise<string[]> {
    const ids: string[] = [];
    for (const r of this.store.values()) {
      if (r.sessionId === sessionId && (r.status === "HELD" || r.status === "CONFIRMED")) {
        ids.push(...r.seatIds);
      }
    }
    return Promise.resolve(ids);
  }
  hasConfirmedBooking(memberId: string, sessionId: string): Promise<boolean> {
    return Promise.resolve(
      [...this.store.values()].some(
        (r) => r.memberId === memberId && r.sessionId === sessionId && r.status === "CONFIRMED",
      ),
    );
  }
}

function build(opts: {
  member?: MemberForBooking | null;
  catalog?: SessionCatalogPort;
  payment?: PaymentGateway;
} = {}): { service: BookingService; publisher: CapturingPublisher } {
  const publisher = new CapturingPublisher();
  const service = new BookingService(
    new InMemoryBookingRepository(),
    opts.payment ?? new StubPayment(),
    opts.catalog ?? new StubCatalog(session, [seatA]),
    new StubMember(opts.member === undefined ? proMember : opts.member),
    new FixedClock(),
    publisher,
    new EntitlementsResolver(),
    POLICY,
  );
  return { service, publisher };
}

describe("BookingService", () => {
  let ctx: ReturnType<typeof build>;
  beforeEach(() => {
    ctx = build();
  });

  it("holds a seat with the member discount applied", async () => {
    const result = await ctx.service.hold({ userId: "u1", sessionId: "s1", seatIds: ["seatA"] });
    expect(result.status).toBe("HELD");
    // STANDARD 1500, PRO 10% off → 1350
    expect(result.totalPriceCents).toBe(1350);
    expect(result.seats).toEqual([{ seatId: "seatA", rowLabel: "A", number: 1, tier: "STANDARD" }]);
  });

  it("denies a hold when the member is not eligible for a gated session", async () => {
    const gated = build({
      catalog: new StubCatalog({ ...session, minLoyaltyDegree: 5 }, [seatA]),
    });
    await expect(
      gated.service.hold({ userId: "u1", sessionId: "s1", seatIds: ["seatA"] }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("confirms a hold and publishes BookingConfirmed", async () => {
    const held = await ctx.service.hold({ userId: "u1", sessionId: "s1", seatIds: ["seatA"] });
    const confirmed = await ctx.service.confirm({ userId: "u1", bookingId: held.id });
    expect(confirmed.status).toBe("CONFIRMED");
    expect(confirmed.payment).toEqual({ status: "SUCCEEDED", amountCents: 1350 });
    expect(ctx.publisher.events.map((e) => e.name)).toEqual([BOOKING_CONFIRMED]);
  });

  it("expires the hold and reports 402 when payment fails", async () => {
    const failing = build({ payment: new StubPayment("FAILED") });
    const held = await failing.service.hold({ userId: "u1", sessionId: "s1", seatIds: ["seatA"] });
    await expect(
      failing.service.confirm({ userId: "u1", bookingId: held.id }),
    ).rejects.toBeInstanceOf(PaymentRequiredError);
    expect(failing.publisher.events).toHaveLength(0);
  });
});
