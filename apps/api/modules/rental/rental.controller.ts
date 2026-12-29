import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { date, id, locationInput, promoCode, promoInput } from '@ipanema/contracts'
import { Database } from '../../db/database.module.js'
import { locations, promos } from '../../db/schema.js'
import { parse, requireRow } from '../../libs/http.js'
import { CompanyGuard, SessionGuard } from '../auth/auth.guard.js'
import { AnalyticsService } from './analytics.service.js'
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger'
import { CompanyParam, DayQuery, Endpoint } from '../../docs/endpoint.js'

@CompanyParam()
@Controller('companies/:companyId')
export class RentalController {
  constructor(
    private readonly database: Database,
    private readonly analytics: AnalyticsService,
  ) {}

  @Get('promos/:code')
  @ApiTags('Локации и скидки')
  @ApiParam({ name: 'code', schema: { type: 'string', example: 'DANCE10' } })
  @Endpoint('Проверить промокод', 'Discount', {
    errors: [400],
    description:
      'Возвращает размер скидки для активного кода этой компании. При бронировании код проверяется повторно.',
  })
  async lookup(
    @Param('companyId', parse(id)) companyId: string,
    @Param('code', parse(promoCode)) code: string,
  ) {
    const [promo] = await this.database.db
      .select({ code: promos.code, percent: promos.percent })
      .from(promos)
      .where(and(eq(promos.companyId, companyId), eq(promos.code, code), eq(promos.active, true)))
    if (!promo) throw new BadRequestException('Промокод недействителен для этой компании')
    return promo
  }

  @Get('promos')
  @ApiTags('Локации и скидки')
  @ApiCookieAuth('session')
  @Endpoint('Список промокодов', 'Promo', {
    array: true,
    errors: [400, 401, 403],
    description: 'Все коды компании, включая отключённые.',
  })
  @UseGuards(SessionGuard, CompanyGuard)
  list(@Param('companyId', parse(id)) companyId: string) {
    return this.database.db.select().from(promos).where(eq(promos.companyId, companyId)).orderBy(promos.code)
  }

  @Post('promos')
  @ApiTags('Локации и скидки')
  @ApiCookieAuth('session')
  @Endpoint('Создать промокод', 'Promo', { body: 'PromoInput', status: 201, errors: [400, 401, 403, 409] })
  @UseGuards(SessionGuard, CompanyGuard)
  async createPromo(
    @Param('companyId', parse(id)) companyId: string,
    @Body(parse(promoInput)) input: z.infer<typeof promoInput>,
  ) {
    const [promo] = await this.database.db
      .insert(promos)
      .values({ companyId, ...input })
      .returning()
    return promo
  }

  @Patch('promos/:promoId')
  @ApiParam({ name: 'promoId', schema: { type: 'string', format: 'uuid' } })
  @ApiTags('Локации и скидки')
  @ApiCookieAuth('session')
  @Endpoint('Изменить промокод', 'Promo', {
    body: 'PromoInput',
    errors: [400, 401, 403, 404, 409],
    description:
      'Чтобы отключить скидку для новых броней, укажите active = false. В существующих бронях сохранится исходная скидка.',
  })
  @UseGuards(SessionGuard, CompanyGuard)
  async updatePromo(
    @Param('companyId', parse(id)) companyId: string,
    @Param('promoId', parse(id)) promoId: string,
    @Body(parse(promoInput)) input: z.infer<typeof promoInput>,
  ) {
    const [promo] = await this.database.db
      .update(promos)
      .set(input)
      .where(and(eq(promos.companyId, companyId), eq(promos.id, promoId)))
      .returning()
    return requireRow(promo)
  }

  @Post('locations')
  @ApiTags('Локации и скидки')
  @ApiCookieAuth('session')
  @Endpoint('Добавить локацию', 'Location', {
    body: 'LocationInput',
    status: 201,
    errors: [400, 401, 403, 409],
  })
  @UseGuards(SessionGuard, CompanyGuard)
  async createLocation(
    @Param('companyId', parse(id)) companyId: string,
    @Body(parse(locationInput)) input: z.infer<typeof locationInput>,
  ) {
    const [location] = await this.database.db
      .insert(locations)
      .values({ companyId, ...input })
      .returning()
    return location
  }

  @Patch('locations/:locationId')
  @ApiParam({ name: 'locationId', schema: { type: 'string', format: 'uuid' } })
  @ApiTags('Локации и скидки')
  @ApiCookieAuth('session')
  @Endpoint('Изменить название и адрес локации', 'Location', {
    body: 'LocationInput',
    errors: [400, 401, 403, 404, 409],
  })
  @UseGuards(SessionGuard, CompanyGuard)
  async updateLocation(
    @Param('companyId', parse(id)) companyId: string,
    @Param('locationId', parse(id)) locationId: string,
    @Body(parse(locationInput)) input: z.infer<typeof locationInput>,
  ) {
    const [location] = await this.database.db
      .update(locations)
      .set(input)
      .where(and(eq(locations.companyId, companyId), eq(locations.id, locationId)))
      .returning()
    return requireRow(location)
  }

  @Get('analytics')
  @ApiTags('Аналитика')
  @ApiCookieAuth('session')
  @DayQuery('from')
  @DayQuery('to')
  @Endpoint('Выручка и загрузка залов', 'Analytics', {
    array: true,
    errors: [400, 401, 403],
    description:
      'Период по датам аренды, включая обе границы, до 366 дней. Выручка учитывает оплаты за вычетом возвратов. Загрузка рассчитывается как bookedMinutes / capacityMinutes по текущему графику.',
  })
  @UseGuards(SessionGuard, CompanyGuard)
  report(
    @Param('companyId', parse(id)) companyId: string,
    @Query('from', parse(date)) from: string,
    @Query('to', parse(date)) to: string,
  ) {
    return this.analytics.report(companyId, from, to)
  }
}
