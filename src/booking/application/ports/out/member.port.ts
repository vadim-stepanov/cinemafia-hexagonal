import { MemberForBooking } from "../../../../members/application/ports/in/member-directory.port";

// Driven (output) ACL port: what booking needs from the members context. A
// booking-side adapter delegates to members' MemberDirectory.
export abstract class MemberPort {
  abstract findForBooking(userId: string): Promise<MemberForBooking | null>;
}
