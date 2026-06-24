import { Member } from "../../../domain/member";

export interface MemberName {
  id: string;
  displayName: string;
}

// Driven (output) port. Declared as an abstract class so it doubles as the DI
// token; persistence adapters implement it.
export abstract class MemberRepository {
  abstract findByUserId(userId: string): Promise<Member | null>;
  abstract incrementLoyaltyDegree(memberId: string, by: number): Promise<void>;
  abstract findDisplayNamesByIds(ids: string[]): Promise<MemberName[]>;
}
