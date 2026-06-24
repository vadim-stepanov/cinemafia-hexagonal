import { ClubNoteView } from "../../../domain/club-note";

export abstract class ListClubNotesUseCase {
  abstract list(userId: string, sessionId: string): Promise<ClubNoteView[]>;
}

export abstract class PostClubNoteUseCase {
  abstract post(userId: string, sessionId: string, body: string): Promise<ClubNoteView>;
}
