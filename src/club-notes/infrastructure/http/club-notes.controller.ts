import { Body, Controller, Get, Param, Post, SerializeOptions } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiSecurity,
  ApiTags,
} from "@nestjs/swagger";
import { CurrentUserId } from "../../../shared/infrastructure/auth/current-user.decorator";
import {
  ListClubNotesUseCase,
  PostClubNoteUseCase,
} from "../../application/ports/in/club-notes.use-cases";
import { ClubNoteResponseDto, toClubNoteDto } from "./club-note.dto";
import { CreateClubNoteDto } from "./create-club-note.dto";

@ApiTags("club-notes")
@ApiBearerAuth()
@ApiSecurity("X-User-Id")
@ApiForbiddenResponse({ description: "Active membership (and a booking, to post) required." })
@SerializeOptions({ type: ClubNoteResponseDto, excludeExtraneousValues: true })
@Controller("sessions/:sessionId/notes")
export class ClubNotesController {
  constructor(
    private readonly listNotes: ListClubNotesUseCase,
    private readonly postNote: PostClubNoteUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: ClubNoteResponseDto, isArray: true })
  async list(
    @CurrentUserId() userId: string,
    @Param("sessionId") sessionId: string,
  ): Promise<ClubNoteResponseDto[]> {
    const views = await this.listNotes.list(userId, sessionId);
    return views.map(toClubNoteDto);
  }

  @Post()
  @ApiCreatedResponse({ type: ClubNoteResponseDto })
  async create(
    @CurrentUserId() userId: string,
    @Param("sessionId") sessionId: string,
    @Body() dto: CreateClubNoteDto,
  ): Promise<ClubNoteResponseDto> {
    return toClubNoteDto(await this.postNote.post(userId, sessionId, dto.body));
  }
}
