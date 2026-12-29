import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { companyInput, date, hallInput, id, type HallInput } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { HallService } from './hall.service.js'
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger'
import { CompanyParam, DayQuery, Endpoint } from '../../docs/endpoint.js'

@ApiTags('Компании и залы')
@Controller()
export class HallController {
  constructor(private readonly service: HallService) {}

  @Post('companies')
  @ApiCookieAuth('session')
  @Endpoint('Создать компанию', 'Company', {
    body: 'CompanyInput',
    errors: [400, 401],
    description:
      'Создатель становится администратором. Компания получает основную площадку и уникальный slug для публичной ссылки.',
  })
  @HttpCode(200)
  @UseGuards(SessionGuard)
  createCompany(@UserId() userId: string, @Body(parse(companyInput)) input: { name: string }) {
    return this.service.createCompany(userId, input.name)
  }

  @Get('public/:slug')
  @ApiParam({
    name: 'slug',
    schema: { type: 'string', format: 'uuid', example: '10000000-0000-4000-8000-000000000001' },
  })
  @DayQuery()
  @Endpoint('Посмотреть занятость по публичной ссылке', 'PublicCalendar', {
    description:
      'Публичный календарь содержит расписание, тарифы и занятые интервалы в busy. Массив bookings всегда пуст.',
    errors: [400, 404],
  })
  publicCalendar(@Param('slug', parse(id)) slug: string, @Query('day', parse(date)) day: string) {
    return this.service.calendar(slug, day, false)
  }

  @Get('companies/:companyId/calendar')
  @ApiCookieAuth('session')
  @CompanyParam()
  @DayQuery()
  @Endpoint('Открыть календарь администратора', 'Calendar', {
    description:
      'Все залы компании, их графики и активные бронирования на выбранный день. Здесь можно получить ID зала и версию брони.',
    errors: [400, 401, 403, 404],
  })
  @UseGuards(SessionGuard, CompanyGuard)
  calendar(@Param('companyId', parse(id)) companyId: string, @Query('day', parse(date)) day: string) {
    return this.service.calendar(companyId, day, true)
  }

  @Post('companies/:companyId/halls')
  @ApiCookieAuth('session')
  @CompanyParam()
  @Endpoint('Добавить зал', 'Hall', {
    body: 'HallInput',
    errors: [400, 401, 403],
    description:
      'Укажите один рабочий интервал для каждого дня недели. Понедельник — 1, воскресенье — 7. При пересечении тарифов применяется подходящая ставка с наибольшим порогом длительности.',
  })
  @HttpCode(200)
  @UseGuards(SessionGuard, CompanyGuard)
  create(@Param('companyId', parse(id)) companyId: string, @Body(parse(hallInput)) input: HallInput) {
    return this.service.create(companyId, input)
  }

  @Put('companies/:companyId/halls/:hallId')
  @ApiParam({ name: 'hallId', schema: { type: 'string', format: 'uuid' } })
  @ApiCookieAuth('session')
  @CompanyParam()
  @Endpoint('Обновить расписание и тарифы зала', 'Hall', {
    body: 'HallInput',
    errors: [400, 401, 403, 404],
    description: 'Передайте полные настройки зала. Без locationId текущая локация сохраняется.',
  })
  @UseGuards(SessionGuard, CompanyGuard)
  update(
    @Param('companyId', parse(id)) companyId: string,
    @Param('hallId', parse(id)) hallId: string,
    @Body(parse(hallInput)) input: HallInput,
  ) {
    return this.service.update(companyId, hallId, input)
  }
}
