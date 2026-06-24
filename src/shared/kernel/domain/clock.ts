// Driven (output) port for the current time — lets the core read "now" without
// touching the system clock, so time-dependent logic (hold TTL, refund window) is
// deterministic in unit tests.
export abstract class Clock {
  abstract now(): Date;
}
