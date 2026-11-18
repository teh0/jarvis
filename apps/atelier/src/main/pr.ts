import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { type PrState, type PrCi, type PrCheck, checksOf, ciOf } from '../shared/pr.js'
import { PR_CARD_FIELDS, commitStatOf, prCardOf, type PrCard } from '../shared/prCard.js'

/** A command's outcome: never an exception, a failure is data. */
type CommandResult = { ok: boolean; out: string; err: string }

function runCommand(cmd: string, args: string[], cwd: string, ms = 60_000): Promise<CommandResult> {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout: ms, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }, (e, out, err) =>
      resolve({ ok: !e, out: out ?? '', err: `${err ?? ''}${e && !err ? e.message : ''}` }),
    )
  })
}

/** A PR's state and its CI on GitHub, reread through `gh`; null if we can't tell. */
export async function readPr(cwd: string, url: string): Promise<{ state: PrState; ci: PrCi; checks: PrCheck[] } | null> {
  const r = await runCommand(
    'gh',
    ['pr', 'view', url, '--json', 'state,statusCheckRollup'],
    existsSync(cwd) ? cwd : tmpdir(),
    15_000,
  )
  if (!r.ok) return null
  try {
    const j = JSON.parse(r.out) as { state: string; statusCheckRollup?: Parameters<typeof ciOf>[0] }
    const state = j.state
    if (state !== 'OPEN' && state !== 'MERGED' && state !== 'CLOSED') return null
    return { state, ci: ciOf(j.statusCheckRollup), checks: checksOf(j.statusCheckRollup) }
  } catch {
    return null
  }
}

/** A PR's address on GitHub, the only thing `gh` is handed here. */
const PR_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/

/** How long a PR read for a card holds; one asked again sooner, when the window comes back, at most this often. */
const CARD_FOR_MS = 60_000
const CARD_FORCED_MS = 10_000
const cards = new Map<string, { at: number; card: PrCard | null; reading?: Promise<PrCard | null> }>()

/**
 * A PR as its card in the conversation shows it (shared/prCard.ts), read with `gh` (reading only), kept a minute; `force`
 * reads it again sooner (the window back in front), never more than every ten seconds. Null when GitHub can't say.
 */
export function prCard(url: string, force = false, read: (url: string) => Promise<string> = ghPrJson): Promise<PrCard | null> {
  if (!PR_URL.test(url)) return Promise.resolve(null)
  const kept = cards.get(url)
  if (kept?.reading) return kept.reading
  if (kept && Date.now() - kept.at < (force ? CARD_FORCED_MS : CARD_FOR_MS)) return Promise.resolve(kept.card)
  const reading = read(url)
    .then((out) => prCardOf(JSON.parse(out)))
    .catch(() => null)
    .then((card) => {
      // A reading that failed keeps what was known before it, and is not kept as an answer: the next ask reads again.
      if (card) cards.set(url, { at: Date.now(), card })
      else if (kept?.card) cards.set(url, kept)
      else cards.delete(url)
      return card ?? kept?.card ?? null
    })
  cards.set(url, { at: kept?.at ?? 0, card: kept?.card ?? null, reading })
  return reading
}

async function ghPrJson(url: string): Promise<string> {
  const r = await runCommand('gh', ['pr', 'view', url, '--json', PR_CARD_FIELDS], tmpdir(), 15_000)
  if (!r.ok) throw new Error(r.err)
  return r.out
}

/** A commit's count of lines, read once by its sha (it never changes): `git show --shortstat`, reading only. */
const stats = new Map<string, ReturnType<typeof commitStatOf>>()
export async function commitStat(cwd: string, sha: string): Promise<ReturnType<typeof commitStatOf>> {
  if (!/^[0-9a-f]{7,40}$/.test(sha) || !cwd || !existsSync(cwd)) return null
  const key = `${cwd}\0${sha}`
  if (stats.has(key)) return stats.get(key) ?? null
  const r = await runCommand('git', ['show', '--shortstat', '--format=', sha], cwd, 10_000)
  const stat = r.ok ? commitStatOf(r.out) : null
  if (r.ok) stats.set(key, stat)
  return stat
}
