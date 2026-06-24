import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { configureApp } from "../src/app.setup";
import { PrismaService } from "../src/shared/infrastructure/persistence/prisma.service";

describe("Club Notes + Support (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const memberUser = "e2e-notes-member";
  const plainUser = "e2e-notes-plain";
  let memberId: string;
  let plainId: string;
  let hallId: string;
  let bookedSession: string;
  let unbookedSession: string;
  let movieId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const member = await prisma.member.create({
      data: {
        userId: memberUser,
        displayName: "Club Member",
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

    const plain = await prisma.member.create({
      data: { userId: plainUser, displayName: "No Membership" },
    });
    plainId = plain.id;

    const hall = await prisma.hall.create({ data: { name: "E2E Notes Hall" } });
    hallId = hall.id;
    const movie = await prisma.movie.create({ data: { title: "E2E Notes Movie", durationMin: 100 } });
    movieId = movie.id;

    const makeSession = async () =>
      prisma.session.create({
        data: {
          hallId,
          kind: "PREMIERE",
          startsAt: new Date("2999-01-01T18:00:00.000Z"),
          endsAt: new Date("2999-01-01T20:00:00.000Z"),
          basePriceStandardCents: 1500,
          basePriceReclinerCents: 2500,
          basePricePremiumCents: 4000,
          cabinPriceCents: 12000,
          movies: { create: [{ movieId, position: 1 }] },
        },
      });
    bookedSession = (await makeSession()).id;
    unbookedSession = (await makeSession()).id;

    // A confirmed booking by the member on the booked session.
    await prisma.booking.create({
      data: {
        memberId,
        sessionId: bookedSession,
        status: "CONFIRMED",
        totalPriceCents: 1500,
        confirmedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    await prisma.clubNote.deleteMany({ where: { sessionId: { in: [bookedSession, unbookedSession] } } });
    await prisma.supportTicket.deleteMany({ where: { memberId } });
    await prisma.booking.deleteMany({ where: { sessionId: { in: [bookedSession, unbookedSession] } } });
    await prisma.session.deleteMany({ where: { id: { in: [bookedSession, unbookedSession] } } });
    await prisma.movie.deleteMany({ where: { id: movieId } });
    await prisma.hall.deleteMany({ where: { id: hallId } });
    await prisma.member.deleteMany({ where: { id: { in: [memberId, plainId] } } });
    await app.close();
  });

  it("opens a support ticket and publishes the event (200/201)", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/support")
      .set("X-User-Id", memberUser)
      .send({ subject: "Help", body: "Something went wrong" })
      .expect(201);
    expect(res.body).toMatchObject({ subject: "Help", status: "OPEN" });
  });

  it("rejects Club Notes for a non-member (403)", async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/sessions/${bookedSession}/notes`)
      .set("X-User-Id", plainUser)
      .expect(403);
  });

  it("lets an active member post a note for a session they booked, then lists it", async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/v1/sessions/${bookedSession}/notes`)
      .set("X-User-Id", memberUser)
      .send({ body: "Loved the premiere!" })
      .expect(201);
    expect(created.body).toMatchObject({
      body: "Loved the premiere!",
      member: { displayName: "Club Member" },
    });

    const list = await request(app.getHttpServer())
      .get(`/api/v1/sessions/${bookedSession}/notes`)
      .set("X-User-Id", memberUser)
      .expect(200);
    expect((list.body as Array<{ body: string }>).some((n) => n.body === "Loved the premiere!")).toBe(true);
  });

  it("forbids posting a note for a session the member has not booked (403)", async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/sessions/${unbookedSession}/notes`)
      .set("X-User-Id", memberUser)
      .send({ body: "I did not book this" })
      .expect(403);
  });
});
