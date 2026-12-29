import { Body, Controller, Delete, Get, HttpCode, Post, Req, Res } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { login } from '@ipanema/contracts'
import { parse } from '../../libs/http.js'
import { AuthService, demoEnabled } from './auth.service.js'

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('demo')
  demo() {
    return { enabled: demoEnabled() }
  }

  @Post('auth')
  @HttpCode(200)
  async login(@Body(parse(login)) input: { phone: string }, @Res({ passthrough: true }) reply: FastifyReply) {
    const token = await this.auth.login(input.phone)
    reply.setCookie('session', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
    return { phone: input.phone }
  }

  @Get('session')
  session(@Req() request: FastifyRequest) {
    return this.auth.session(request.cookies.session)
  }

  @Delete('session')
  async logout(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.auth.logout(request.cookies.session)
    reply.clearCookie('session', { path: '/' })
    return { ok: true }
  }
}
