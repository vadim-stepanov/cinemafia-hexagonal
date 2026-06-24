import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module";
import { MembersModule } from "../members/members.module";
import { Clock } from "../shared/kernel/domain/clock";
import { DomainEventPublisher } from "../shared/kernel/domain/domain-event-publisher";
import { EntitlementsResolver } from "../shared/kernel/domain/entitlements.resolver";
import { KernelModule } from "../shared/kernel/kernel.module";
import { AppConfigService } from "../shared/infrastructure/config/config.service";
import { BookingService } from "./application/booking.service";
import { SweepExpiredHoldsService } from "./application/sweep-expired-holds.service";
import {
  BookingHistoryUseCase,
  CancelBookingUseCase,
  ConfirmBookingUseCase,
  GetBookingUseCase,
  GetTakenSeatIdsUseCase,
  HoldBookingUseCase,
  ListBookingsUseCase,
  SweepExpiredHoldsUseCase,
} from "./application/ports/in/booking.use-cases";
import { BookingRepository } from "./application/ports/out/booking.repository";
import { MemberPort } from "./application/ports/out/member.port";
import { PaymentGateway } from "./application/ports/out/payment-gateway";
import { SessionCatalogPort } from "./application/ports/out/session-catalog.port";
import { CatalogBookingAdapter } from "./infrastructure/catalog/catalog-booking.adapter";
import { BookingController } from "./infrastructure/http/booking.controller";
import { MemberBookingAdapter } from "./infrastructure/members/member-booking.adapter";
import { FakePaymentAdapter } from "./infrastructure/payment/fake-payment.adapter";
import { PrismaBookingRepository } from "./infrastructure/persistence/prisma-booking.repository";
import { BookingExpiryScheduler } from "./infrastructure/schedule/booking-expiry.scheduler";

// DI wiring for the booking context: bind driven ports to adapters (useClass),
// build the framework-free BookingService (useFactory) and expose it behind
// each driving port (useExisting). Depends downward only on catalog + members.
@Module({
  imports: [CatalogModule, MembersModule, KernelModule],
  controllers: [BookingController],
  providers: [
    { provide: BookingRepository, useClass: PrismaBookingRepository },
    { provide: PaymentGateway, useClass: FakePaymentAdapter },
    { provide: SessionCatalogPort, useClass: CatalogBookingAdapter },
    { provide: MemberPort, useClass: MemberBookingAdapter },
    {
      provide: BookingService,
      useFactory: (
        repo: BookingRepository,
        payment: PaymentGateway,
        catalog: SessionCatalogPort,
        members: MemberPort,
        clock: Clock,
        events: DomainEventPublisher,
        entitlements: EntitlementsResolver,
        config: AppConfigService,
      ) =>
        new BookingService(repo, payment, catalog, members, clock, events, entitlements, {
          holdTtlSeconds: config.holdTtlSeconds,
          refundWindowHours: config.refundWindowHours,
          partialRefundPercent: config.partialRefundPercent,
        }),
      inject: [
        BookingRepository,
        PaymentGateway,
        SessionCatalogPort,
        MemberPort,
        Clock,
        DomainEventPublisher,
        EntitlementsResolver,
        AppConfigService,
      ],
    },
    { provide: HoldBookingUseCase, useExisting: BookingService },
    { provide: ConfirmBookingUseCase, useExisting: BookingService },
    { provide: CancelBookingUseCase, useExisting: BookingService },
    { provide: GetBookingUseCase, useExisting: BookingService },
    { provide: ListBookingsUseCase, useExisting: BookingService },
    { provide: GetTakenSeatIdsUseCase, useExisting: BookingService },
    { provide: BookingHistoryUseCase, useExisting: BookingService },
    {
      provide: SweepExpiredHoldsUseCase,
      useFactory: (repo: BookingRepository, clock: Clock) =>
        new SweepExpiredHoldsService(repo, clock),
      inject: [BookingRepository, Clock],
    },
    BookingExpiryScheduler,
  ],
  exports: [GetTakenSeatIdsUseCase, BookingHistoryUseCase],
})
export class BookingModule {}
