import { Module } from "@nestjs/common";
import { BookingModule } from "../booking/booking.module";
import { CatalogReads } from "../catalog/application/ports/in/catalog-reads.port";
import { CatalogModule } from "../catalog/catalog.module";
import { BrowseCatalogService } from "./application/browse-catalog.service";
import { BrowseCatalogUseCase } from "./application/ports/in/browse-catalog.use-case";
import { SeatAvailabilityPort } from "./application/ports/out/seat-availability.port";
import { BookingSeatAvailabilityAdapter } from "./infrastructure/availability/booking-seat-availability.adapter";
import { BrowseController } from "./infrastructure/http/browse.controller";

// Composition facade above catalog and booking. Depends downward only, keeping
// the leaves acyclic. SeatAvailabilityPort is bound to a booking-backed
// adapter.
@Module({
  imports: [CatalogModule, BookingModule],
  controllers: [BrowseController],
  providers: [
    { provide: SeatAvailabilityPort, useClass: BookingSeatAvailabilityAdapter },
    {
      provide: BrowseCatalogUseCase,
      useFactory: (catalog: CatalogReads, availability: SeatAvailabilityPort) =>
        new BrowseCatalogService(catalog, availability),
      inject: [CatalogReads, SeatAvailabilityPort],
    },
  ],
})
export class BrowseModule {}
