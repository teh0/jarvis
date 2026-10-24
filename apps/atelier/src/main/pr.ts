import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { type PrState, type PrCi, type PrCheck, checksOf, ciOf } from '../shared/pr.js'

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
