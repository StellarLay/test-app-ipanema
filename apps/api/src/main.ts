import staticFiles from '@fastify/static'
import { seedDemo } from './db/demo.ts'
import { createApp } from './app.ts'
import { migrate, pool } from './db/index.ts'
import { deliver } from './modules/integrations.ts'

if (!process.env.WEBHOOK_SECRET) throw new Error('Укажите WEBHOOK_SECRET')
await migrate()
if (process.env.DEMO_MODE === 'true' && process.env.DEMO_SEED === 'true' && !process.env.WEBHOOK_URL) {
  await seedDemo()
}
const app = createApp()
app.register(staticFiles, { root: new URL('../../web/dist/', import.meta.url).pathname })
app.setNotFoundHandler((request, reply) => {
  if (request.method === 'GET' && !request.url.startsWith('/api/')) return reply.sendFile('index.html')
  return reply.code(404).send({ message: 'Маршрут не найден' })
})
let timer: NodeJS.Timeout
let closing = false
async function processQueue() {
  try {
    for (let count = 0; count < 20 && !closing; count++) {
      if (!await deliver()) break
    }
  } catch (error) {
    app.log.error(error)
  } finally {
    if (!closing) timer = setTimeout(processQueue, 1000)
  }
}
app.addHook('onClose', async () => {
  closing = true
  clearInterval(timer)
  await pool.end()
})
await app.listen({ host: '0.0.0.0', port: 3000 })
void processQueue()
process.on('SIGTERM', () => app.close())
