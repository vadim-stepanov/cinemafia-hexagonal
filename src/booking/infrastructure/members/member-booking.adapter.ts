import { Injectable } from "@nestjs/common";
import {
  MemberDirectory,
  MemberForBooking,
} from "../../../members/application/ports/in/member-directory.port";
import { MemberPort } from "../../application/ports/out/member.port";

// ACL adapter: implements booking's MemberPort by delegating to members'
// MemberDirectory driving port.
@Injectable()
export class MemberBookingAdapter extends MemberPort {
  constructor(private readonly members: MemberDirectory) {
    super();
  }

  findForBooking(userId: string): Promise<MemberForBooking | null> {
    return this.members.findForBooking(userId);
  }
}
