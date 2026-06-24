import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { BOOKING_CONFIRMED } from "../../booking/domain/events";
import type { BookingConfirmed } from "../../booking/domain/events";
import { SUPPORT_TICKET_CREATED } from "../../support/domain/events";
import type { SupportTicketCreated } from "../../support/domain/events";
import { NotificationSender } from "../application/ports/in/notification-sender";

// Driving adapter: maps domain events into notifications and drives the sender.
@Injectable()
export class NotificationsListener {
  constructor(private readonly notifications: NotificationSender) {}

  @OnEvent(BOOKING_CONFIRMED)
  onBookingConfirmed(event: BookingConfirmed): void {
    this.notifications.send({
      userId: event.memberId,
      subject: "Booking confirmed",
      body: `Your booking ${event.bookingId} is confirmed.`,
    });
  }

  @OnEvent(SUPPORT_TICKET_CREATED)
  onSupportTicketCreated(event: SupportTicketCreated): void {
    this.notifications.send({
      userId: event.userId,
      subject: "We received your support request",
      body: `Ticket ${event.ticketId}: ${event.subject}`,
    });
  }
}
