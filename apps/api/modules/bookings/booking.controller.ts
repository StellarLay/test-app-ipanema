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
  UseGuards,
} from '@nestjs/common'
import { bookingInput, id } from '@ipanema/contracts'
import { z } from 'zod'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { BookingRepository } from './booking.repository.js'
import { BookingService } from './booking.service.js'

const moveInput = bookingInput.extend({ version: z.number().int().positive() })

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

  @Delete('companies/:companyId/bookings/:bookingId')
  cancel(
    @UserId() userId: string,
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
  ) {
    return this.service.cancel(userId, companyId, bookingId)
  }
}
