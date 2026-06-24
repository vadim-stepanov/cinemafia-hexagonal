import { Injectable, Logger } from "@nestjs/common";
import { Notification } from "../domain/notification";
import { NotificationChannel } from "../application/ports/out/notification-channel";

/**
 * Demo-boundary: emulated notification channel behind the NotificationChannel
 * port. Logs the "delivery" instead of sending anything. Swappable for a real
 * email/push adapter by a DI rebind.
 */
@Injectable()
export class LoggingNotificationChannel extends NotificationChannel {
  private readonly logger = new Logger(LoggingNotificationChannel.name);

  deliver(notification: Notification): void {
    this.logger.log(`Notify ${notification.userId}: ${notification.subject}`);
  }
}
