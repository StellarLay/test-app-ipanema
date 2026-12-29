import { Module } from '@nestjs/common'
import { AuthController } from './auth.controller.js'
import { AuthService } from './auth.service.js'
import { CompanyGuard, SessionGuard } from './auth.guard.js'

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, CompanyGuard],
  exports: [AuthService, SessionGuard, CompanyGuard],
})
export class AuthModule {}
