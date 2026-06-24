import { SessionListFilter } from "../../../../catalog/application/ports/in/catalog-reads.port";
import { SessionDetail, SessionSummary } from "../../../../catalog/domain/session";

// Detail composed with live seat availability — the value browse adds over the
// raw catalog read.
export type SessionDetailView = SessionDetail & { takenSeatIds: string[] };

// Driving (input) port for the public /sessions read surface. browse reuses
// catalog's published read-models (one-way dependency, downward).
export abstract class BrowseCatalogUseCase {
  abstract list(filter: SessionListFilter): Promise<SessionSummary[]>;
  abstract view(id: string): Promise<SessionDetailView>;
}
