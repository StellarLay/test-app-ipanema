import { Global, Injectable, Module, type OnModuleDestroy } from '@nestjs/common'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { readFile, readdir } from 'node:fs/promises'

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL })
  readonly db = drizzle(this.pool)

  /**
   * SQL-миграции — источник истины для схемы и ограничений PostgreSQL.
   * Блокировка сериализует запуск нескольких экземпляров на одной базе.
   */
  async migrate() {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query('SELECT pg_advisory_xact_lock(1)')
      await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)')
      const directory = new URL('../../db/', import.meta.url)
      const files = await readdir(directory)
      for (const name of files.filter((file) => /^\d+_.*\.sql$/.test(file)).sort()) {
        const result = await client.query('INSERT INTO migrations VALUES ($1) ON CONFLICT DO NOTHING', [name])
        if (result.rowCount) await client.query(await readFile(new URL(name, directory), 'utf8'))
      }
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async onModuleDestroy() {
    await this.pool.end()
  }
}

export type Transaction = Parameters<Parameters<Database['db']['transaction']>[0]>[0]

@Global()
@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
