import { db } from '@orbit/db'

export default async function Studios() { await db.query('select * from studio'); return null }
