import { Controller, Get, Param, Query, SerializeOptions } from "@nestjs/common";
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { SessionListFilter } from "../../../catalog/application/ports/in/catalog-reads.port";
import { Public } from "../../../shared/infrastructure/auth/public.decorator";
import { BrowseCatalogUseCase } from "../../application/ports/in/browse-catalog.use-case";
import { ListSessionsQueryDto } from "./list-sessions.query.dto";
import { SessionDetailResponseDto } from "./session-detail.dto";
import { SessionSummaryResponseDto } from "./session-summary.dto";
import { toDetailDto, toSummaryDto } from "./session.mapper";

// Driving adapter for the public read surface. Maps the transport query into a
// catalog SessionListFilter (DTO → command), calls the input port, maps the
// domain read-models back into DTOs.
@ApiTags("catalog")
@Public()
@Controller("sessions")
export class BrowseController {
  constructor(private readonly browse: BrowseCatalogUseCase) {}

  @Get()
  @SerializeOptions({ type: SessionSummaryResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: SessionSummaryResponseDto, isArray: true })
  async list(@Query() query: ListSessionsQueryDto): Promise<SessionSummaryResponseDto[]> {
    const filter: SessionListFilter = {
      kind: query.kind,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    };
    const sessions = await this.browse.list(filter);
    return sessions.map(toSummaryDto);
  }

  @Get(":id")
  @SerializeOptions({ type: SessionDetailResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: SessionDetailResponseDto })
  @ApiNotFoundResponse({ description: "Session not found." })
  async view(@Param("id") id: string): Promise<SessionDetailResponseDto> {
    const session = await this.browse.view(id);
    return toDetailDto(session);
  }
}
