import { createHmac, timingSafeEqual } from 'node:crypto'
import { UnauthorizedException } from '@nestjs/common'

function signature(body: string | Buffer) {
  return createHmac('sha256', process.env.WEBHOOK_SECRET!).update(body).digest()
}

/** Подписывается исходный байтовый поток. Повторная сериализация JSON изменила бы подпись. */
export function verifySignature(body: Buffer | undefined, header: string | undefined) {
  if (
    !body ||
    !header ||
    !/^[0-9a-f]{64}$/.test(header) ||
    !timingSafeEqual(Buffer.from(header, 'hex'), signature(body))
  ) {
    throw new UnauthorizedException('Неверная подпись')
  }
}

export function sendWebhook(url: string, payload: unknown) {
  const body = JSON.stringify(payload)
  return fetch(url, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(4000),
    headers: { 'content-type': 'application/json', 'x-signature': signature(body).toString('hex') },
  })
}
