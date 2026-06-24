import { Body, Controller, Get, HttpCode, Param, Post, SerializeOptions } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiSecurity,
  ApiTags,
} from "@nestjs/swagger";
import { CurrentUserId } from "../../../shared/infrastructure/auth/current-user.decorator";
import {
  CancelBookingUseCase,
  ConfirmBookingUseCase,
  GetBookingUseCase,
  HoldBookingUseCase,
  ListBookingsUseCase,
} from "../../application/ports/in/booking.use-cases";
import { BookingResponseDto, BookingSummaryResponseDto } from "./booking.dto";
import { toBookingDto, toBookingSummaryDto } from "./booking.mapper";
import { HoldBookingDto } from "./hold-booking.dto";

// Driving adapter: maps identity + transport DTO into application commands, calls
// the input ports, maps results into response DTOs.
@ApiTags("booking")
@ApiBearerAuth()
@ApiSecurity("X-User-Id")
@Controller("bookings")
export class BookingController {
  constructor(
    private readonly holdBooking: HoldBookingUseCase,
    private readonly confirmBooking: ConfirmBookingUseCase,
    private readonly cancelBooking: CancelBookingUseCase,
    private readonly getBooking: GetBookingUseCase,
    private readonly listBookings: ListBookingsUseCase,
  ) {}

  @Post("hold")
  @SerializeOptions({ type: BookingResponseDto, excludeExtraneousValues: true })
  @ApiCreatedResponse({ type: BookingResponseDto })
  async hold(
    @CurrentUserId() userId: string,
    @Body() dto: HoldBookingDto,
  ): Promise<BookingResponseDto> {
    const result = await this.holdBooking.hold({
      userId,
      sessionId: dto.sessionId,
      seatIds: dto.seatIds,
      cabinId: dto.cabinId,
      guestCount: dto.guestCount,
    });
    return toBookingDto(result);
  }

  @Post(":id/confirm")
  @HttpCode(200)
  @SerializeOptions({ type: BookingResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: BookingResponseDto })
  async confirm(
    @CurrentUserId() userId: string,
    @Param("id") id: string,
  ): Promise<BookingResponseDto> {
    return toBookingDto(await this.confirmBooking.confirm({ userId, bookingId: id }));
  }

  @Post(":id/cancel")
  @HttpCode(200)
  @SerializeOptions({ type: BookingResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: BookingResponseDto })
  async cancel(
    @CurrentUserId() userId: string,
    @Param("id") id: string,
  ): Promise<BookingResponseDto> {
    return toBookingDto(await this.cancelBooking.cancel({ userId, bookingId: id }));
  }

  @Get()
  @SerializeOptions({ type: BookingSummaryResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: BookingSummaryResponseDto, isArray: true })
  async list(@CurrentUserId() userId: string): Promise<BookingSummaryResponseDto[]> {
    const results = await this.listBookings.list(userId);
    return results.map(toBookingSummaryDto);
  }

  @Get(":id")
  @SerializeOptions({ type: BookingResponseDto, excludeExtraneousValues: true })
  @ApiOkResponse({ type: BookingResponseDto })
  async get(
    @CurrentUserId() userId: string,
    @Param("id") id: string,
  ): Promise<BookingResponseDto> {
    return toBookingDto(await this.getBooking.get({ userId, bookingId: id }));
  }
}
