import { DomainEvent } from "../../shared/kernel/domain/domain-event-publisher";

export const BOOKING_CONFIRMED = "booking.confirmed";

// Published after a confirm commits; loyalty accrual and notifications react to
// it (in-process, fire-and-forget — not part of the booking transaction).
export class BookingConfirmed implements DomainEvent {
  readonly name = BOOKING_CONFIRMED;

  constructor(
    readonly bookingId: string,
    readonly memberId: string,
    readonly sessionId: string,
  ) {}
}
