import { Injectable } from "@nestjs/common";
import { GetTakenSeatIdsUseCase } from "../../../booking/application/ports/in/booking.use-cases";
import { SeatAvailabilityPort } from "../../application/ports/out/seat-availability.port";

// Driven adapter: implements browse's SeatAvailabilityPort by delegating to
// booking's GetTakenSeatIdsUseCase. Replaced the empty placeholder once booking
// landed — a DI rebind, browse's core unchanged.
@Injectable()
export class BookingSeatAvailabilityAdapter extends SeatAvailabilityPort {
  constructor(private readonly booking: GetTakenSeatIdsUseCase) {
    super();
  }

  getTakenSeatIds(sessionId: string): Promise<string[]> {
    return this.booking.getTakenSeatIds(sessionId);
  }
}
