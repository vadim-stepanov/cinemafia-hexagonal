import { CabinInfo, SeatInfo, SessionForBooking } from "../../../../catalog/domain/session";

// Driven (output) ACL port: what booking needs from the catalog context. A
// booking-side adapter implements it by delegating to catalog's CatalogReads, so
// booking's core inverts the dependency and never imports catalog's adapters.
export abstract class SessionCatalogPort {
  abstract getSessionForBooking(id: string): Promise<SessionForBooking | null>;
  abstract getSeatsByIds(ids: string[]): Promise<SeatInfo[]>;
  abstract getCabinById(id: string): Promise<CabinInfo | null>;
}
