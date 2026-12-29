import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { BookingModule } from '../bookings/booking.module.js'
import { DemoCrmController, WebhookController } from './integration.controller.js'
import { IntegrationService } from './integration.service.js'
import { OutboxWorker } from './outbox.worker.js'

@Module({
  imports: [AuthModule, BookingModule],
  controllers:
    process.env.DEMO_MODE === 'true' ? [WebhookController, DemoCrmController] : [WebhookController],
  providers: [IntegrationService, OutboxWorker],
})
export class IntegrationModule {}
