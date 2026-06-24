import { Injectable } from "@nestjs/common";
import { CatalogReads } from "../../../catalog/application/ports/in/catalog-reads.port";
import { CabinInfo, SeatInfo, SessionForBooking } from "../../../catalog/domain/session";
import { SessionCatalogPort } from "../../application/ports/out/session-catalog.port";

// ACL adapter: implements booking's SessionCatalogPort by delegating to catalog's
// driving port (CatalogReads). This is the cross-context dependency inversion —
// booking depends on its own port, this adapter bridges to the neighbour.
@Injectable()
export class CatalogBookingAdapter extends SessionCatalogPort {
  constructor(private readonly catalog: CatalogReads) {
    super();
  }

  getSessionForBooking(id: string): Promise<SessionForBooking | null> {
    return this.catalog.getSessionForBooking(id);
  }

  getSeatsByIds(ids: string[]): Promise<SeatInfo[]> {
    return this.catalog.getSeatsByIds(ids);
  }

  getCabinById(id: string): Promise<CabinInfo | null> {
    return this.catalog.getCabinById(id);
  }
}
