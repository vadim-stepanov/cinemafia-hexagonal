import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { BOOKING_CONFIRMED } from "../../booking/domain/events";
import type { BookingConfirmed } from "../../booking/domain/events";
import { AccrueLoyaltyUseCase } from "../application/ports/in/accrue-loyalty.use-case";

// Driving adapter: subscribes to BookingConfirmed and drives the accrual
// use-case. The publisher (booking) never knows loyalty exists.
@Injectable()
export class BookingConfirmedLoyaltyListener {
  constructor(private readonly accrue: AccrueLoyaltyUseCase) {}

  @OnEvent(BOOKING_CONFIRMED)
  onBookingConfirmed(event: BookingConfirmed): Promise<void> {
    return this.accrue.accrueForConfirmedBooking(event.memberId);
  }
}
