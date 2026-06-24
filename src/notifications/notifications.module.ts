import { Module } from "@nestjs/common";
import { NotificationsService } from "./application/notifications.service";
import { NotificationSender } from "./application/ports/in/notification-sender";
import { NotificationChannel } from "./application/ports/out/notification-channel";
import { LoggingNotificationChannel } from "./infrastructure/logging-notification.channel";
import { NotificationsListener } from "./infrastructure/notifications.listener";

// Reactive emulated context: listeners map BookingConfirmed / SupportTicketCreated
// into notifications and drive the sender, which delivers through the logging
// channel. No controller, no tables.
@Module({
  providers: [
    { provide: NotificationChannel, useClass: LoggingNotificationChannel },
    {
      provide: NotificationSender,
      useFactory: (channel: NotificationChannel) => new NotificationsService(channel),
      inject: [NotificationChannel],
    },
    NotificationsListener,
  ],
})
export class NotificationsModule {}
