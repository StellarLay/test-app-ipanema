import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { and, eq, gt, sql } from 'drizzle-orm'
import { id, type Session } from '@ipanema/contracts'
import { Database, type Transaction } from '../../db/database.module.js'
import { companies, memberships, sessions, users } from '../../db/schema.js'

export const demoEnabled = () =>
  process.env.DEMO_MODE === 'true' && process.env.DEMO_SEED === 'true' && !process.env.WEBHOOK_URL

/** Один номер принадлежит одному пользователю, в том числе при записи администратором. */
export async function accountByPhone(tx: Transaction, phone: string) {
  const [user] = await tx
    .insert(users)
    .values({ phone })
    .onConflictDoUpdate({ target: users.phone, set: { phone } })
    .returning()
  return user
}

@Injectable()
export class AuthService {
  constructor(private readonly database: Database) {}

  async login(phone: string) {
    if (process.env.DEMO_MODE !== 'true') throw new ForbiddenException('Тестовый вход выключен')
    return this.database.db.transaction(async (tx) => {
      const account = await accountByPhone(tx, phone)
      const [session] = await tx
        .insert(sessions)
        .values({
          userId: account.id,
          expiresAt: sql`now() + interval '7 days'`,
        })
        .returning()
      return session.token
    })
  }

  async logout(token?: string) {
    if (token && id.safeParse(token).success)
      await this.database.db.delete(sessions).where(eq(sessions.token, token))
  }

  async findUser(token?: string) {
    if (!token || !id.safeParse(token).success) return null
    const [user] = await this.database.db
      .select({ id: users.id, phone: users.phone })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.token, token), gt(sessions.expiresAt, sql`now()`)))
    return user ?? null
  }

  async requireUser(token?: string) {
    const actor = await this.findUser(token)
    if (!actor) throw new UnauthorizedException('Войдите по номеру телефона')
    return actor
  }

  async session(token?: string): Promise<Session | null> {
    const actor = await this.findUser(token)
    if (!actor) return null
    const list = await this.database.db
      .select({ id: companies.id, name: companies.name, slug: companies.slug })
      .from(companies)
      .innerJoin(memberships, eq(memberships.companyId, companies.id))
      .where(eq(memberships.userId, actor.id))
      .orderBy(companies.name)
    return { phone: actor.phone, companies: list }
  }

  /** Права проверяются по членству в конкретной компании, включая запросы из демо-CRM. */
  async requireAdmin(userId: string, companyId: string) {
    const [membership] = await this.database.db
      .select()
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.companyId, companyId)))
    if (!membership) throw new ForbiddenException('Нет доступа к компании')
  }
}
