import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { PrismaService } from "../../../shared/infrastructure/persistence/prisma.service";
import { CatalogRepository } from "../../application/ports/out/catalog.repository";
import { SessionListFilter } from "../../application/ports/in/catalog-reads.port";
import {
  CabinInfo,
  SeatInfo,
  SessionDetail,
  SessionForBooking,
  SessionSummary,
} from "../../domain/session";

const sessionSummarySelect = {
  id: true,
  kind: true,
  startsAt: true,
  endsAt: true,
  earlyAccessUntil: true,
  minLoyaltyDegree: true,
  basePriceStandardCents: true,
  basePriceReclinerCents: true,
  basePricePremiumCents: true,
  cabinPriceCents: true,
  hall: { select: { id: true, name: true } },
  movies: {
    orderBy: { position: "asc" },
    select: { position: true, movie: { select: { id: true, title: true } } },
  },
} satisfies Prisma.SessionSelect;

const sessionDetailSelect = {
  id: true,
  kind: true,
  startsAt: true,
  endsAt: true,
  earlyAccessUntil: true,
  minLoyaltyDegree: true,
  basePriceStandardCents: true,
  basePriceReclinerCents: true,
  basePricePremiumCents: true,
  cabinPriceCents: true,
  movies: {
    orderBy: { position: "asc" },
    select: {
      position: true,
      movie: {
        select: { id: true, title: true, durationMin: true, releaseYear: true, synopsis: true },
      },
    },
  },
  hall: {
    select: {
      id: true,
      name: true,
      seats: {
        orderBy: [{ rowLabel: "asc" }, { number: "asc" }],
        select: { id: true, rowLabel: true, number: true, tier: true },
      },
      cabins: { orderBy: { name: "asc" }, select: { id: true, name: true, capacity: true } },
    },
  },
} satisfies Prisma.SessionSelect;

type SummaryRow = Prisma.SessionGetPayload<{ select: typeof sessionSummarySelect }>;
type DetailRow = Prisma.SessionGetPayload<{ select: typeof sessionDetailSelect }>;

// Driven adapter: reads via Prisma and maps rows → catalog domain read-models.
@Injectable()
export class PrismaCatalogRepository extends CatalogRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findSummaries(filter: SessionListFilter): Promise<SessionSummary[]> {
    const where: Prisma.SessionWhereInput = {};
    if (filter.kind) {
      where.kind = filter.kind;
    }
    if (filter.from || filter.to) {
      where.startsAt = {
        ...(filter.from ? { gte: filter.from } : {}),
        ...(filter.to ? { lte: filter.to } : {}),
      };
    }
    const rows = await this.prisma.session.findMany({
      where,
      orderBy: { startsAt: "asc" },
      select: sessionSummarySelect,
    });
    return rows.map(toSummary);
  }

  async findDetail(id: string): Promise<SessionDetail | null> {
    const row = await this.prisma.session.findUnique({ where: { id }, select: sessionDetailSelect });
    return row ? toDetail(row) : null;
  }

  async findForBooking(id: string): Promise<SessionForBooking | null> {
    const row = await this.prisma.session.findUnique({
      where: { id },
      select: {
        id: true,
        startsAt: true,
        hallId: true,
        minLoyaltyDegree: true,
        earlyAccessUntil: true,
        basePriceStandardCents: true,
        basePriceReclinerCents: true,
        basePricePremiumCents: true,
        cabinPriceCents: true,
      },
    });
    return row;
  }

  findSeatsByIds(ids: string[]): Promise<SeatInfo[]> {
    return this.prisma.seat.findMany({
      where: { id: { in: ids } },
      select: { id: true, hallId: true, rowLabel: true, number: true, tier: true },
    });
  }

  findCabinById(id: string): Promise<CabinInfo | null> {
    return this.prisma.cabin.findUnique({
      where: { id },
      select: { id: true, hallId: true, name: true },
    });
  }

  async exists(id: string): Promise<boolean> {
    const row = await this.prisma.session.findUnique({ where: { id }, select: { id: true } });
    return row !== null;
  }
}

function toSummary(row: SummaryRow): SessionSummary {
  return {
    id: row.id,
    kind: row.kind,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    earlyAccessUntil: row.earlyAccessUntil,
    minLoyaltyDegree: row.minLoyaltyDegree,
    basePriceStandardCents: row.basePriceStandardCents,
    basePriceReclinerCents: row.basePriceReclinerCents,
    basePricePremiumCents: row.basePricePremiumCents,
    cabinPriceCents: row.cabinPriceCents,
    hall: { id: row.hall.id, name: row.hall.name },
    movies: row.movies.map((m) => ({
      position: m.position,
      movie: { id: m.movie.id, title: m.movie.title },
    })),
  };
}

function toDetail(row: DetailRow): SessionDetail {
  return {
    id: row.id,
    kind: row.kind,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    earlyAccessUntil: row.earlyAccessUntil,
    minLoyaltyDegree: row.minLoyaltyDegree,
    basePriceStandardCents: row.basePriceStandardCents,
    basePriceReclinerCents: row.basePriceReclinerCents,
    basePricePremiumCents: row.basePricePremiumCents,
    cabinPriceCents: row.cabinPriceCents,
    hall: {
      id: row.hall.id,
      name: row.hall.name,
      seats: row.hall.seats.map((s) => ({
        id: s.id,
        rowLabel: s.rowLabel,
        number: s.number,
        tier: s.tier,
      })),
      cabins: row.hall.cabins.map((c) => ({ id: c.id, name: c.name, capacity: c.capacity })),
    },
    movies: row.movies.map((m) => ({
      position: m.position,
      movie: {
        id: m.movie.id,
        title: m.movie.title,
        durationMin: m.movie.durationMin,
        releaseYear: m.movie.releaseYear,
        synopsis: m.movie.synopsis,
      },
    })),
  };
}
