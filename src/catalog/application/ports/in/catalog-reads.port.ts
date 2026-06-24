import {
  CabinInfo,
  SeatInfo,
  SessionDetail,
  SessionForBooking,
  SessionKind,
  SessionSummary,
} from "../../../domain/session";

// Plain query input owned by catalog — keeps the core independent of any
// transport DTO (the browse HTTP adapter maps its query into this).
export interface SessionListFilter {
  kind?: SessionKind;
  from?: Date;
  to?: Date;
}

// Driving (input) port: catalog's published read API, consumed by sibling
// contexts (browse, booking) through DI. Abstract class = DI token.
export abstract class CatalogReads {
  abstract listSessions(filter: SessionListFilter): Promise<SessionSummary[]>;
  abstract getSessionDetail(id: string): Promise<SessionDetail>;

  // Booking-facing reads (consumed via booking's ACL adapter).
  abstract getSessionForBooking(id: string): Promise<SessionForBooking | null>;
  abstract getSeatsByIds(ids: string[]): Promise<SeatInfo[]>;
  abstract getCabinById(id: string): Promise<CabinInfo | null>;

  // Existence check (consumed by club-notes).
  abstract sessionExists(id: string): Promise<boolean>;
}
