import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import cookie from '@fastify/cookie'
import { AppModule } from './app.module.js'
import { ApiExceptionFilter } from './libs/http.js'
import { registerReference } from './docs/reference.js'

/** Тесты и HTTP-сервер используют одни контроллеры, guards, валидацию и обработку ошибок. */
export async function createApp() {
  const adapter = new FastifyAdapter()
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    rawBody: true,
    logger: ['error', 'warn'],
  })
  await app.register(cookie)
  app.setGlobalPrefix('api')
  app.useGlobalFilters(new ApiExceptionFilter())
  await registerReference(app)
  adapter.getInstance().addHook('onRequest', async (request, reply) => {
    if (request.headers['sec-fetch-site'] === 'cross-site' && request.method !== 'GET') {
      return reply.code(403).send({ message: 'Запрос с другого сайта' })
    }
  })
  return app
}
