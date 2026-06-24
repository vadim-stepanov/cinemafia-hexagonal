import { describe, expect, it } from "vitest";
import { MemberLoyalty } from "../../members/application/ports/in/member-loyalty.port";
import { AccrueLoyaltyService, DEGREES_PER_CONFIRMED_BOOKING } from "./accrue-loyalty.service";

class CapturingMemberLoyalty extends MemberLoyalty {
  readonly calls: { memberId: string; by: number }[] = [];
  increment(memberId: string, by: number): Promise<void> {
    this.calls.push({ memberId, by });
    return Promise.resolve();
  }
}

describe("AccrueLoyaltyService", () => {
  it("accrues one degree per confirmed booking through the members port", async () => {
    const members = new CapturingMemberLoyalty();
    await new AccrueLoyaltyService(members).accrueForConfirmedBooking("m1");
    expect(members.calls).toEqual([{ memberId: "m1", by: DEGREES_PER_CONFIRMED_BOOKING }]);
  });
});
