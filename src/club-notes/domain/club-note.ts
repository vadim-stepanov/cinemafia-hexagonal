export interface ClubNote {
  id: string;
  body: string;
  createdAt: Date;
  memberId: string;
}

// The author's display name is composed from the members port (the note→member
// relation is cut at the context boundary).
export interface ClubNoteView {
  id: string;
  body: string;
  createdAt: Date;
  member: { displayName: string };
}
