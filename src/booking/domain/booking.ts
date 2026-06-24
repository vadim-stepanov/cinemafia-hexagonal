// Booking domain types — plain TS, no framework, no Prisma. The persistence
// adapter maps rows into these; the HTTP adapter maps results into DTOs.

export type BookingStatus = "HELD" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";

export const BOOKING_STATUSES: readonly BookingStatus[] = [
  "HELD",
  "CONFIRMED",
  "CANCELLED",
  "EXPIRED",
];

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "REFUNDED",
];

export interface BookingPaymentInfo {
  status: PaymentStatus;
  amountCents: number;
}

// Booking's own persisted data (no catalog enrichment). Seat display data and
// session timing are composed from the catalog port in the use-case.
export interface BookingRecord {
  id: string;
  memberId: string;
  sessionId: string;
  cabinId: string | null;
  status: BookingStatus;
  guestCount: number;
  totalPriceCents: number;
  expiresAt: Date | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  seatIds: string[];
  payment: BookingPaymentInfo | null;
}

// Lean projection for ownership/state checks.
export interface BookingControl {
  id: string;
  memberId: string;
  sessionId: string;
  status: BookingStatus;
  totalPriceCents: number;
  expiresAt: Date | null;
}
