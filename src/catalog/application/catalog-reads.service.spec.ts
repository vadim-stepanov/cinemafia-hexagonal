import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../shared/kernel/domain/errors";
import { SessionDetail, SessionSummary } from "../domain/session";
import { CatalogReadsService } from "./catalog-reads.service";
import { CatalogRepository } from "./ports/out/catalog.repository";

class InMemoryCatalogRepository extends CatalogRepository {
  constructor(private readonly details: SessionDetail[]) {
    super();
  }
  findSummaries(): Promise<SessionSummary[]> {
    return Promise.resolve([]);
  }
  findDetail(id: string): Promise<SessionDetail | null> {
    return Promise.resolve(this.details.find((d) => d.id === id) ?? null);
  }
  findForBooking() {
    return Promise.resolve(null);
  }
  findSeatsByIds() {
    return Promise.resolve([]);
  }
  findCabinById() {
    return Promise.resolve(null);
  }
  exists() {
    return Promise.resolve(true);
  }
}

describe("CatalogReadsService", () => {
  it("throws NotFoundError when the session does not exist", async () => {
    const service = new CatalogReadsService(new InMemoryCatalogRepository([]));
    await expect(service.getSessionDetail("missing")).rejects.toBeInstanceOf(NotFoundError);
  });
});
