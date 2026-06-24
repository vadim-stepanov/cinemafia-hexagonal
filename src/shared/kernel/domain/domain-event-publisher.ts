// Driven (output) port for publishing in-process domain events. The core depends
// on this abstraction; the infrastructure adapter bridges it to NestJS
// EventEmitter. Event payloads are neutral objects carrying a stable `name`.
export interface DomainEvent {
  readonly name: string;
}

export abstract class DomainEventPublisher {
  abstract publish(event: DomainEvent): void;
}
