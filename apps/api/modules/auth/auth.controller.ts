import { Body, Controller, Delete, Get, HttpCode, Post, Req, Res } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { login } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { AuthService, demoEnabled } from './auth.service.js'
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { Endpoint } from '../../docs/endpoint.js'

@ApiTags('Сессия')
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('demo')
  @Endpoint('Проверить доступность демоданных', 'Demo')
  demo() {
    return { enabled: demoEnabled() }
  }

  @Post('auth')
  @Endpoint('Войти по телефону', 'User', {
    body: 'Login',
    errors: [400, 403],
    description:
      'В деморежиме код 0000 создаёт сессию на 7 дней. При первом входе создаётся пользователь. Браузер отправляет cookie session автоматически.',
  })
  @HttpCode(200)
  async login(@Body(parse(login)) input: { phone: string }, @Res({ passthrough: true }) reply: FastifyReply) {
    const token = await this.auth.login(input.phone)
    reply.setCookie('session', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
    return { phone: input.phone }
  }

  @Get('session')
  @Endpoint('Получить текущую сессию', 'Session', {
    description:
      'Возвращает номер телефона и компании, которыми управляет пользователь. Без активной сессии возвращает null.',
  })
  session(@Req() request: FastifyRequest) {
    return this.auth.session(request.cookies.session)
  }

  @Delete('session')
  @ApiCookieAuth('session')
  @Endpoint('Завершить сессию', 'Success')
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.auth.logout(request.cookies.session)
    reply.clearCookie('session', { path: '/' })
    return { ok: true }
  }
}
