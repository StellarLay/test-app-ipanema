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

@Controller('companies/:companyId')
export class RentalController {
  constructor(
    private readonly database: Database,
    private readonly analytics: AnalyticsService,
  ) {}

  @Get('promos/:code')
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
  @UseGuards(SessionGuard, CompanyGuard)
  list(@Param('companyId', parse(id)) companyId: string) {
    return this.database.db.select().from(promos).where(eq(promos.companyId, companyId)).orderBy(promos.code)
  }

  @Post('promos')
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
  @UseGuards(SessionGuard, CompanyGuard)
  report(
    @Param('companyId', parse(id)) companyId: string,
    @Query('from', parse(date)) from: string,
    @Query('to', parse(date)) to: string,
  ) {
    return this.analytics.report(companyId, from, to)
  }
}
