import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { BookingModule } from '../bookings/booking.module.js'
import { HallController } from './hall.controller.js'
import { HallService } from './hall.service.js'

@Module({
  imports: [AuthModule, BookingModule],
  controllers: [HallController],
  providers: [HallService],
})
export class HallModule {}
