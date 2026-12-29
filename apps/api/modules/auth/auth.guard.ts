import { CanActivate, ExecutionContext, Injectable, createParamDecorator } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import { id } from '@ipanema/contracts'
import { AuthService } from './auth.service.js'

type AuthenticatedRequest = FastifyRequest<{ Params: { companyId: string } }> & { userId: string }

export const UserId = createParamDecorator(
  (_, context: ExecutionContext) => context.switchToHttp().getRequest<AuthenticatedRequest>().userId,
)

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    request.userId = (await this.auth.requireUser(request.cookies.session)).id
    return true
  }
}

@Injectable()
export class CompanyGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    await this.auth.requireAdmin(request.userId, id.parse(request.params.companyId))
    return true
  }
}
