import { describe, expect, it } from "vitest";
import { CatalogReads, SessionListFilter } from "../../catalog/application/ports/in/catalog-reads.port";
import { SessionDetail, SessionSummary } from "../../catalog/domain/session";
import { BrowseCatalogService } from "./browse-catalog.service";
import { SeatAvailabilityPort } from "./ports/out/seat-availability.port";

const detail: SessionDetail = {
  id: "s1",
  kind: "MARATHON",
  startsAt: new Date("2999-01-01T18:00:00.000Z"),
  endsAt: new Date("2999-01-01T22:00:00.000Z"),
  earlyAccessUntil: null,
  minLoyaltyDegree: 0,
  basePriceStandardCents: 1500,
  basePriceReclinerCents: 2500,
  basePricePremiumCents: 4000,
  cabinPriceCents: 12000,
  hall: { id: "h1", name: "Hall", seats: [], cabins: [] },
  movies: [],
};

class StubCatalogReads extends CatalogReads {
  listSessions(_filter: SessionListFilter): Promise<SessionSummary[]> {
    return Promise.resolve([]);
  }
  getSessionDetail(_id: string): Promise<SessionDetail> {
    return Promise.resolve(detail);
  }
  getSessionForBooking() {
    return Promise.resolve(null);
  }
  getSeatsByIds() {
    return Promise.resolve([]);
  }
  getCabinById() {
    return Promise.resolve(null);
  }
  sessionExists() {
    return Promise.resolve(true);
  }
}

class StubAvailability extends SeatAvailabilityPort {
  constructor(private readonly taken: string[]) {
    super();
  }
  getTakenSeatIds(_sessionId: string): Promise<string[]> {
    return Promise.resolve(this.taken);
  }
}

describe("BrowseCatalogService", () => {
  it("merges catalog detail with seat availability", async () => {
    const service = new BrowseCatalogService(new StubCatalogReads(), new StubAvailability(["seat-a"]));
    const view = await service.view("s1");
    expect(view.id).toBe("s1");
    expect(view.takenSeatIds).toEqual(["seat-a"]);
  });
});
