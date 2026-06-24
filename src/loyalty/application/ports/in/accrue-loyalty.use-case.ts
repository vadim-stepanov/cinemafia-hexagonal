// Driving (input) port: accrue loyalty rank for a confirmed booking. Driven by
// the BookingConfirmed listener (a driving adapter).
export abstract class AccrueLoyaltyUseCase {
  abstract accrueForConfirmedBooking(memberId: string): Promise<void>;
}
