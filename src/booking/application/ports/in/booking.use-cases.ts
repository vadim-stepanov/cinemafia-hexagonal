import {
  BookingRef,
  BookingResult,
  BookingSummaryResult,
  HoldBookingCommand,
} from "./booking.commands";

// Driving (input) ports — abstract classes as DI tokens. A single
// BookingService implements the user-facing ones; the sweep and availability
// queries are driven by the scheduler and the browse adapter respectively.
export abstract class HoldBookingUseCase {
  abstract hold(command: HoldBookingCommand): Promise<BookingResult>;
}

export abstract class ConfirmBookingUseCase {
  abstract confirm(ref: BookingRef): Promise<BookingResult>;
}

export abstract class CancelBookingUseCase {
  abstract cancel(ref: BookingRef): Promise<BookingResult>;
}

export abstract class GetBookingUseCase {
  abstract get(ref: BookingRef): Promise<BookingResult>;
}

export abstract class ListBookingsUseCase {
  abstract list(userId: string): Promise<BookingSummaryResult[]>;
}

export abstract class SweepExpiredHoldsUseCase {
  abstract sweep(now?: Date): Promise<number>;
}

export abstract class GetTakenSeatIdsUseCase {
  abstract getTakenSeatIds(sessionId: string): Promise<string[]>;
}

export abstract class BookingHistoryUseCase {
  abstract hasConfirmedBooking(memberId: string, sessionId: string): Promise<boolean>;
}
