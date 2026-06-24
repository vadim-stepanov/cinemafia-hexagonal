import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { SweepExpiredHoldsUseCase } from "../src/booking/application/ports/in/booking.use-cases";
import { PrismaService } from "../src/shared/infrastructure/persistence/prisma.service";

describe("Booking (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const userId = "e2e-booking-user";
  let memberId: string;
  let hallId: string;
  let sessionId: string;
  let movieId: string;
  const seatIds: Record<string, string> = {};

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const member = await prisma.member.create({
      data: {
        userId,
        displayName: "E2E Booking",
        loyaltyDegree: 0,
        membership: {
          create: {
            tier: "PRO",
            status: "ACTIVE",
            guestQuota: 4,
            validFrom: new Date("2026-01-01T00:00:00.000Z"),
            validUntil: new Date("2999-01-01T00:00:00.000Z"),
          },
        },
      },
    });
    memberId = member.id;

    const hall = await prisma.hall.create({
      data: {
        name: "E2E Booking Hall",
        seats: {
          create: [
            { rowLabel: "A", number: 1, tier: "STANDARD" },
            { rowLabel: "A", number: 2, tier: "STANDARD" },
            { rowLabel: "A", number: 3, tier: "STANDARD" },
          ],
        },
      },
    });
    hallId = hall.id;
    const seats = await prisma.seat.findMany({ where: { hallId }, orderBy: { number: "asc" } });
    seatIds.a1 = seats[0].id;
    seatIds.a2 = seats[1].id;
    seatIds.a3 = seats[2].id;

    const movie = await prisma.movie.create({ data: { title: "E2E Booking Movie", durationMin: 100 } });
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

  it("runs the canonical flow: hold → confirm → get → list → cancel", async () => {
    const held = await request(app.getHttpServer())
      .post("/api/v1/bookings/hold")
      .set("X-User-Id", userId)
      .send({ sessionId, seatIds: [seatIds.a1] })
      .expect(201);
    expect(held.body).toMatchObject({ status: "HELD", totalPriceCents: 1350 }); // 1500 - PRO 10%
    const bookingId = held.body.id as string;

    const confirmed = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/confirm`)
      .set("X-User-Id", userId)
      .expect(200);
    expect(confirmed.body).toMatchObject({
      status: "CONFIRMED",
      payment: { status: "SUCCEEDED", amountCents: 1350 },
    });

    const fetched = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${bookingId}`)
      .set("X-User-Id", userId)
      .expect(200);
    expect(fetched.body.status).toBe("CONFIRMED");

    const list = await request(app.getHttpServer())
      .get("/api/v1/bookings")
      .set("X-User-Id", userId)
      .expect(200);
    expect((list.body as Array<{ id: string }>).some((b) => b.id === bookingId)).toBe(true);

    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set("X-User-Id", userId)
      .expect(200);
    expect(cancelled.body.status).toBe("CANCELLED");
  });

  it("rejects a second hold on a seat already held (409)", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/bookings/hold")
      .set("X-User-Id", userId)
      .send({ sessionId, seatIds: [seatIds.a2] })
      .expect(201);

    await request(app.getHttpServer())
      .post("/api/v1/bookings/hold")
      .set("X-User-Id", userId)
      .send({ sessionId, seatIds: [seatIds.a2] })
      .expect(409);
  });

  it("401 without identity", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/bookings/hold")
      .send({ sessionId, seatIds: [seatIds.a3] })
      .expect(401);
  });

  it("expires stale holds via the sweep use-case and releases their seats", async () => {
    const stale = await prisma.booking.create({
      data: {
        memberId,
        sessionId,
        status: "HELD",
        totalPriceCents: 1500,
        expiresAt: new Date("2000-01-01T00:00:00.000Z"),
        seats: { create: [{ sessionId, seatId: seatIds.a3 }] },
      },
    });

    const swept = await app.get(SweepExpiredHoldsUseCase).sweep();
    expect(swept).toBeGreaterThanOrEqual(1);

    const after = await prisma.booking.findUnique({ where: { id: stale.id } });
    expect(after?.status).toBe("EXPIRED");
    const activeSeat = await prisma.bookingSeat.findFirst({
      where: { bookingId: stale.id, active: true },
    });
    expect(activeSeat).toBeNull();
  });
});
