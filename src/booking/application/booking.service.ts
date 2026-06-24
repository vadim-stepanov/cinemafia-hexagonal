import { Clock } from "../../shared/kernel/domain/clock";
import { DomainEventPublisher } from "../../shared/kernel/domain/domain-event-publisher";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PaymentRequiredError,
  ValidationError,
} from "../../shared/kernel/domain/errors";
import { EntitlementsResolver } from "../../shared/kernel/domain/entitlements.resolver";
import { SessionForBooking } from "../../catalog/domain/session";
import { BookingControl, BookingRecord } from "../domain/booking";
import { computeRefundCents, priceCabinCents, priceSeatsCents } from "../domain/booking-pricing";
import { BookingConfirmed } from "../domain/events";
import { BookingPolicy } from "./booking-policy";
import {
  BookingRef,
  BookingResult,
  BookingSummaryResult,
  BookingSeatView,
  HoldBookingCommand,
} from "./ports/in/booking.commands";
import {
  BookingHistoryUseCase,
  CancelBookingUseCase,
  ConfirmBookingUseCase,
  GetBookingUseCase,
  GetTakenSeatIdsUseCase,
  HoldBookingUseCase,
  ListBookingsUseCase,
} from "./ports/in/booking.use-cases";
import { BookingRepository } from "./ports/out/booking.repository";
import { MemberPort } from "./ports/out/member.port";
import { PaymentGateway } from "./ports/out/payment-gateway";
import { SessionCatalogPort } from "./ports/out/session-catalog.port";

// Booking aggregate application service (framework-free). Orchestrates the
// driven ports (repository, payment, catalog/member ACLs, clock, events) and the
// signature domain service (entitlements). Transactions live in the repository
// adapter, not here.
export class BookingService
  implements
    HoldBookingUseCase,
    ConfirmBookingUseCase,
    CancelBookingUseCase,
    GetBookingUseCase,
    ListBookingsUseCase,
    GetTakenSeatIdsUseCase,
    BookingHistoryUseCase
{
  constructor(
    private readonly repo: BookingRepository,
    private readonly payment: PaymentGateway,
    private readonly catalog: SessionCatalogPort,
    private readonly members: MemberPort,
    private readonly clock: Clock,
    private readonly events: DomainEventPublisher,
    private readonly entitlements: EntitlementsResolver,
    private readonly policy: BookingPolicy,
  ) {}

  async hold(command: HoldBookingCommand): Promise<BookingResult> {
    const seatIds = command.seatIds ?? [];
    const wantsSeats = seatIds.length > 0;
    const wantsCabin = Boolean(command.cabinId);
    if (wantsSeats === wantsCabin) {
      throw new ValidationError("Provide either seatIds or cabinId, not both");
    }

    const member = await this.members.findForBooking(command.userId);
    if (!member) {
      throw new NotFoundError(`No member profile for user ${command.userId}`);
    }

    const session = await this.catalog.getSessionForBooking(command.sessionId);
    if (!session) {
      throw new NotFoundError(`Session ${command.sessionId} not found`);
    }

    const now = this.clock.now();
    if (session.startsAt <= now) {
      throw new ConflictError("Session has already started");
    }

    const entitlements = this.entitlements.resolve(member.membership, member.loyaltyDegree);
    const accessible = this.entitlements.canAccessSession(
      member.loyaltyDegree,
      entitlements.canEarlyAccess,
      { minLoyaltyDegree: session.minLoyaltyDegree, earlyAccessUntil: session.earlyAccessUntil },
      now,
    );
    if (!accessible) {
      throw new ForbiddenError("Not eligible for this session");
    }

    const guestCount = command.guestCount ?? 0;
    if (guestCount > entitlements.effectiveGuestQuota) {
      throw new ValidationError(
        `Guest count ${guestCount} exceeds quota ${entitlements.effectiveGuestQuota}`,
      );
    }

    const totalPriceCents = wantsSeats
      ? await this.priceSeats(session, seatIds, entitlements.discountPercent)
      : await this.priceCabin(session, command.cabinId!, entitlements.discountPercent);

    const expiresAt = new Date(now.getTime() + this.policy.holdTtlSeconds * 1000);
    const bookingId = await this.repo.createHold({
      memberId: member.id,
      sessionId: session.id,
      cabinId: wantsCabin ? command.cabinId! : null,
      guestCount,
      totalPriceCents,
      expiresAt,
      seatIds: wantsSeats ? seatIds : [],
    });

    return this.composeResult(await this.requireRecord(bookingId));
  }

  async confirm(ref: BookingRef): Promise<BookingResult> {
    const booking = await this.ownedControl(ref);
    if (booking.status === "CONFIRMED") {
      return this.composeResult(await this.requireRecord(ref.bookingId));
    }
    if (booking.status !== "HELD") {
      throw new ConflictError(`Cannot confirm a ${booking.status} booking`);
    }
    if (booking.expiresAt && booking.expiresAt <= this.clock.now()) {
      await this.repo.releaseExpiredHold(ref.bookingId);
      throw new ConflictError("Hold has expired");
    }

    const result = await this.payment.charge(ref.bookingId, booking.totalPriceCents);
    if (result.outcome === "FAILED") {
      await this.repo.markPaymentFailed(ref.bookingId, booking.totalPriceCents, result.providerRef);
      throw new PaymentRequiredError("Payment failed");
    }

    const confirmed = await this.repo.markConfirmed(
      ref.bookingId,
      booking.totalPriceCents,
      result.providerRef,
    );
    if (!confirmed) {
      throw new ConflictError("Booking is no longer holdable");
    }

    // Reaction, not part of the transaction: loyalty accrual + notification.
    this.events.publish(new BookingConfirmed(ref.bookingId, booking.memberId, booking.sessionId));

    return this.composeResult(await this.requireRecord(ref.bookingId));
  }

  async cancel(ref: BookingRef): Promise<BookingResult> {
    const booking = await this.ownedControl(ref);
    if (booking.status === "CANCELLED") {
      return this.composeResult(await this.requireRecord(ref.bookingId));
    }
    if (booking.status !== "CONFIRMED") {
      throw new ConflictError(`Cannot cancel a ${booking.status} booking`);
    }

    const session = await this.catalog.getSessionForBooking(booking.sessionId);
    if (!session) {
      throw new NotFoundError(`Session ${booking.sessionId} not found`);
    }
    const now = this.clock.now();
    if (now >= session.startsAt) {
      throw new ConflictError("Cannot cancel after the session has started");
    }

    const refundCents = computeRefundCents(
      now,
      session.startsAt,
      booking.totalPriceCents,
      this.policy.refundWindowHours,
      this.policy.partialRefundPercent,
    );
    await this.payment.refund(ref.bookingId, refundCents);

    const cancelled = await this.repo.markCancelled(ref.bookingId);
    if (!cancelled) {
      throw new ConflictError("Booking is no longer cancellable");
    }

    return this.composeResult(await this.requireRecord(ref.bookingId));
  }

  async get(ref: BookingRef): Promise<BookingResult> {
    const member = await this.members.findForBooking(ref.userId);
    if (!member) {
      throw new NotFoundError(`Booking ${ref.bookingId} not found`);
    }
    const record = await this.repo.findRecordForMember(ref.bookingId, member.id);
    if (!record) {
      throw new NotFoundError(`Booking ${ref.bookingId} not found`);
    }
    return this.composeResult(record);
  }

  async list(userId: string): Promise<BookingSummaryResult[]> {
    const member = await this.members.findForBooking(userId);
    if (!member) {
      return [];
    }
    const records = await this.repo.listForMember(member.id);
    return records.map(toSummary);
  }

  getTakenSeatIds(sessionId: string): Promise<string[]> {
    return this.repo.findActiveTakenSeatIds(sessionId);
  }

  hasConfirmedBooking(memberId: string, sessionId: string): Promise<boolean> {
    return this.repo.hasConfirmedBooking(memberId, sessionId);
  }

  private async priceSeats(
    session: SessionForBooking,
    seatIds: string[],
    discountPercent: number,
  ): Promise<number> {
    const seats = await this.catalog.getSeatsByIds(seatIds);
    const inHall = seats.filter((seat) => seat.hallId === session.hallId);
    if (inHall.length !== seatIds.length) {
      throw new ValidationError("One or more seats do not belong to this session's hall");
    }
    return priceSeatsCents(
      inHall.map((seat) => seat.tier),
      session,
      discountPercent,
    );
  }

  private async priceCabin(
    session: SessionForBooking,
    cabinId: string,
    discountPercent: number,
  ): Promise<number> {
    const cabin = await this.catalog.getCabinById(cabinId);
    if (!cabin || cabin.hallId !== session.hallId) {
      throw new ValidationError("Cabin does not belong to this session's hall");
    }
    return priceCabinCents(session.cabinPriceCents, discountPercent);
  }

  private async ownedControl(ref: BookingRef): Promise<BookingControl> {
    const member = await this.members.findForBooking(ref.userId);
    const booking = member ? await this.repo.findControl(ref.bookingId) : null;
    if (!member || !booking || booking.memberId !== member.id) {
      throw new NotFoundError(`Booking ${ref.bookingId} not found`);
    }
    return booking;
  }

  private async requireRecord(id: string): Promise<BookingRecord> {
    const record = await this.repo.findRecord(id);
    if (!record) {
      throw new NotFoundError(`Booking ${id} not found`);
    }
    return record;
  }

  private async composeResult(record: BookingRecord): Promise<BookingResult> {
    const seatInfos =
      record.seatIds.length > 0 ? await this.catalog.getSeatsByIds(record.seatIds) : [];
    const byId = new Map(seatInfos.map((seat) => [seat.id, seat]));
    const seats: BookingSeatView[] = record.seatIds.map((seatId) => {
      const info = byId.get(seatId);
      return {
        seatId,
        rowLabel: info?.rowLabel ?? "",
        number: info?.number ?? 0,
        tier: info?.tier ?? "STANDARD",
      };
    });

    const cabin = record.cabinId ? await this.catalog.getCabinById(record.cabinId) : null;

    return {
      id: record.id,
      status: record.status,
      sessionId: record.sessionId,
      cabinId: record.cabinId,
      guestCount: record.guestCount,
      totalPriceCents: record.totalPriceCents,
      expiresAt: record.expiresAt,
      confirmedAt: record.confirmedAt,
      cancelledAt: record.cancelledAt,
      createdAt: record.createdAt,
      seats,
      cabin: cabin ? { id: cabin.id, name: cabin.name } : null,
      payment: record.payment,
    };
  }
}

function toSummary(record: BookingRecord): BookingSummaryResult {
  return {
    id: record.id,
    status: record.status,
    sessionId: record.sessionId,
    guestCount: record.guestCount,
    totalPriceCents: record.totalPriceCents,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
  };
}
