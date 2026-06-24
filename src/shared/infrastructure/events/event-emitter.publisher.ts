import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { DomainEvent, DomainEventPublisher } from "../../kernel/domain/domain-event-publisher";

// Driven adapter: bridges the DomainEventPublisher port to the in-process NestJS
// EventEmitter. Listeners (loyalty, notifications) subscribe by event name.
@Injectable()
export class EventEmitterDomainEventPublisher extends DomainEventPublisher {
  constructor(private readonly emitter: EventEmitter2) {
    super();
  }

  publish(event: DomainEvent): void {
    this.emitter.emit(event.name, event);
  }
}
