// Driven (output) port: which seats of a session are currently taken. Owned by
// browse, implemented by a booking-backed adapter once booking lands; until then
// a placeholder returns none. The inversion keeps browse off any booking import.
export abstract class SeatAvailabilityPort {
  abstract getTakenSeatIds(sessionId: string): Promise<string[]>;
}
