import { SeatTier } from "../../../../catalog/domain/session";
import { BookingPaymentInfo, BookingStatus } from "../../../domain/booking";

export interface HoldBookingCommand {
  userId: string;
  sessionId: string;
  seatIds?: string[];
  cabinId?: string;
  guestCount?: number;
}

export interface BookingRef {
  userId: string;
  bookingId: string;
}

export interface BookingSeatView {
  seatId: string;
  rowLabel: string;
  number: number;
  tier: SeatTier;
}

// Enriched result the use-case returns (booking own data + catalog seat/cabin
// display). The HTTP adapter maps it into BookingResponseDto.
export interface BookingResult {
  id: string;
  status: BookingStatus;
  sessionId: string;
  cabinId: string | null;
  guestCount: number;
  totalPriceCents: number;
  expiresAt: Date | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  seats: BookingSeatView[];
  cabin: { id: string; name: string } | null;
  payment: BookingPaymentInfo | null;
}

export interface BookingSummaryResult {
  id: string;
  status: BookingStatus;
  sessionId: string;
  guestCount: number;
  totalPriceCents: number;
  expiresAt: Date | null;
  createdAt: Date;
}
