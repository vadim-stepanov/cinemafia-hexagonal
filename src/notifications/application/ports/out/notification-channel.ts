import { Notification } from "../../../domain/notification";

// Driven (output) port: the actual delivery channel (the emulated boundary). The
// logging adapter and a real email/push adapter are interchangeable by a DI rebind.
export abstract class NotificationChannel {
  abstract deliver(notification: Notification): void;
}
