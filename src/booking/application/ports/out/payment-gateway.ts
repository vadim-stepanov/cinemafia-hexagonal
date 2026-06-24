export type PaymentOutcome = "SUCCEEDED" | "FAILED";

export interface PaymentResult {
  outcome: PaymentOutcome;
  providerRef: string;
}

export interface RefundResult {
  providerRef: string;
}

// Driven (output) port for the emulated payment gateway. The fake adapter and a
// real PSP adapter are interchangeable by a DI rebind — the core never changes.
export abstract class PaymentGateway {
  abstract charge(bookingId: string, amountCents: number): Promise<PaymentResult>;
  abstract refund(bookingId: string, amountCents: number): Promise<RefundResult>;
}
