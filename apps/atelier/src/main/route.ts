import { maskable, redact } from '../shared/redact.js'
import { fromJarvis } from '../shared/chat.js'
import { exec } from 'node:child_process'
import { join } from 'node:path'

/**
 * What Jarvis tells a ticket session (decision 023) — where it starts, resumes, or what the person
 * sent — and the project's own checks. Its role is every session's (main/jarvis.ts).
 */

/** What Jarvis tells a session carried by jarvis:ticket: it starts, it resumes, the person sends the AI demo. */
export const skillMessages = {
  kickoff: fromJarvis('The ticket is ready. Load the jarvis:ticket skill and carry it.'),
  resume: fromJarvis('You are resuming this ticket. Load the jarvis:ticket skill: read the ticket and git, and pick up where it stands.'),
  demoAi: (attempt: number, dir: string): string =>
    fromJarvis(`AI demo (attempt ${attempt}): the person sends you to play the test plan. Dispatch the demo subagent from the jarvis:ticket skill. Screenshots go in ${dir}.`),
}

/**
 * Jarvis's own checks: the project's commands (`install`, `verify`), each run
 * in its part's folder of the worktree. A failure doesn't stop the others; the
 * log keeps the tail of each output, enough for a step to act on.
 */
export async function runCommands(
  worktree: string,
  commands: { path: string; command: string }[],
  timeoutMs = 15 * 60_000,
  /** the project's secrets, on top of Jarvis's environment */
  extraEnv: Record<string, string> = {},
): Promise<{ ok: boolean; log: string }> {
  let ok = true
  const out: string[] = []
  for (const c of commands) {
    const cwd = join(worktree, c.path)
    const r = await new Promise<{ code: number; text: string }>((resolve) => {
      exec(c.command, { cwd, timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024, env: { ...process.env, ...extraEnv } }, (err, stdout, stderr) => {
        const code = err ? ((err as { code?: number }).code ?? 1) : 0
        resolve({ code, text: `${stdout}\n${stderr}` })
      })
    })
    if (r.code !== 0) ok = false
    const tail = r.text.trim().split('\n').slice(-40).join('\n')
    out.push(`$ (${c.path}) ${c.command}  → ${r.code === 0 ? 'ok' : `échec (code ${r.code})`}${r.code === 0 ? '' : `\n${tail}`}`)
  }
  // A command may print a secret it received: the log goes to the screen and the ticket.
  return { ok, log: redact(out.join('\n\n'), maskable(Object.values(extraEnv))) }
}
