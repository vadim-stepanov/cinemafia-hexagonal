import { Global, Module } from "@nestjs/common";
import { Clock } from "../kernel/domain/clock";
import { DomainEventPublisher } from "../kernel/domain/domain-event-publisher";
import { EventEmitterDomainEventPublisher } from "./events/event-emitter.publisher";
import { SystemClock } from "./time/system-clock";

// Cross-cutting driven adapters bound to their kernel ports, available app-wide.
@Global()
@Module({
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: DomainEventPublisher, useClass: EventEmitterDomainEventPublisher },
  ],
  exports: [Clock, DomainEventPublisher],
})
export class SystemModule {}
