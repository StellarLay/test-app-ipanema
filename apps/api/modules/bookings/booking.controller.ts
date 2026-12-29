import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { bookingInput, id, payment } from '@ipanema/contracts'
import { z } from 'zod'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { BookingRepository } from './booking.repository.js'
import { BookingService } from './booking.service.js'

const moveInput = bookingInput
  .pick({ slot: true, total: true })
  .extend({ version: z.number().int().positive() })
const paymentInput = z.object({ payment, version: z.number().int().positive() })

@Controller()
@UseGuards(SessionGuard)
export class BookingController {
  constructor(
    private readonly service: BookingService,
    private readonly repository: BookingRepository,
  ) {}

  @Get('bookings')
  list(@UserId() userId: string) {
    return this.repository.forClient(userId)
  }

  @Post('companies/:companyId/bookings')
  @HttpCode(200)
  create(
    @UserId() userId: string,
    @Param('companyId', parse(id)) companyId: string,
    @Headers('idempotency-key') key: string,
    @Body(parse(bookingInput)) input: z.infer<typeof bookingInput>,
  ) {
    return this.service.create(userId, companyId, id.parse(key), input)
  }

  @Patch('companies/:companyId/bookings/:bookingId')
  @UseGuards(CompanyGuard)
  move(
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Body(parse(moveInput)) input: z.infer<typeof moveInput>,
  ) {
    return this.service.move(companyId, bookingId, input)
  }

  @Patch('companies/:companyId/bookings/:bookingId/payment')
  @UseGuards(CompanyGuard)
  changePayment(
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Body(parse(paymentInput)) input: z.infer<typeof paymentInput>,
  ) {
    return this.service.changePayment(companyId, bookingId, input.payment, input.version)
  }

  @Delete('companies/:companyId/bookings/:bookingId')
  cancel(
    @UserId() userId: string,
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Query('series') series?: string,
  ) {
    return this.service.cancel(userId, companyId, bookingId, series === 'true')
  }
}
