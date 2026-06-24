import { CatalogReads, SessionListFilter } from "../../catalog/application/ports/in/catalog-reads.port";
import { SessionSummary } from "../../catalog/domain/session";
import { BrowseCatalogUseCase, SessionDetailView } from "./ports/in/browse-catalog.use-case";
import { SeatAvailabilityPort } from "./ports/out/seat-availability.port";

// Composition use-case (framework-free): orchestrates catalog's read port and
// the seat-availability port. The only place that knows about both — keeping the
// catalog↔booking leaves acyclic (browse on top, depending downward).
export class BrowseCatalogService implements BrowseCatalogUseCase {
  constructor(
    private readonly catalog: CatalogReads,
    private readonly availability: SeatAvailabilityPort,
  ) {}

  list(filter: SessionListFilter): Promise<SessionSummary[]> {
    return this.catalog.listSessions(filter);
  }

  async view(id: string): Promise<SessionDetailView> {
    const detail = await this.catalog.getSessionDetail(id);
    const takenSeatIds = await this.availability.getTakenSeatIds(id);
    return { ...detail, takenSeatIds };
  }
}
