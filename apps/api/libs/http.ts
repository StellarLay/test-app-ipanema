import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import type { FastifyReply } from 'fastify'
import { ZodError, type ZodType } from 'zod'

export function requireRow<T>(row: T | undefined): T {
  if (!row) throw new NotFoundException('Запись не найдена')
  return row
}

export function parse<T>(schema: ZodType<T>) {
  return { transform: (value: unknown) => schema.parse(value) }
}

/** Drizzle оборачивает ошибку драйвера в cause. Нарушение EXCLUDE — конфликт записи, а не сбой API. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name)

  catch(error: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>()
    if (error instanceof ZodError) return reply.code(400).send({ message: error.issues[0].message })
    if (error instanceof HttpException) return reply.code(error.getStatus()).send({ message: error.message })
    const cause = error instanceof Error ? error.cause : undefined
    if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505') {
      return reply.code(409).send({ message: 'Запись с таким названием или кодом уже существует' })
    }
    if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23P01') {
      return reply.code(409).send({ message: 'Это время уже занято' })
    }
    this.logger.error(error)
    return reply.code(500).send({ message: 'Ошибка сервера' })
  }
}
