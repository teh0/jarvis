import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SETUP_PIECES, currentPiece, settled, readEntries, activityOf, type Activity, type Check, type PieceStatus, type SetupState } from '../shared/setupPieces.js'
import { foundationOf } from './foundation.js'
import { runCommands } from './route.js'
import * as repo from './repo.js'
import { transcriptPath, lastMessage } from './transcript.js'
import { busySessions } from './draft.js'

/**
 * What the setup screen shows, read from facts: the setup's worktree (which
 * piece exists, is committed, or was passed), its session's transcript (what
 * it read, its last sentence), and Jarvis's own proof of the commands. Nothing
 * is told by the AI to the screen: the screen looks.
 */

/** Pieces passed by the person, kept in the setup's draft folder. */
const skippedFile = (folder: string): string => join(folder, 'setup-skipped.json')
export function skipped(folder: string): string[] {
  try {
    return JSON.parse(readFileSync(skippedFile(folder), 'utf8')) as string[]
  } catch {
    return []
  }
}
export function skip(folder: string, piece: string): void {
  writeFileSync(skippedFile(folder), JSON.stringify([...new Set([...skipped(folder), piece])]))
}

/**
 * From a session's transcript: the paths it read (Read, and the paths of Grep
 * and Glob), and its last actions, as the screen says them.
 */
function readTranscript(session: string, cwd: string): { paths: string[]; activity: Activity[] } {
  const p = transcriptPath(session)
  if (!p) return { paths: [], activity: [] }
  const paths: string[] = []
  const activity: Activity[] = []
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    if (!line.includes('"tool_use"')) continue
    try {
      const d = JSON.parse(line) as { message?: { content?: { type: string; id?: string; name?: string; input?: Record<string, unknown> }[] } }
      for (const c of d.message?.content ?? [])
        if (c.type === 'tool_use') {
          const f = c.input?.['file_path'] ?? c.input?.['path']
          if (typeof f === 'string') paths.push(f)
          const a = activityOf(c.id ?? String(activity.length), c.name ?? '', c.input ?? {}, cwd)
          if (a) activity.push(a)
        }
    } catch {
      /* a line being written */
    }
  }
  return { paths, activity: activity.slice(-6) }
}

// ── The proof of the commands, run by Jarvis once jarvis.yaml is written ──

type Proof = { hash: string; checks: Check[] }
const proofs = new Map<string, Proof>()

/** Start a long-running command and see it hold: its url answers, or it is still up after a while. */
function proveRun(cwd: string, command: string, url: string, extraEnv: Record<string, string> = {}): Promise<{ ok: boolean; log: string }> {
  return new Promise((resolve) => {
    let log = ''
    const child = spawn(command, { cwd, shell: true, detached: true, env: { ...process.env, ...extraEnv } })
    const done = (ok: boolean): void => {
      clearInterval(poll)
      clearTimeout(timer)
      try {
        process.kill(-child.pid!, 'SIGTERM')
      } catch {
        /* already gone */
      }
      resolve({ ok, log: log.split('\n').slice(-30).join('\n') })
    }
    child.stdout?.on('data', (b) => (log += String(b)))
    child.stderr?.on('data', (b) => (log += String(b)))
    child.on('exit', (code) => done(code === 0 && !url))
    const poll = setInterval(() => {
      if (!url) return
      fetch(url).then((r) => r.status < 500 && done(true)).catch(() => undefined)
    }, 1500)
    const timer = setTimeout(() => done(!url), url ? 90_000 : 12_000)
  })
}

/** Prove each part's commands, one after the other; the screen reads the statuses as they move. */
async function prove(cwd: string, proof: Proof, env: Record<string, string>, parts: { path: string; see: string; url: string; install: string; verify: string; run: string }[]): Promise<void> {
  for (const c of proof.checks) {
    if (proofs.get(cwd) !== proof || c.status !== 'pending') continue
    const part = parts.find((p) => p.path === c.part)!
    c.status = 'running'
    const before = await repo.changedTracked(cwd)
    const r =
      c.kind === 'run'
        ? await proveRun(join(cwd, part.path), part.run, part.url, env)
        : await runCommands(cwd, [{ path: part.path, command: part[c.kind] }], undefined, env)
    c.status = r.ok ? 'ok' : 'red'
    c.log = r.log
    // A command that rewrote a tracked file (a lockfile): undone, never committed.
    // Only what it changed: the drafts being written stay.
    const undone = await repo.restoreChangedSince(cwd, before).catch(() => [])
    if (undone.length > 0) c.log += `\n(annulé : ${undone.join(', ')} réécrit par la commande)`
  }
}

/** The proof of a jarvis.yaml, started when it appears or changes. */
function checksFor(cwd: string, text: string, env: Record<string, string>, parts: NonNullable<ReturnType<typeof foundationOf>['foundation']>['parts']): Check[] {
  const hash = createHash('sha1').update(text).digest('hex')
  const known = proofs.get(cwd)
  if (known?.hash === hash) return known.checks
  const checks: Check[] = parts.flatMap((p) =>
    (['install', 'verify', 'run'] as const)
      .filter((k) => p[k])
      .map((kind) => ({
        part: p.path,
        kind,
        // An app seen on a simulator is proved at its first demo: it needs a device.
        status: kind === 'run' && p.see === 'simulator' ? ('later' as const) : ('pending' as const),
        log: '',
      })),
  )
  const proof = { hash, checks }
  proofs.set(cwd, proof)
  void prove(cwd, proof, env, parts)
  return checks
}

export async function setupState(
  d: {
    key: string
    folder: string
    session: string
    alive: boolean
    cwd: string
  },
  env: Record<string, string> = {},
): Promise<SetupState> {
  const passed = skipped(d.folder)
  const raw: PieceStatus[] = await Promise.all(
    SETUP_PIECES.map(async (p): Promise<PieceStatus> => {
      // The tidy-up leaves no file: its list is a draft, deleted once done; its commit says it.
      if (p.id === 'tidy' && !existsSync(join(d.cwd, p.file)))
        return (await repo.hasCommitSince(d.cwd, 'chore(jarvis): tidy')) ? 'done' : passed.includes(p.id) ? 'skip' : 'todo'
      if (!existsSync(join(d.cwd, p.file))) return passed.includes(p.id) ? 'skip' : 'todo'
      // Present and unchanged: done, whether committed by this pass or already in the base.
      const f = await repo.fileProgress(d.cwd, p.file)
      return f.dirty ? 'draft' : 'done'
    }),
  )
  const statuses = settled(raw)
  const current = currentPiece(statuses)
  const piece = current >= 0 ? SETUP_PIECES[current] : null
  let text = ''
  try {
    if (piece) text = readFileSync(join(d.cwd, piece.file), 'utf8')
  } catch {
    /* not written yet */
  }
  const yaml = join(d.cwd, '.jarvis', 'jarvis.yaml')
  const { foundation, error } = existsSync(yaml) ? foundationOf(d.cwd) : { foundation: null, error: '' }
  const parts = foundation
    ? foundation.parts.map((p) => ({
        path: p.path,
        role: p.role,
        see: p.see,
        commands: (['install', 'verify', 'run'] as const).filter((k) => p[k]),
      }))
    : null
  const checks = foundation ? checksFor(d.cwd, readFileSync(yaml, 'utf8'), env, foundation.parts) : []
  const t = d.session ? readTranscript(d.session, d.cwd) : { paths: [], activity: [] }
  return {
    ...d,
    statuses,
    current,
    text,
    parts,
    partsError: error,
    checks,
    tree: repo.tree(d.cwd, '').filter((e) => e.name !== '.jarvis' || existsSync(join(d.cwd, '.jarvis'))),
    read: readEntries(t.paths, d.cwd),
    activity: t.activity,
    commits: await repo.commitsAhead(d.cwd),
    last: d.session ? (lastMessage(d.session) ?? '') : '',
    busy: d.alive && !!d.session && busySessions(d.folder).includes(d.session),
    pr: setupPr(d.cwd),
  }
}

/**
 * The setup's PR, asked of GitHub at most every 30 s (the screen reads every
 * second): the session opens it when the person says so, the screen sees it.
 */
const prs = new Map<string, { at: number; pr: SetupState['pr'] }>()
function setupPr(cwd: string): SetupState['pr'] {
  const seen = prs.get(cwd)
  if (!seen || Date.now() - seen.at > 30_000) {
    prs.set(cwd, { at: Date.now(), pr: seen?.pr ?? null })
    const child = spawn('gh', ['pr', 'view', '--json', 'number,url,state'], { cwd })
    let out = ''
    child.stdout.on('data', (b) => (out += b))
    child.on('error', () => undefined)
    child.on('exit', (code) => {
      if (code !== 0) return
      try {
        prs.set(cwd, { at: Date.now(), pr: JSON.parse(out) as SetupState['pr'] })
      } catch {
        /* not JSON: no PR */
      }
    })
  }
  return prs.get(cwd)?.pr ?? null
}
