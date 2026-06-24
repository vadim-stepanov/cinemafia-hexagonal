import { Module } from "@nestjs/common";
import { MemberLoyalty } from "../members/application/ports/in/member-loyalty.port";
import { MembersModule } from "../members/members.module";
import { AccrueLoyaltyService } from "./application/accrue-loyalty.service";
import { AccrueLoyaltyUseCase } from "./application/ports/in/accrue-loyalty.use-case";
import { BookingConfirmedLoyaltyListener } from "./infrastructure/booking-confirmed.listener";

// Reactive context: subscribes to BookingConfirmed and accrues rank through the
// members port. Depends one-way on members; no own tables, no controller.
@Module({
  imports: [MembersModule],
  providers: [
    {
      provide: AccrueLoyaltyUseCase,
      useFactory: (members: MemberLoyalty) => new AccrueLoyaltyService(members),
      inject: [MemberLoyalty],
    },
    BookingConfirmedLoyaltyListener,
  ],
})
export class LoyaltyModule {}
