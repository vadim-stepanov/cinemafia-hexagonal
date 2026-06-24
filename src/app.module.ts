import { Module } from "@nestjs/common";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule } from "@nestjs/schedule";
import { ConfigModule } from "./shared/infrastructure/config/config.module";
import { PrismaModule } from "./shared/infrastructure/persistence/prisma.module";
import { AuthModule } from "./shared/infrastructure/auth/auth.module";
import { SystemModule } from "./shared/infrastructure/system.module";
import { HealthModule } from "./shared/infrastructure/health/health.module";
import { CatalogModule } from "./catalog/catalog.module";
import { BookingModule } from "./booking/booking.module";
import { BrowseModule } from "./browse/browse.module";
import { MembersModule } from "./members/members.module";
import { LoyaltyModule } from "./loyalty/loyalty.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { ClubNotesModule } from "./club-notes/club-notes.module";
import { SupportModule } from "./support/support.module";

// Composition root. Shared infrastructure + bounded-context modules wired here as
// they land — each exposing its driving ports and binding driven ports to
// adapters via DI.
@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuthModule,
    SystemModule,
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    HealthModule,
    CatalogModule,
    BookingModule,
    BrowseModule,
    MembersModule,
    LoyaltyModule,
    NotificationsModule,
    ClubNotesModule,
    SupportModule,
  ],
})
export class AppModule {}
