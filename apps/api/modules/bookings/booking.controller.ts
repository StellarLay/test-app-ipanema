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
import { ApiCookieAuth, ApiHeader, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger'
import { CompanyParam, Endpoint } from '../../docs/endpoint.js'

const versionInput = z.object({ version: z.number().int().positive() })
const moveInput = bookingInput.pick({ slot: true, total: true }).extend(versionInput.shape)
const paymentInput = versionInput.extend({ payment })

@ApiTags('Бронирования')
@ApiCookieAuth('session')
@Controller()
@UseGuards(SessionGuard)
export class BookingController {
  constructor(
    private readonly service: BookingService,
    private readonly repository: BookingRepository,
  ) {}

  @Get('bookings')
  @Endpoint('Мои бронирования', 'Booking', {
    array: true,
    errors: [401],
    description: 'Записи клиента во всех компаниях, включая историю отмен. Сначала самые поздние даты.',
  })
  list(@UserId() userId: string) {
    return this.repository.forClient(userId)
  }

  @Post('companies/:companyId/bookings')
  @CompanyParam()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', format: 'uuid', example: crypto.randomUUID() },
    description:
      'Новый UUID для каждой заявки. При повторе с тем же телом и ключом возвращается сохранённый ответ.',
  })
  @Endpoint('Забронировать зал', 'Booking', {
    body: 'BookingInput',
    errors: [400, 401, 403, 404, 409],
    description: [
      'Сервер проверяет график и сумму total в копейках за одну встречу. В примере 17:30–19:30 стоят 2 900 ₽, после скидки DANCE10 — 2 610 ₽.',
      'Клиент бронирует для себя. Администратор может передать clientPhone или ручную скидку discountPercent. Промокод и ручная скидка взаимоисключающие.',
      'occurrences задаёт число еженедельных встреч от 1 до 12. Серия создаётся целиком, в ответе возвращается первая бронь. Конфликт времени, цены или ключа даёт 409.',
    ].join('\n\n'),
  })
  @HttpCode(200)
  create(
    @UserId() userId: string,
    @Param('companyId', parse(id)) companyId: string,
    @Headers('Idempotency-Key') key: string,
    @Body(parse(bookingInput)) input: z.infer<typeof bookingInput>,
  ) {
    return this.service.create(userId, companyId, id.parse(key), input)
  }

  @Patch('companies/:companyId/bookings/:bookingId')
  @ApiParam({ name: 'bookingId', schema: { type: 'string', format: 'uuid' } })
  @CompanyParam()
  @Endpoint('Перенести бронь', 'Booking', {
    body: 'MoveInput',
    errors: [400, 401, 403, 404, 409],
    description:
      'Администратор передаёт новый интервал, сумму с сохранённой скидкой и текущую версию. Для изменения суммы оплаченной брони сначала отметьте возврат.',
  })
  @UseGuards(CompanyGuard)
  move(
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Body(parse(moveInput)) input: z.infer<typeof moveInput>,
  ) {
    return this.service.move(companyId, bookingId, input)
  }

  @Patch('companies/:companyId/bookings/:bookingId/confirm')
  @ApiParam({ name: 'bookingId', schema: { type: 'string', format: 'uuid' } })
  @CompanyParam()
  @Endpoint('Подтвердить бронь', 'Booking', {
    body: 'ConfirmInput',
    errors: [400, 401, 403, 404, 409],
    description:
      'Администратор подтверждает ожидающую бронь до начала аренды. Передайте текущую версию. Повторное подтверждение возвращает бронь без нового события.',
  })
  @UseGuards(CompanyGuard)
  confirm(
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Body(parse(versionInput)) input: z.infer<typeof versionInput>,
  ) {
    return this.service.confirm(companyId, bookingId, input.version)
  }

  @Patch('companies/:companyId/bookings/:bookingId/payment')
  @ApiParam({ name: 'bookingId', schema: { type: 'string', format: 'uuid' } })
  @CompanyParam()
  @Endpoint('Изменить статус оплаты', 'Booking', {
    body: 'PaymentInput',
    errors: [400, 401, 403, 404, 409],
    description:
      'Администратор отмечает оплату или возврат вручную. Возврат доступен после оплаты. Изменение увеличивает версию брони.',
  })
  @UseGuards(CompanyGuard)
  changePayment(
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Body(parse(paymentInput)) input: z.infer<typeof paymentInput>,
  ) {
    return this.service.changePayment(companyId, bookingId, input.payment, input.version)
  }

  @Delete('companies/:companyId/bookings/:bookingId')
  @ApiParam({ name: 'bookingId', schema: { type: 'string', format: 'uuid' } })
  @CompanyParam()
  @ApiQuery({
    name: 'series',
    required: false,
    schema: { type: 'boolean', default: false },
    description: 'При true отменяются все будущие встречи серии.',
  })
  @Endpoint('Отменить бронь', 'Success', {
    errors: [400, 401, 404, 409],
    description:
      'Клиент или администратор может отменить запись до её начала. Время освобождается сразу. Отмена повторно возвращает ok.',
  })
  cancel(
    @UserId() userId: string,
    @Param('companyId', parse(id)) companyId: string,
    @Param('bookingId', parse(id)) bookingId: string,
    @Query('series') series?: string,
  ) {
    return this.service.cancel(userId, companyId, bookingId, series === 'true')
  }
}
