import { ClubNote } from "../../../domain/club-note";

export abstract class ClubNoteRepository {
  abstract listForSession(sessionId: string): Promise<ClubNote[]>;
  abstract create(memberId: string, sessionId: string, body: string): Promise<ClubNote>;
}
