import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import { ZodError } from 'zod'
import { ApiError } from './libs/errors.ts'
import { authRoutes } from './modules/auth.ts'
import { hallRoutes } from './modules/halls.ts'
import { bookingRoutes } from './modules/bookings.ts'
import { integrationRoutes } from './modules/integrations.ts'

export function createApp() {
  const app = Fastify({ logger: { level: 'warn' } })
  app.register(cookie)
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({ message: error.issues[0].message })
    if (error instanceof ApiError) return reply.code(error.statusCode).send({ message: error.message })
    if (error instanceof Error) {
      if ('code' in error && error.code === '23P01') return reply.code(409).send({ message: 'Это время уже занято' })
      if ('statusCode' in error && typeof error.statusCode === 'number' && error.statusCode < 500) {
        return reply.code(error.statusCode).send({ message: error.message })
      }
    }
    request.log.error(error)
    return reply.code(500).send({ message: 'Ошибка сервера' })
  })
  app.register(async api => {
    api.addHook('onRequest', async request => {
      if (request.headers['sec-fetch-site'] === 'cross-site' && request.method !== 'GET') {
        throw new ApiError(403, 'Запрос с другого сайта')
      }
    })
    authRoutes(api)
    hallRoutes(api)
    bookingRoutes(api)
    integrationRoutes(api)
  }, { prefix: '/api' })
  return app
}
