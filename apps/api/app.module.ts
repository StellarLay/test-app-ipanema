import { Module } from '@nestjs/common'
import { DatabaseModule } from './db/database.module.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { BookingModule } from './modules/bookings/booking.module.js'
import { HallModule } from './modules/halls/hall.module.js'
import { IntegrationModule } from './modules/integrations/integration.module.js'
import { RentalModule } from './modules/rental/rental.module.js'

@Module({
  imports: [DatabaseModule, AuthModule, HallModule, BookingModule, IntegrationModule, RentalModule],
})
export class AppModule {}
