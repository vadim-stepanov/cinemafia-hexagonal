import { BookingControl, BookingRecord } from "../../../domain/booking";

export interface CreateHoldInput {
  memberId: string;
  sessionId: string;
  cabinId: string | null;
  guestCount: number;
  totalPriceCents: number;
  expiresAt: Date;
  seatIds: string[];
}

// Driven (output) port. Each atomic operation is one adapter method that owns its
// transaction (no UnitOfWork port; no transaction spans repos).
export abstract class BookingRepository {
  // Creates the hold + seat captures atomically; throws ConflictError on seat/
  // cabin contention (the adapter translates the DB partial-unique violation).
  abstract createHold(input: CreateHoldInput): Promise<string>;
  abstract findControl(id: string): Promise<BookingControl | null>;
  abstract findRecord(id: string): Promise<BookingRecord | null>;
  abstract findRecordForMember(id: string, memberId: string): Promise<BookingRecord | null>;
  abstract listForMember(memberId: string): Promise<BookingRecord[]>;
  abstract markConfirmed(id: string, amountCents: number, providerRef: string): Promise<boolean>;
  abstract markPaymentFailed(id: string, amountCents: number, providerRef: string): Promise<void>;
  abstract markCancelled(id: string): Promise<boolean>;
  abstract releaseExpiredHold(id: string): Promise<void>;
  abstract sweepExpiredHolds(now: Date): Promise<number>;
  abstract findActiveTakenSeatIds(sessionId: string): Promise<string[]>;
  abstract hasConfirmedBooking(memberId: string, sessionId: string): Promise<boolean>;
}
