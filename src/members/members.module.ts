import { Module } from "@nestjs/common";
import { EntitlementsResolver } from "../shared/kernel/domain/entitlements.resolver";
import { KernelModule } from "../shared/kernel/kernel.module";
import { GetMeService } from "./application/get-me.service";
import { MemberDirectoryService } from "./application/member-directory.service";
import { MemberLoyaltyService } from "./application/member-loyalty.service";
import { GetMeUseCase } from "./application/ports/in/get-me.use-case";
import { MemberDirectory } from "./application/ports/in/member-directory.port";
import { MemberLoyalty } from "./application/ports/in/member-loyalty.port";
import { MemberRepository } from "./application/ports/out/member.repository";
import { MembersController } from "./infrastructure/http/members.controller";
import { PrismaMemberRepository } from "./infrastructure/persistence/prisma-member.repository";

// DI wiring (composition) for the members context: bind driven ports to adapters
// (useClass) and build framework-free use-cases (useFactory). MemberDirectory
// (reads) and MemberLoyalty (rank accrual) are exported as the published API
// sibling contexts depend on.
@Module({
  imports: [KernelModule],
  controllers: [MembersController],
  providers: [
    { provide: MemberRepository, useClass: PrismaMemberRepository },
    {
      provide: GetMeUseCase,
      useFactory: (members: MemberRepository, entitlements: EntitlementsResolver) =>
        new GetMeService(members, entitlements),
      inject: [MemberRepository, EntitlementsResolver],
    },
    {
      provide: MemberDirectory,
      useFactory: (members: MemberRepository) => new MemberDirectoryService(members),
      inject: [MemberRepository],
    },
    {
      provide: MemberLoyalty,
      useFactory: (members: MemberRepository) => new MemberLoyaltyService(members),
      inject: [MemberRepository],
    },
  ],
  exports: [MemberDirectory, MemberLoyalty],
})
export class MembersModule {}
