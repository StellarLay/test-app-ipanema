import staticFiles from '@fastify/static'
import { readFile } from 'node:fs/promises'
import { createApp } from './app.ts'
import { migrate, pool } from './db/index.ts'
import { deliver } from './modules/integrations.ts'

if (!process.env.WEBHOOK_SECRET) throw new Error('Укажите WEBHOOK_SECRET')
await migrate()
if (process.env.DEMO_MODE === 'true' && process.env.DEMO_SEED === 'true') {
  await pool.query(await readFile(new URL('../db/demo.sql', import.meta.url), 'utf8'))
}
const app = createApp()
app.register(staticFiles, { root: new URL('../../web/dist/', import.meta.url).pathname })
app.setNotFoundHandler((request, reply) => {
  if (request.method === 'GET' && !request.url.startsWith('/api/')) return reply.sendFile('index.html')
  return reply.code(404).send({ message: 'Маршрут не найден' })
})
let timer: NodeJS.Timeout
app.addHook('onClose', async () => {
  clearInterval(timer)
  await pool.end()
})
await app.listen({ host: '0.0.0.0', port: 3000 })
timer = setInterval(() => deliver().catch(error => app.log.error(error)), 1000)
process.on('SIGTERM', () => app.close())
