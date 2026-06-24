import { Module } from "@nestjs/common";
import { EntitlementsResolver } from "./domain/entitlements.resolver";

// Wires the framework-free shared-kernel domain services for DI. The services
// themselves carry no @nestjs/* imports; this module is the only
// framework-aware file under shared/kernel. Imported by contexts that resolve
// entitlements (members, later booking).
@Module({
  providers: [EntitlementsResolver],
  exports: [EntitlementsResolver],
})
export class KernelModule {}
