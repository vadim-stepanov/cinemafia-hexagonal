// Driving (input) port: members owns the loyaltyDegree stat; the
// loyalty context accrues rank through this port, never by writing members tables.
export abstract class MemberLoyalty {
  abstract increment(memberId: string, by: number): Promise<void>;
}
