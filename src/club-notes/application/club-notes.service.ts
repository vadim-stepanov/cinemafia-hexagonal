import { BookingHistoryUseCase } from "../../booking/application/ports/in/booking.use-cases";
import { CatalogReads } from "../../catalog/application/ports/in/catalog-reads.port";
import { MemberDirectory } from "../../members/application/ports/in/member-directory.port";
import { ForbiddenError, NotFoundError } from "../../shared/kernel/domain/errors";
import { ClubNote, ClubNoteView } from "../domain/club-note";
import { ListClubNotesUseCase, PostClubNoteUseCase } from "./ports/in/club-notes.use-cases";
import { ClubNoteRepository } from "./ports/out/club-note.repository";

// Thin members-only context (framework-free use-case). Every cross-context
// check goes through a neighbour's published port: membership + author names
// (members), session existence (catalog), a confirmed booking (booking). Depends
// one-way on all three; none depend on it.
export class ClubNotesService implements ListClubNotesUseCase, PostClubNoteUseCase {
  constructor(
    private readonly repo: ClubNoteRepository,
    private readonly members: MemberDirectory,
    private readonly catalog: CatalogReads,
    private readonly bookings: BookingHistoryUseCase,
  ) {}

  async list(userId: string, sessionId: string): Promise<ClubNoteView[]> {
    await this.requireActiveMember(userId);
    await this.requireSession(sessionId);
    const notes = await this.repo.listForSession(sessionId);
    return this.composeViews(notes);
  }

  async post(userId: string, sessionId: string, body: string): Promise<ClubNoteView> {
    const memberId = await this.requireActiveMember(userId);
    await this.requireSession(sessionId);
    if (!(await this.bookings.hasConfirmedBooking(memberId, sessionId))) {
      throw new ForbiddenError("You can only note sessions you have booked");
    }
    const note = await this.repo.create(memberId, sessionId, body);
    return (await this.composeViews([note]))[0];
  }

  private async requireActiveMember(userId: string): Promise<string> {
    const member = await this.members.findForBooking(userId);
    if (!member || member.membership?.status !== "ACTIVE") {
      throw new ForbiddenError("Club Notes are members-only (active membership required)");
    }
    return member.id;
  }

  private async requireSession(sessionId: string): Promise<void> {
    if (!(await this.catalog.sessionExists(sessionId))) {
      throw new NotFoundError(`Session ${sessionId} not found`);
    }
  }

  private async composeViews(notes: ClubNote[]): Promise<ClubNoteView[]> {
    const memberIds = [...new Set(notes.map((note) => note.memberId))];
    const names = await this.members.getDisplayNames(memberIds);
    const byId = new Map(names.map((entry) => [entry.id, entry.displayName]));
    return notes.map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.createdAt,
      member: { displayName: byId.get(note.memberId) ?? "" },
    }));
  }
}
