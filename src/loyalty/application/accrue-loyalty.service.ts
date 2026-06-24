import { MemberLoyalty } from "../../members/application/ports/in/member-loyalty.port";
import { AccrueLoyaltyUseCase } from "./ports/in/accrue-loyalty.use-case";

// Loyalty is an accumulating rank, not spendable currency: each
// confirmed booking earns one degree. Loyalty owns no tables — it accrues rank
// through the members port, never by writing the members tables.
export const DEGREES_PER_CONFIRMED_BOOKING = 1;

export class AccrueLoyaltyService implements AccrueLoyaltyUseCase {
  constructor(private readonly members: MemberLoyalty) {}

  accrueForConfirmedBooking(memberId: string): Promise<void> {
    return this.members.increment(memberId, DEGREES_PER_CONFIRMED_BOOKING);
  }
}
