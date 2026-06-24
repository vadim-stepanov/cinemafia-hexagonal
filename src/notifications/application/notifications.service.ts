import { Notification } from "../domain/notification";
import { NotificationSender } from "./ports/in/notification-sender";
import { NotificationChannel } from "./ports/out/notification-channel";

// Use-case (framework-free): the seam where real notification logic
// (templating, dedup, routing) would live. Here it forwards to the channel.
export class NotificationsService implements NotificationSender {
  constructor(private readonly channel: NotificationChannel) {}

  send(notification: Notification): void {
    this.channel.deliver(notification);
  }
}
