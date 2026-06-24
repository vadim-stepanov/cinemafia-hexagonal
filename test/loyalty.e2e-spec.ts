import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { PrismaService } from "../src/shared/infrastructure/persistence/prisma.service";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("Loyalty accrual on BookingConfirmed (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const userId = "e2e-loyalty-user";
  let memberId: string;
  let hallId: string;
  let sessionId: string;
  let movieId: string;
  let seatId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const member = await prisma.member.create({
      data: {
        userId,
        displayName: "E2E Loyalty",
        loyaltyDegree: 0,
        membership: {
          create: {
            tier: "BASIC",
            status: "ACTIVE",
            guestQuota: 1,
            validFrom: new Date("2026-01-01T00:00:00.000Z"),
            validUntil: new Date("2999-01-01T00:00:00.000Z"),
          },
        },
      },
    });
    memberId = member.id;

    const hall = await prisma.hall.create({
      data: { name: "E2E Loyalty Hall", seats: { create: [{ rowLabel: "A", number: 1, tier: "STANDARD" }] } },
    });
    hallId = hall.id;
    seatId = (await prisma.seat.findFirstOrThrow({ where: { hallId } })).id;

    const movie = await prisma.movie.create({ data: { title: "E2E Loyalty Movie", durationMin: 100 } });
    movieId = movie.id;

    const session = await prisma.session.create({
      data: {
        hallId,
        kind: "PREMIERE",
        startsAt: new Date("2999-01-01T18:00:00.000Z"),
        endsAt: new Date("2999-01-01T20:00:00.000Z"),
        minLoyaltyDegree: 0,
        basePriceStandardCents: 1500,
        basePriceReclinerCents: 2500,
        basePricePremiumCents: 4000,
        cabinPriceCents: 12000,
        movies: { create: [{ movieId, position: 1 }] },
      },
    });
    sessionId = session.id;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { sessionId } });
    await prisma.session.deleteMany({ where: { id: sessionId } });
    await prisma.movie.deleteMany({ where: { id: movieId } });
    await prisma.hall.deleteMany({ where: { id: hallId } });
    await prisma.member.deleteMany({ where: { id: memberId } });
    await app.close();
  });

  it("confirming a booking accrues one loyalty degree via the in-process event", async () => {
    const held = await request(app.getHttpServer())
      .post("/api/v1/bookings/hold")
      .set("X-User-Id", userId)
      .send({ sessionId, seatIds: [seatId] })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${held.body.id as string}/confirm`)
      .set("X-User-Id", userId)
      .expect(200);

    // The BookingConfirmed listener accrues rank out-of-band — poll briefly.
    let degree = 0;
    for (let i = 0; i < 20; i++) {
      const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
      degree = member.loyaltyDegree;
      if (degree >= 1) break;
      await sleep(50);
    }
    expect(degree).toBe(1);
  });
});
