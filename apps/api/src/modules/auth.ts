import type { FastifyInstance, FastifyRequest } from 'fastify'
import { login, id, type Company } from '@ipanema/contracts'
import { pool, transaction } from '../db/index.ts'
import { ApiError } from '../libs/errors.ts'

type User = { id: string; phone: string }

export async function user(request: FastifyRequest) {
  const token = id.safeParse(request.cookies.session)
  if (!token.success) throw new ApiError(401, 'Войдите по номеру телефона')
  const result = await pool.query<User>(
    `SELECT u.id, u.phone FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now()`, [token.data],
  )
  if (!result.rows[0]) throw new ApiError(401, 'Сессия истекла')
  return result.rows[0]
}

export async function admin(request: FastifyRequest, companyId: string) {
  const actor = await user(request)
  const result = await pool.query(
    'SELECT 1 FROM memberships WHERE user_id = $1 AND company_id = $2', [actor.id, companyId],
  )
  if (!result.rowCount) throw new ApiError(403, 'Нет доступа к компании')
  return actor
}

export function authRoutes(app: FastifyInstance) {
  app.get('/demo', async () => ({
    enabled: process.env.DEMO_MODE === 'true' && process.env.DEMO_SEED === 'true' && !process.env.WEBHOOK_URL,
  }))
  app.post('/auth', async (request, reply) => {
    if (process.env.DEMO_MODE !== 'true') throw new ApiError(403, 'Тестовый вход выключен')
    const { phone } = login.parse(request.body)
    const token = await transaction(async db => {
      const account = await db.query(
        'INSERT INTO users (phone) VALUES ($1) ON CONFLICT (phone) DO UPDATE SET phone = $1 RETURNING id',
        [phone],
      )
      const session = await db.query('INSERT INTO sessions (user_id) VALUES ($1) RETURNING token',
        [account.rows[0].id])
      return session.rows[0].token
    })
    reply.setCookie('session', token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800 })
    return { phone }
  })

  app.get('/session', async request => {
    const actor = await user(request).catch(error => {
      if (error instanceof ApiError && error.statusCode === 401) return null
      throw error
    })
    if (!actor) return null
    const companies = await pool.query<Company>(
      `SELECT c.* FROM companies c JOIN memberships m ON m.company_id = c.id
       WHERE m.user_id = $1 ORDER BY c.name`, [actor.id],
    )
    return { phone: actor.phone, companies: companies.rows }
  })

  app.delete('/session', async (request, reply) => {
    const token = id.safeParse(request.cookies.session)
    if (token.success) await pool.query('DELETE FROM sessions WHERE token = $1', [token.data])
    reply.clearCookie('session', { path: '/' })
    return { ok: true }
  })
}
