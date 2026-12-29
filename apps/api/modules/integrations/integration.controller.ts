import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common'
import type { RawBodyRequest } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { bookingEvent, id, incoming, type Incoming } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { IntegrationService } from './integration.service.js'
import { verifySignature } from './webhook.js'

const crmEvent = bookingEvent.extend({ eventId: id })

@Controller('webhooks')
export class WebhookController {
  constructor(private readonly service: IntegrationService) {}

  @Post('bookings')
  @HttpCode(200)
  receive(@Req() request: RawBodyRequest<FastifyRequest>, @Headers('x-signature') signature: string) {
    verifySignature(request.rawBody, signature)
    return this.service.receive(incoming.parse(request.body))
  }
}

@Controller()
export class DemoCrmController {
  constructor(private readonly service: IntegrationService) {}

  @Post('crm/events')
  @HttpCode(200)
  receive(@Req() request: RawBodyRequest<FastifyRequest>, @Headers('x-signature') signature: string) {
    verifySignature(request.rawBody, signature)
    return this.service.receiveInCrm(crmEvent.parse(request.body))
  }

  @Get('companies/:companyId/events')
  @UseGuards(SessionGuard, CompanyGuard)
  events(@Param('companyId', parse(id)) companyId: string) {
    return this.service.events(companyId)
  }

  @Post('crm/status')
  @UseGuards(SessionGuard)
  async send(@UserId() userId: string, @Body(parse(incoming)) event: Incoming, @Res() reply: FastifyReply) {
    const response = await this.service.sendFromCrm(userId, event)
    return reply.code(response.status).send(await response.json())
  }
}
