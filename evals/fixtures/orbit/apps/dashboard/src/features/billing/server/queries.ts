import { db } from '@orbit/db'

export async function list() { return db.query('select 1') }
