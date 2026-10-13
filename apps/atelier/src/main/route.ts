import { maskable, redact } from '../shared/redact.js'
import { exec } from 'node:child_process'
import { join } from 'node:path'
import { guardrailsRole } from '../shared/demo.js'

/**
 * What a ticket session is told (decision 023): one session per ticket carries it with the
 * jarvis:ticket skill, and Jarvis only says where it starts, resumes, or what the person sent.
 */

/** The ticket session's model: it plans and codes itself, its subagents name their own. */
export const TICKET_SESSION_MODEL = 'opus'

/**
 * The role of a ticket session that carries the ticket itself, with the jarvis:ticket skill:
 * who it is, its tools, the guardrails. The method is the skill's.
 */
export function ticketSkillRole(d: { number: number | null; hasFoundation: boolean; sheetGuardrails: string }): string {
  return [
    `You are the session of ticket${d.number ? ` n°${d.number}` : ''}. You carry it end to end, in this one conversation.`,
    'Your method: the jarvis:ticket skill. Load it first (Skill tool), again on every message from the person, and follow it.',
    'Nobody chains the steps for you: you decide where the ticket goes.',
    '',
    'The ticket is NOT a file: it lives in Jarvis, through the tools of the "atelier" server.',
    '  ticket_read    read the ticket, its plan, the review and test feedback',
    '  ticket_write   write the WHOLE ticket: keep everything in it and add your part',
    '  plan_write     write the WHOLE plan, in its own place',
    '  ticket_state   say where the ticket is (working, to_test, waiting, ready): the board shows only that',
    '  demo_plan      the test plan; demo_step, demo_summary: the AI demo',
    '  device, preview   show a simulator or a web page in Jarvis',
    "  secret_list, secret_request, secret_set   the project's or the studio's secrets, never shown",
    '  ask            ask the person a question: only after the answerer agent',
    '',
    'When a step skill says "mark the phase done" or "give the verdict", write its result in the ticket: that is your own record.',
    'Fresh eyes (review, foundation, scenario, demo) are subagents: their briefs are in the skill.',
    "You don't push anything and you don't open a PR.",
    "Write in the ticket in the ticket's language.",
    '',
    d.hasFoundation ? "The project's rules are in AGENTS.md and in .jarvis/." : '',
    '',
    ...guardrailsRole(d.sheetGuardrails, d.hasFoundation),
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n')
    .trim()
}

/** What Jarvis tells a session carried by jarvis:ticket: it starts, it resumes, the person sends the AI demo. */
export const skillMessages = {
  kickoff: 'The ticket is ready. Load the jarvis:ticket skill and carry it.',
  resume: 'You are resuming this ticket. Load the jarvis:ticket skill: read the ticket and git, and pick up where it stands.',
  demoAi: (attempt: number, dir: string): string =>
    `AI demo (attempt ${attempt}): the person sends you to play the test plan. Dispatch the demo subagent from the jarvis:ticket skill. Screenshots go in ${dir}.`,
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
