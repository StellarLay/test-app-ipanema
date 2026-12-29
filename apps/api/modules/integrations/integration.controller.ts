import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, Res, UseGuards } from '@nestjs/common'
import type { RawBodyRequest } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { bookingEvent, id, incoming, type Incoming } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { CompanyGuard, SessionGuard, UserId } from '../auth/auth.guard.js'
import { IntegrationService } from './integration.service.js'
import { verifySignature } from './webhook.js'
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { CompanyParam, Endpoint, SignatureHeader } from '../../docs/endpoint.js'

const crmEvent = bookingEvent.extend({ eventId: id })

@ApiTags('Интеграции')
@Controller('webhooks')
export class WebhookController {
  constructor(private readonly service: IntegrationService) {}

  @Post('bookings')
  @SignatureHeader()
  @Endpoint('Принять статус от внешней системы', 'WebhookResult', {
    body: 'IncomingEvent',
    signed: true,
    errors: [400, 401, 404],
    description:
      'Подпишите исходные байты JSON общим секретом. Статусы confirmed и cancelled применяются к текущей версии. Повторный eventId возвращает duplicate, устаревшая версия — ignored.',
  })
  @HttpCode(200)
  receive(@Req() request: RawBodyRequest<FastifyRequest>, @Headers('X-Signature') signature: string) {
    verifySignature(request.rawBody, signature)
    return this.service.receive(incoming.parse(request.body))
  }
}

@ApiTags('Интеграции')
@Controller()
export class DemoCrmController {
  constructor(private readonly service: IntegrationService) {}

  @Post('crm/events')
  @SignatureHeader()
  @Endpoint('Принять событие в демо-CRM', 'Success', {
    body: 'OutgoingEvent',
    signed: true,
    errors: [400, 401, 500],
    description:
      'Локальный получатель исходящих событий. Каждое событие содержит снимок брони и уникальный eventId. CRM применяет только более свежие версии.',
  })
  @HttpCode(200)
  receive(@Req() request: RawBodyRequest<FastifyRequest>, @Headers('X-Signature') signature: string) {
    verifySignature(request.rawBody, signature)
    return this.service.receiveInCrm(crmEvent.parse(request.body))
  }

  @Get('companies/:companyId/events')
  @ApiCookieAuth('session')
  @CompanyParam()
  @Endpoint('Проверить доставку событий', 'Delivery', {
    array: true,
    errors: [400, 401, 403],
    description:
      'Последние 50 событий компании. ID записи используется как eventId при доставке. При сбое выполняется до пяти попыток с увеличением задержки.',
  })
  @UseGuards(SessionGuard, CompanyGuard)
  events(@Param('companyId', parse(id)) companyId: string) {
    return this.service.events(companyId)
  }

  @Post('crm/status')
  @ApiCookieAuth('session')
  @Endpoint('Отправить статус из демо-CRM', 'WebhookResult', {
    body: 'IncomingEvent',
    errors: [400, 401, 403, 404],
    description:
      'Администратор может проверить входящий webhook через демо-CRM. Укажите ID и версию доставленной брони, новый eventId и статус. CRM подпишет запрос автоматически.',
  })
  @UseGuards(SessionGuard)
  async send(@UserId() userId: string, @Body(parse(incoming)) event: Incoming, @Res() reply: FastifyReply) {
    const response = await this.service.sendFromCrm(userId, event)
    return reply.code(response.status).send(await response.json())
  }
}
