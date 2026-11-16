/**
 * The `catalogue_*` tools: the studio's catalogue of analysed apps, one copy for everyone, hosted on Railway
 * (apps/catalogue). A session publishes what @app-analysis wrote in `.jarvis/apps/<app>/`, and searches the
 * onboardings and paywalls of every app the studio has analysed. The person's GitHub token (`gh`) proves they belong
 * to the studio; it is never shown.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

const URL_ = process.env.JARVIS_CATALOGUE_URL || 'https://catalogue-production-1a414784.up.railway.app'

export const CATALOGUE_TOOLS = [
  {
    name: 'catalogue_publish',
    description:
      "Publish an app's analysis to the studio's catalogue: the folder @app-analysis wrote (store.json, market.md, screens.json, onboarding.json, paywall.json, screens/). Each call adds a new analysis; the app's older ones stay.",
    inputSchema: {
      type: 'object',
      properties: { folder: { type: 'string', description: "the analysis folder, absolute or from the project's root (.jarvis/apps/<app>)" } },
      required: ['folder'],
      additionalProperties: false,
    },
  },
  {
    name: 'catalogue_search',
    description:
      "Search the onboardings and paywalls of every app the studio has analysed. Tags are a grid's `field:value` (trial:none, close:delayed, social_proof:testimonial, account:after-value); all given must match. Without any filter: every app, with its latest analysis.",
    inputSchema: {
      type: 'object',
      properties: {
        tags: { type: 'array', items: { type: 'string' } },
        kind: { type: 'string', enum: ['onboarding', 'paywall'] },
        category: { type: 'string', description: 'the App Store category, e.g. Education' },
        q: { type: 'string', description: "words in an app's name, its grids' summaries or its market" },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'catalogue_analysis',
    description: "One analysis whole, by its id (`analysis_id` in catalogue_search's rows, passed as `id`): the app, its market, every grid field with its screens, and a link per screenshot (valid an hour).",
    inputSchema: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'], additionalProperties: false },
  },
]

export const CATALOGUE_TOOL_NAMES = CATALOGUE_TOOLS.map((t) => t.name)

const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) })

function token() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

async function call(path, init = {}) {
  const t = token()
  if (!t) throw new Error('GitHub is not connected on this Mac: the user runs `gh auth login`, then call again.')
  const res = await fetch(`${URL_}${path}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${t}`, 'content-type': 'application/json' } })
  const body = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error('The catalogue refused: the GitHub account must be a member of the studio organisation.')
  if (!res.ok) throw new Error(body.error ?? `the catalogue answered ${res.status}`)
  return body
}

const readJson = (dir, name) => (existsSync(join(dir, name)) ? JSON.parse(readFileSync(join(dir, name), 'utf8')) : undefined)

/** @param {{ root: () => string }} ctx the project's root, to resolve a relative folder */
export function catalogueTools({ root }) {
  const handlers = {
    async catalogue_publish(a) {
      const dir = isAbsolute(a.folder) ? a.folder : join(root(), a.folder)
      const store = readJson(dir, 'store.json')
      if (!store) return text(`No store.json in ${dir}: it is the app's analysis folder that is published.`, true)
      const market = existsSync(join(dir, 'market.md')) ? readFileSync(join(dir, 'market.md'), 'utf8') : undefined
      const body = { store, market, screens: readJson(dir, 'screens.json'), onboarding: readJson(dir, 'onboarding.json'), paywall: readJson(dir, 'paywall.json') }
      const published = await call('/analyses', { method: 'POST', body: JSON.stringify(body) })
      const missing = []
      for (const u of published.uploads) {
        const file = join(dir, 'screens', u.file)
        if (!existsSync(file)) {
          missing.push(u.file)
          continue
        }
        const put = await fetch(u.url, { method: 'PUT', headers: { 'content-type': u.type }, body: readFileSync(file) })
        if (!put.ok) missing.push(u.file)
      }
      const sent = published.uploads.length - missing.length
      return text(
        `Published ${published.app} as analysis ${published.id}: ${published.grids} grid(s), ${sent} screenshot(s).` +
          (missing.length ? ` Not sent: ${missing.join(', ')}.` : ''),
        missing.length > 0,
      )
    },

    async catalogue_search(a) {
      const q = new URLSearchParams()
      if (a.tags?.length) q.set('tags', a.tags.join(','))
      for (const k of ['kind', 'category', 'q']) if (a[k]) q.set(k, a[k])
      const rows = await call(q.size ? `/search?${q}` : '/apps')
      if (!rows.length) return text('Nothing in the catalogue matches.')
      return text(JSON.stringify(rows, null, 1))
    },

    async catalogue_analysis(a) {
      return text(JSON.stringify(await call(`/analyses/${Number(a.id)}`), null, 1))
    },
  }

  return async (name, a) => {
    try {
      return await handlers[name](a)
    } catch (e) {
      return text(`The catalogue didn't do it: ${e.message}`, true)
    }
  }
}
