import { fileURLToPath } from 'node:url'
import staticFiles from '@fastify/static'
import { createApp } from './app.js'
import { Database } from './db/database.module.js'
import { seedDemo } from './db/demo.js'
import { demoEnabled } from './modules/auth/auth.service.js'
import { BookingRepository } from './modules/bookings/booking.repository.js'
import { OutboxWorker } from './modules/integrations/outbox.worker.js'

if (!process.env.WEBHOOK_SECRET) throw new Error('Укажите WEBHOOK_SECRET')
const app = await createApp()
const database = app.get(Database)
await database.migrate()
if (demoEnabled()) await seedDemo(database, app.get(BookingRepository))

await app.register(staticFiles, {
  root: fileURLToPath(new URL('../../web/dist/', import.meta.url)),
  wildcard: false,
})
app
  .getHttpAdapter()
  .getInstance()
  .get('/*', (request, reply) => {
    if (request.url.startsWith('/api/')) return reply.code(404).send({ message: 'Маршрут не найден' })
    return reply.sendFile('index.html')
  })
app.enableShutdownHooks()
await app.listen(3000, '0.0.0.0')
void app.get(OutboxWorker).run()
