import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { RentalController } from './rental.controller.js'
import { AnalyticsService } from './analytics.service.js'

@Module({
  imports: [AuthModule],
  controllers: [RentalController],
  providers: [AnalyticsService],
})
export class RentalModule {}
