import { BookingResult, BookingSummaryResult } from "../../application/ports/in/booking.commands";
import { BookingResponseDto, BookingSummaryResponseDto } from "./booking.dto";

export function toBookingDto(result: BookingResult): BookingResponseDto {
  return {
    id: result.id,
    status: result.status,
    sessionId: result.sessionId,
    cabinId: result.cabinId,
    guestCount: result.guestCount,
    totalPriceCents: result.totalPriceCents,
    expiresAt: result.expiresAt,
    confirmedAt: result.confirmedAt,
    cancelledAt: result.cancelledAt,
    createdAt: result.createdAt,
    seats: result.seats.map((seat) => ({
      seatId: seat.seatId,
      seat: { rowLabel: seat.rowLabel, number: seat.number, tier: seat.tier },
    })),
    cabin: result.cabin,
    payment: result.payment,
  };
}

export function toBookingSummaryDto(result: BookingSummaryResult): BookingSummaryResponseDto {
  return {
    id: result.id,
    status: result.status,
    sessionId: result.sessionId,
    guestCount: result.guestCount,
    totalPriceCents: result.totalPriceCents,
    expiresAt: result.expiresAt,
    createdAt: result.createdAt,
  };
}
