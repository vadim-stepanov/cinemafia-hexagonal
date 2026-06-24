import { Notification } from "../../../domain/notification";

// Driving (input) port: the notifications app API. Event listeners (driving
// adapters) build a Notification and call this.
export abstract class NotificationSender {
  abstract send(notification: Notification): void;
}
