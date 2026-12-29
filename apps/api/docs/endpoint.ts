import { applyDecorators } from '@nestjs/common'
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger'
import type { SchemaName } from './schemas.js'

const companyId = '00000000-0000-4000-8000-000000000001'
const hallId = '20000000-0000-4000-8000-100000000001'
const tomorrow = new Date(Date.now() + 27 * 3600000).toISOString().slice(0, 10)
const slot = { hallId, date: tomorrow, start: 1050, end: 1170 }

const examples = {
  Login: { phone: '+79000000001', code: '0000' },
  CompanyInput: { name: 'Студия у метро' },
  HallInput: {
    name: 'Зал для йоги',
    price: 1000,
    hours: [{ day: 1, start: 540, end: 1320 }],
    rates: [{ days: [1], start: 1080, end: 1320, minDuration: 60, price: 1600 }],
  },
  LocationInput: { name: 'Север', address: 'Лесной проспект, 10' },
  PromoInput: { code: 'START15', percent: 15, active: true },
  BookingInput: { slot, total: 261000, promoCode: 'DANCE10' },
  ConfirmInput: { version: 1 },
  MoveInput: { slot: { ...slot, start: 960, end: 1020 }, total: 90000, version: 1 },
  PaymentInput: { payment: 'paid', version: 1 },
  IncomingEvent: {
    eventId: crypto.randomUUID(),
    companyId,
    bookingId: crypto.randomUUID(),
    version: 1,
    status: 'confirmed',
  },
}

const ref = (name: SchemaName) => ({ $ref: getSchemaPath(name) })

type Options = {
  signed?: boolean
  description?: string
  body?: keyof typeof examples | 'OutgoingEvent'
  array?: boolean
  status?: 200 | 201
  errors?: number[]
}

const errors: Record<number, string> = {
  400: 'Некорректные данные запроса',
  401: 'Нет действующей сессии',
  403: 'Недостаточно прав',
  404: 'Запись не найдена',
  409: 'Конфликт данных',
  500: 'Ошибка сервера',
}

/** Описывает HTTP-контракт рядом с обработчиком. Nest самостоятельно находит путь и метод. */
export function Endpoint(summary: string, response: SchemaName, options: Options = {}) {
  const { body, description, array, status = 200 } = options
  const decorators = [
    ApiOperation({ summary, description }),
    ApiResponse({
      status,
      description: 'Успешный запрос',
      schema: array ? { type: 'array', items: ref(response) } : ref(response),
    }),
  ]
  if (body) {
    const example = body === 'OutgoingEvent' ? undefined : examples[body]
    decorators.push(
      ApiBody({
        schema: ref(body),
        examples: example ? { demo: { summary: 'Пример запроса', value: example } } : undefined,
      }),
    )
  }
  for (const code of options.errors ?? []) {
    const message = code === 401 && options.signed ? 'Неверная подпись webhook' : errors[code]
    decorators.push(ApiResponse({ status: code, description: message, schema: ref('Error') }))
  }
  return applyDecorators(...decorators)
}

export const CompanyParam = () =>
  ApiParam({ name: 'companyId', schema: { type: 'string', format: 'uuid', example: companyId } })
export const DayQuery = (name = 'day') =>
  ApiQuery({ name, schema: { type: 'string', format: 'date', example: tomorrow } })
export const SignatureHeader = () =>
  ApiHeader({
    name: 'X-Signature',
    required: true,
    description: 'HMAC-SHA256 от исходного тела запроса, 64 шестнадцатеричных символа.',
    schema: { type: 'string', pattern: '^[a-f0-9]{64}$' },
  })
