import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { SweepExpiredHoldsUseCase } from "../../application/ports/in/booking.use-cases";

// Driving adapter: the scheduler drives the SweepExpiredHoldsUseCase. The expiry
// logic itself lives in the core, not here.
@Injectable()
export class BookingExpiryScheduler {
  private readonly logger = new Logger(BookingExpiryScheduler.name);

  constructor(private readonly sweep: SweepExpiredHoldsUseCase) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async handleExpirySweep(): Promise<void> {
    const expired = await this.sweep.sweep();
    if (expired > 0) {
      this.logger.log(`Expired ${expired} stale hold(s)`);
    }
  }
}
