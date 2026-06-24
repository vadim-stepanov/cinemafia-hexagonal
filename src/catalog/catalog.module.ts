import { Module } from "@nestjs/common";
import { CatalogReadsService } from "./application/catalog-reads.service";
import { CatalogReads } from "./application/ports/in/catalog-reads.port";
import { CatalogRepository } from "./application/ports/out/catalog.repository";
import { PrismaCatalogRepository } from "./infrastructure/persistence/prisma-catalog.repository";

// Headless context: catalog owns session/hall/seat data and exposes only its
// CatalogReads driving port (no controller of its own — the public /sessions read
// surface lives in the browse composition above it). Acyclic: catalog never
// depends on browse or booking.
@Module({
  providers: [
    { provide: CatalogRepository, useClass: PrismaCatalogRepository },
    {
      provide: CatalogReads,
      useFactory: (repo: CatalogRepository) => new CatalogReadsService(repo),
      inject: [CatalogRepository],
    },
  ],
  exports: [CatalogReads],
})
export class CatalogModule {}
