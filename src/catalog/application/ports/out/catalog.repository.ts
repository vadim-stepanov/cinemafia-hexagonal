import {
  CabinInfo,
  SeatInfo,
  SessionDetail,
  SessionForBooking,
  SessionSummary,
} from "../../../domain/session";
import { SessionListFilter } from "../in/catalog-reads.port";

// Driven (output) port. Implemented by persistence adapters.
export abstract class CatalogRepository {
  abstract findSummaries(filter: SessionListFilter): Promise<SessionSummary[]>;
  abstract findDetail(id: string): Promise<SessionDetail | null>;
  abstract findForBooking(id: string): Promise<SessionForBooking | null>;
  abstract findSeatsByIds(ids: string[]): Promise<SeatInfo[]>;
  abstract findCabinById(id: string): Promise<CabinInfo | null>;
  abstract exists(id: string): Promise<boolean>;
}
