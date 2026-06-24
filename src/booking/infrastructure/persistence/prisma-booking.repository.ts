import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { ConflictError } from "../../../shared/kernel/domain/errors";
import { PrismaService } from "../../../shared/infrastructure/persistence/prisma.service";
import {
  BookingRepository,
  CreateHoldInput,
} from "../../application/ports/out/booking.repository";
import { BookingControl, BookingRecord } from "../../domain/booking";

const recordSelect = {
  id: true,
  memberId: true,
  sessionId: true,
  cabinId: true,
  status: true,
  guestCount: true,
  totalPriceCents: true,
  expiresAt: true,
  confirmedAt: true,
  cancelledAt: true,
  createdAt: true,
  seats: { where: { active: true }, select: { seatId: true } },
  payment: { select: { status: true, amountCents: true } },
} satisfies Prisma.BookingSelect;

const controlSelect = {
  id: true,
  memberId: true,
  sessionId: true,
  status: true,
  totalPriceCents: true,
  expiresAt: true,
} satisfies Prisma.BookingSelect;

type RecordRow = Prisma.BookingGetPayload<{ select: typeof recordSelect }>;

// Driven adapter: implements the BookingRepository port over Prisma. Each atomic
// operation owns its transaction here, so the core stays Prisma-ignorant.
@Injectable()
export class PrismaBookingRepository extends BookingRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async createHold(input: CreateHoldInput): Promise<string> {
    try {
      const created = await this.prisma.booking.create({
        data: {
          memberId: input.memberId,
          sessionId: input.sessionId,
          cabinId: input.cabinId,
          status: "HELD",
          guestCount: input.guestCount,
          totalPriceCents: input.totalPriceCents,
          expiresAt: input.expiresAt,
          seats:
            input.seatIds.length > 0
              ? { create: input.seatIds.map((seatId) => ({ sessionId: input.sessionId, seatId })) }
              : undefined,
        },
        select: { id: true },
      });
      return created.id;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictError("One or more seats (or the cabin) are no longer available");
      }
      throw error;
    }
  }

  async findControl(id: string): Promise<BookingControl | null> {
    return this.prisma.booking.findUnique({ where: { id }, select: controlSelect });
  }

  async findRecord(id: string): Promise<BookingRecord | null> {
    const row = await this.prisma.booking.findUnique({ where: { id }, select: recordSelect });
    return row ? toRecord(row) : null;
  }

  async findRecordForMember(id: string, memberId: string): Promise<BookingRecord | null> {
    const row = await this.prisma.booking.findFirst({
      where: { id, memberId },
      select: recordSelect,
    });
    return row ? toRecord(row) : null;
  }

  async listForMember(memberId: string): Promise<BookingRecord[]> {
    const rows = await this.prisma.booking.findMany({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      select: recordSelect,
    });
    return rows.map(toRecord);
  }

  async markConfirmed(id: string, amountCents: number, providerRef: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: { id, status: "HELD" },
        data: { status: "CONFIRMED", confirmedAt: new Date(), expiresAt: null },
      });
      if (updated.count === 0) {
        return false;
      }
      await tx.payment.upsert({
        where: { bookingId: id },
        create: { bookingId: id, status: "SUCCEEDED", amountCents, providerRef },
        update: { status: "SUCCEEDED", providerRef },
      });
      return true;
    });
  }

  async markPaymentFailed(id: string, amountCents: number, providerRef: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.booking.updateMany({
        where: { id, status: "HELD" },
        data: { status: "EXPIRED", expiresAt: null },
      });
      await tx.bookingSeat.updateMany({ where: { bookingId: id }, data: { active: false } });
      await tx.payment.upsert({
        where: { bookingId: id },
        create: { bookingId: id, status: "FAILED", amountCents, providerRef },
        update: { status: "FAILED", providerRef },
      });
    });
  }

  async markCancelled(id: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: { id, status: "CONFIRMED" },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
      if (updated.count === 0) {
        return false;
      }
      await tx.bookingSeat.updateMany({ where: { bookingId: id }, data: { active: false } });
      await tx.payment.updateMany({ where: { bookingId: id }, data: { status: "REFUNDED" } });
      return true;
    });
  }

  async releaseExpiredHold(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.booking.updateMany({
        where: { id, status: "HELD" },
        data: { status: "EXPIRED", expiresAt: null },
      });
      await tx.bookingSeat.updateMany({ where: { bookingId: id }, data: { active: false } });
    });
  }

  async sweepExpiredHolds(now: Date): Promise<number> {
    const stale = await this.prisma.booking.findMany({
      where: { status: "HELD", expiresAt: { lte: now } },
      select: { id: true },
    });
    if (stale.length === 0) {
      return 0;
    }
    const ids = stale.map((booking) => booking.id);
    await this.prisma.$transaction(async (tx) => {
      await tx.booking.updateMany({
        where: { id: { in: ids }, status: "HELD" },
        data: { status: "EXPIRED", expiresAt: null },
      });
      await tx.bookingSeat.updateMany({ where: { bookingId: { in: ids } }, data: { active: false } });
    });
    return ids.length;
  }

  async findActiveTakenSeatIds(sessionId: string): Promise<string[]> {
    const rows = await this.prisma.bookingSeat.findMany({
      where: { sessionId, active: true },
      select: { seatId: true },
    });
    return rows.map((row) => row.seatId);
  }

  async hasConfirmedBooking(memberId: string, sessionId: string): Promise<boolean> {
    const row = await this.prisma.booking.findFirst({
      where: { memberId, sessionId, status: "CONFIRMED" },
      select: { id: true },
    });
    return row !== null;
  }
}

function toRecord(row: RecordRow): BookingRecord {
  return {
    id: row.id,
    memberId: row.memberId,
    sessionId: row.sessionId,
    cabinId: row.cabinId,
    status: row.status,
    guestCount: row.guestCount,
    totalPriceCents: row.totalPriceCents,
    expiresAt: row.expiresAt,
    confirmedAt: row.confirmedAt,
    cancelledAt: row.cancelledAt,
    createdAt: row.createdAt,
    seatIds: row.seats.map((seat) => seat.seatId),
    payment: row.payment
      ? { status: row.payment.status, amountCents: row.payment.amountCents }
      : null,
  };
}
