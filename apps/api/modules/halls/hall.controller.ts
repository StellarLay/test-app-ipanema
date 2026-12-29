import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { companyInput, date, hallInput, id, type HallInput } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { HallService } from './hall.service.js'

@Controller()
export class HallController {
  constructor(private readonly service: HallService) {}

  @Post('companies')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  createCompany(@UserId() userId: string, @Body(parse(companyInput)) input: { name: string }) {
    return this.service.createCompany(userId, input.name)
  }

  @Get('public/:slug')
  publicCalendar(@Param('slug', parse(id)) slug: string, @Query('day', parse(date)) day: string) {
    return this.service.calendar(slug, day, false)
  }

  @Get('companies/:companyId/calendar')
  @UseGuards(SessionGuard, CompanyGuard)
  calendar(@Param('companyId', parse(id)) companyId: string, @Query('day', parse(date)) day: string) {
    return this.service.calendar(companyId, day, true)
  }

  @Post('companies/:companyId/halls')
  @HttpCode(200)
  @UseGuards(SessionGuard, CompanyGuard)
  create(@Param('companyId', parse(id)) companyId: string, @Body(parse(hallInput)) input: HallInput) {
    return this.service.create(companyId, input)
  }

  @Put('companies/:companyId/halls/:hallId')
  @UseGuards(SessionGuard, CompanyGuard)
  update(
    @Param('companyId', parse(id)) companyId: string,
    @Param('hallId', parse(id)) hallId: string,
    @Body(parse(hallInput)) input: HallInput,
  ) {
    return this.service.update(companyId, hallId, input)
  }
}
