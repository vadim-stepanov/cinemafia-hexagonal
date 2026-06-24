import { MembershipSnapshot } from "../../../../shared/kernel/domain/entitlements.resolver";
import { MemberName } from "../out/member.repository";

// Subset of a member that booking needs to resolve entitlements for a hold.
export interface MemberForBooking {
  id: string;
  loyaltyDegree: number;
  membership: MembershipSnapshot | null;
}

// Driving (input) port: members' published lookups for sibling contexts (booking,
// club-notes, support reach it through their own deps, never the members tables).
export abstract class MemberDirectory {
  abstract findForBooking(userId: string): Promise<MemberForBooking | null>;
  abstract getDisplayNames(ids: string[]): Promise<MemberName[]>;
}
