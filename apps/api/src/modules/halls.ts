import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { companyInput, hallInput, id, date, type Company, type HallInput } from '@ipanema/contracts'
import { pool, transaction } from '../db/index.ts'
import { requireRow } from '../libs/errors.ts'
import { admin, user } from './auth.ts'
import { listBookings } from './bookings.ts'

async function calendar(company: Company, day: string, isAdmin: boolean) {
  const halls = await pool.query<{ id: string; settings: HallInput }>(
    "SELECT id, settings FROM halls WHERE company_id = $1 ORDER BY settings->>'name'", [company.id],
  )
  const bookings = await listBookings(company.id, day)
  return {
    company,
    halls: halls.rows.map(row => ({ ...row.settings, id: row.id })),
    busy: bookings.map(({ id, hallId, date, start, end }) => ({ id, hallId, date, start, end })),
    bookings: isAdmin ? bookings : [],
  }
}

export function hallRoutes(app: FastifyInstance) {
  app.post('/companies', async request => {
    const actor = await user(request)
    const { name } = companyInput.parse(request.body)
    return transaction(async db => {
      const result = await db.query<Company>('INSERT INTO companies (name) VALUES ($1) RETURNING *', [name])
      const company = result.rows[0]
      await db.query('INSERT INTO memberships VALUES ($1, $2)', [actor.id, company.id])
      return company
    })
  })

  app.get('/public/:slug', async request => {
    const { slug } = z.object({ slug: id }).parse(request.params)
    const { day } = z.object({ day: date }).parse(request.query)
    const result = await pool.query<Company>('SELECT * FROM companies WHERE slug = $1', [slug])
    return calendar(requireRow(result.rows[0]), day, false)
  })

  app.get('/companies/:companyId/calendar', async request => {
    const { companyId } = z.object({ companyId: id }).parse(request.params)
    await admin(request, companyId)
    const { day } = z.object({ day: date }).parse(request.query)
    const result = await pool.query<Company>('SELECT * FROM companies WHERE id = $1', [companyId])
    return calendar(requireRow(result.rows[0]), day, true)
  })

  app.post('/companies/:companyId/halls', async request => {
    const { companyId } = z.object({ companyId: id }).parse(request.params)
    await admin(request, companyId)
    const settings = hallInput.parse(request.body)
    const result = await pool.query(
      'INSERT INTO halls (company_id, settings) VALUES ($1, $2) RETURNING id', [companyId, settings],
    )
    return { ...settings, id: result.rows[0].id }
  })

  app.put('/companies/:companyId/halls/:hallId', async request => {
    const { companyId, hallId } = z.object({ companyId: id, hallId: id }).parse(request.params)
    await admin(request, companyId)
    const settings = hallInput.parse(request.body)
    const result = await pool.query(
      'UPDATE halls SET settings = $1 WHERE company_id = $2 AND id = $3 RETURNING id',
      [settings, companyId, hallId],
    )
    return { ...settings, id: requireRow(result.rows[0]).id }
  })
}
