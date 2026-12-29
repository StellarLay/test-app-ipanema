import { readFile, readdir } from 'node:fs/promises'
import pg from 'pg'

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
export type Db = pg.PoolClient

export async function transaction<T>(work: (db: Db) => Promise<T>) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    const result = await work(db)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    db.release()
  }
}

export async function migrate() {
  await transaction(async db => {
    await db.query('SELECT pg_advisory_xact_lock(1)')
    await db.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)')
    const directory = new URL('../../db/', import.meta.url)
    const files = await readdir(directory)
    for (const name of files.filter(file => /^\d+_.*\.sql$/.test(file)).sort()) {
      const result = await db.query('INSERT INTO migrations VALUES ($1) ON CONFLICT DO NOTHING', [name])
      if (result.rowCount) await db.query(await readFile(new URL(name, directory), 'utf8'))
    }
  })
}
