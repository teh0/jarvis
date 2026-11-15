/**
 * The studio's catalogue: apps analysed on a phone by @app-analysis, their onboardings and paywalls described by
 * the analysis skills, and their screenshots. One copy for the whole studio, read and written by every Jarvis.
 *
 *   POST /analyses        an analysis folder's files → its id, and a signed upload link per screenshot
 *   GET  /analyses/:id    an analysis whole: the app, the market, the grids, the screens with signed links
 *   GET  /apps            every app, with its latest analysis
 *   GET  /search          grids filtered by tags, kind, category and words
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import pg from 'pg'
import { loginOf } from './auth.mjs'
import { downloadUrl, uploadUrl } from './bucket.mjs'
import { tagsOf } from './tags.mjs'

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })
await db.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))

const MAX_BODY = 5 * 1024 * 1024

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

const bodyOf = (req) =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BODY) reject(new Error('body too large'))
      else chunks.push(c)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        reject(new Error('body is not JSON'))
      }
    })
  })

const typeOf = (file) => (/\.jpe?g$/i.test(file) ? 'image/jpeg' : 'image/png')

async function publish(body, login) {
  const store = body.store?.results?.[0] ?? body.store
  if (!store?.trackId || !store?.trackName) throw new Error('store: the App Store lookup of the app is required')
  const screens = body.screens?.screens ?? body.screens ?? []
  const meta = body.screens ?? {}
  const client = await db.connect()
  try {
    await client.query('begin')
    const app = await client.query(
      `insert into apps (store_id, bundle_id, name, seller, category, url, icon_url, rating, ratings, lookup)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (store, store_id) do update set bundle_id = excluded.bundle_id, name = excluded.name,
         seller = excluded.seller, category = excluded.category, url = excluded.url, icon_url = excluded.icon_url,
         rating = excluded.rating, ratings = excluded.ratings, lookup = excluded.lookup, updated_at = now()
       returning id`,
      [String(store.trackId), store.bundleId, store.trackName, store.sellerName, store.primaryGenreName, store.trackViewUrl,
        store.artworkUrl512 ?? store.artworkUrl100, store.averageUserRating, store.userRatingCount, store],
    )
    const appId = app.rows[0].id
    const grid = body.onboarding ?? body.paywall ?? {}
    const analysis = await client.query(
      `insert into analyses (app_id, version, country, device, captured_at, market, by_login)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [appId, meta.version ?? grid.version ?? store.version, meta.country ?? grid.country, meta.device ?? grid.device,
        grid.captured_at ?? screens[0]?.captured_at ?? null, body.market ?? null, login],
    )
    const id = analysis.rows[0].id
    const grids = [
      ...(body.onboarding?.fields ? [{ kind: 'onboarding', ...body.onboarding }] : []),
      ...(body.paywall?.paywalls ?? []).map((p) => ({ kind: 'paywall', ...p })),
    ]
    for (const [i, g] of grids.entries())
      await client.query(
        'insert into grids (analysis_id, kind, position, fields, summary, tags) values ($1,$2,$3,$4,$5,$6)',
        [id, g.kind, i, g.fields, g.summary ?? null, tagsOf(g.fields)],
      )
    const uploads = []
    for (const s of screens) {
      const key = `apps/${store.trackId}/${id}/${s.file}`
      await client.query('insert into screens (analysis_id, flow, position, file, object_key) values ($1,$2,$3,$4,$5)',
        [id, s.flow, s.order ?? s.position ?? 0, s.file, key])
      uploads.push({ file: s.file, type: typeOf(s.file), url: await uploadUrl(key, typeOf(s.file)) })
    }
    await client.query('commit')
    return { id, app: store.trackName, grids: grids.length, uploads }
  } catch (e) {
    await client.query('rollback')
    throw e
  } finally {
    client.release()
  }
}

async function analysis(id) {
  const a = await db.query(
    `select a.*, p.name, p.seller, p.category, p.url, p.icon_url, p.rating, p.ratings, p.bundle_id
     from analyses a join apps p on p.id = a.app_id where a.id = $1`, [id])
  if (!a.rows[0]) return null
  const grids = await db.query('select kind, position, fields, summary, tags from grids where analysis_id = $1 order by position', [id])
  const screens = await db.query('select flow, position, file, object_key from screens where analysis_id = $1 order by flow, position', [id])
  return {
    ...a.rows[0],
    grids: grids.rows,
    screens: await Promise.all(screens.rows.map(async ({ object_key, ...s }) => ({ ...s, url: await downloadUrl(object_key) }))),
  }
}

const LATEST = `select distinct on (a.app_id) a.id, a.app_id, a.version, a.country, a.captured_at, a.by_login
                from analyses a order by a.app_id, a.captured_at desc nulls last, a.id desc`

async function apps() {
  const r = await db.query(
    `select p.id, p.name, p.seller, p.category, p.icon_url, p.rating, p.ratings, l.id as analysis_id, l.version, l.captured_at, l.by_login
     from apps p join (${LATEST}) l on l.app_id = p.id order by p.name`)
  return r.rows
}

async function search(q) {
  const tags = (q.get('tags') ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
  const where = ['true']
  const args = []
  const arg = (v) => `$${args.push(v)}`
  if (tags.length) where.push(`g.tags @> ${arg(tags)}::text[]`)
  if (q.get('kind')) where.push(`g.kind = ${arg(q.get('kind'))}`)
  if (q.get('category')) where.push(`p.category ilike ${arg(q.get('category'))}`)
  if (q.get('q')) where.push(`(p.name || ' ' || coalesce(g.summary::text, '') || ' ' || coalesce(a.market, '')) ilike ${arg(`%${q.get('q')}%`)}`)
  const r = await db.query(
    `select p.name, p.category, a.id as analysis_id, a.version, a.country, a.captured_at, g.kind, g.summary, g.tags
     from grids g join (${LATEST}) l on l.id = g.analysis_id join analyses a on a.id = g.analysis_id join apps p on p.id = a.app_id
     where ${where.join(' and ')} order by a.captured_at desc nulls last limit 30`, args)
  return r.rows
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://catalogue')
  try {
    if (url.pathname === '/health') return send(res, 200, { ok: true })
    const login = await loginOf(req)
    if (!login) return send(res, 401, { error: 'A GitHub token of a member of the studio is required.' })
    if (req.method === 'POST' && url.pathname === '/analyses') return send(res, 201, await publish(await bodyOf(req), login))
    if (req.method === 'GET' && url.pathname === '/apps') return send(res, 200, await apps())
    if (req.method === 'GET' && url.pathname === '/search') return send(res, 200, await search(url.searchParams))
    const one = /^\/analyses\/(\d+)$/.exec(url.pathname)
    if (req.method === 'GET' && one) {
      const a = await analysis(Number(one[1]))
      return a ? send(res, 200, a) : send(res, 404, { error: 'No such analysis.' })
    }
    send(res, 404, { error: 'Not found.' })
  } catch (e) {
    send(res, /required|JSON|too large/.test(e.message) ? 400 : 500, { error: e.message })
  }
}).listen(Number(process.env.PORT) || 8080)
