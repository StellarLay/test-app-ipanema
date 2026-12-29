import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { BookingController } from './booking.controller.js'
import { BookingService } from './booking.service.js'
import { BookingRepository } from './booking.repository.js'

@Module({
  imports: [AuthModule],
  controllers: [BookingController],
  providers: [BookingService, BookingRepository],
  exports: [BookingRepository],
})
export class BookingModule {}
