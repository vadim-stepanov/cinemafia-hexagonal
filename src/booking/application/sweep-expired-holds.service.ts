import { Clock } from "../../shared/kernel/domain/clock";
import { SweepExpiredHoldsUseCase } from "./ports/in/booking.use-cases";
import { BookingRepository } from "./ports/out/booking.repository";

// Use-case implementation (framework-free). Driven by the schedule adapter.
export class SweepExpiredHoldsService implements SweepExpiredHoldsUseCase {
  constructor(
    private readonly repo: BookingRepository,
    private readonly clock: Clock,
  ) {}

  sweep(now?: Date): Promise<number> {
    return this.repo.sweepExpiredHolds(now ?? this.clock.now());
  }
}
