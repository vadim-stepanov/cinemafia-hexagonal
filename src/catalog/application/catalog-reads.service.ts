import { NotFoundError } from "../../shared/kernel/domain/errors";
import {
  CabinInfo,
  SeatInfo,
  SessionDetail,
  SessionForBooking,
  SessionSummary,
} from "../domain/session";
import { CatalogReads, SessionListFilter } from "./ports/in/catalog-reads.port";
import { CatalogRepository } from "./ports/out/catalog.repository";

// Use-case implementation: framework-free, wired via useFactory.
export class CatalogReadsService implements CatalogReads {
  constructor(private readonly repo: CatalogRepository) {}

  listSessions(filter: SessionListFilter): Promise<SessionSummary[]> {
    return this.repo.findSummaries(filter);
  }

  async getSessionDetail(id: string): Promise<SessionDetail> {
    const session = await this.repo.findDetail(id);
    if (!session) {
      throw new NotFoundError(`Session ${id} not found`);
    }
    return session;
  }

  getSessionForBooking(id: string): Promise<SessionForBooking | null> {
    return this.repo.findForBooking(id);
  }

  getSeatsByIds(ids: string[]): Promise<SeatInfo[]> {
    return this.repo.findSeatsByIds(ids);
  }

  getCabinById(id: string): Promise<CabinInfo | null> {
    return this.repo.findCabinById(id);
  }

  sessionExists(id: string): Promise<boolean> {
    return this.repo.exists(id);
  }
}
