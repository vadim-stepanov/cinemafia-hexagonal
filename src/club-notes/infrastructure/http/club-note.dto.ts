import { ApiProperty } from "@nestjs/swagger";
import { Expose, Type } from "class-transformer";
import { ClubNoteView } from "../../domain/club-note";

export class ClubNoteAuthorDto {
  @Expose()
  @ApiProperty()
  displayName!: string;
}

export class ClubNoteResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  body!: string;

  @Expose()
  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: Date;

  @Expose()
  @Type(() => ClubNoteAuthorDto)
  @ApiProperty({ type: ClubNoteAuthorDto })
  member!: ClubNoteAuthorDto;
}

export function toClubNoteDto(view: ClubNoteView): ClubNoteResponseDto {
  return {
    id: view.id,
    body: view.body,
    createdAt: view.createdAt,
    member: { displayName: view.member.displayName },
  };
}
