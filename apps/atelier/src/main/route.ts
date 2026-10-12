import { maskable, redact } from '../shared/redact.js'
import { exec } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseChain, type Chain, type Step } from '../shared/chain.js'
import { guardrailsRole } from '../shared/demo.js'

/**
 * The route of a ticket (decision 017, « Le câblage »): one fresh session per
 * step, each with one skill, ending with the `verdict` tool. This file holds
 * what a step's session is told; the chaining itself lives in `index.ts`,
 * driven by `chain.yaml`.
 */

/** The chain shipped with the plugin. Null without a plugin or a chain: the route can't start. */
export function chainOf(plugin: string | null): Chain | null {
  if (!plugin) return null
  const file = join(plugin, 'chain.yaml')
  if (!existsSync(file)) return null
  return parseChain(readFileSync(file, 'utf8'))
}

/** What each step does, in a line, as the session is told. */
const JOB: Record<Step, string> = {
  plan: "Tu es l'étape PLAN de ce ticket : tu le situes dans le code, tu dis ce que « fini » veut dire et comment ce sera prouvé, et tu écris les tâches.",
  implement: "Tu es l'étape CODE de ce ticket : tu construis son plan, tâche par tâche, et tu commites.",
  review: "Tu es l'étape RELECTURE de ce ticket : tu relis les commits contre le ticket, puis contre les règles du projet. Tu ne touches jamais au code.",
  foundation: "Tu es l'étape FONDATION de ce ticket : ce qu'il a changé dans le projet, la fondation (.jarvis/) doit-elle le dire ? Un seul commit docs(jarvis), ou rien.",
}

/** The steps that write the plan: plan writes it, implement ticks its boxes. */
const PLAN_WRITERS: readonly Step[] = ['plan', 'implement']

/**
 * A step's system prompt. Short on purpose: the method is the skill's, the
 * project's rules are in the repo (`AGENTS.md`, `.jarvis/`). What Jarvis adds:
 * where the ticket lives, how to end, and the guardrails when the project has
 * no foundation yet (its old sheet's).
 */
export function stepRole(
  step: Step,
  chain: Chain,
  d: { number: number | null; hasFoundation: boolean; sheetGuardrails: string },
): string {
  const verdicts = Object.keys(chain.steps[step].verdicts)
  return [
    JOB[step],
    `Ta méthode : le skill ${chain.steps[step].skill}. Charge-le avant tout (outil Skill) et suis-le.`,
    '',
    `Tu travailles seul, dans une session neuve${d.number ? `, sur le ticket n°${d.number}` : ''}. Personne ne te regarde.`,
    'Le ticket N\'EST PAS un fichier : il vit dans Jarvis, par les outils du serveur « atelier ».',
    '',
    '  ticket_read    lire le ticket (la demande, les lignes Choice:), puis son plan sous « # Plan »',
    "  ticket_write   écrire le ticket ENTIER : tu gardes tout ce qui y est et tu ajoutes ta partie",
    ...(PLAN_WRITERS.includes(step)
      ? ["  plan_write     écrire le plan ENTIER, à sa place : jamais dans le ticket (les cases se cochent là)"]
      : []),
    `  verdict        rendre ton verdict, une seule fois, à la fin : ${verdicts.join(', ')}`,
    '  ask            poser une question à la personne : seulement après l\'agent answerer',
    '',
    "Quand ton skill dit « quand la session te donne des outils pour écrire le ticket », c'est",
    PLAN_WRITERS.includes(step)
      ? "ticket_write, et pour le plan plan_write ; « marquer la phase finie » ou « rendre le verdict », c'est l'outil verdict."
      : "ticket_write ; « marquer la phase finie » ou « rendre le verdict », c'est l'outil verdict.",
    "Tout ce que l'étape suivante doit savoir va dans le ticket : elle ne verra rien d'autre.",
    'Après le verdict, ton travail est fini. Tu ne pousses rien, tu n\'ouvres pas de PR.',
    '',
    d.hasFoundation ? 'Les règles du projet sont dans AGENTS.md et dans .jarvis/.' : '',
    '',
    ...guardrailsRole(d.sheetGuardrails, d.hasFoundation),
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n')
    .trim()
}

/** What a step is told at startup. `extra` carries what sent it back (a review, a demo, a red check). */
export function stepKickoff(step: Step, chain: Chain, extra = ''): string {
  const base = `Lis le ticket (ticket_read), puis applique le skill ${chain.steps[step].skill}. Termine par l'outil verdict.`
  return extra ? `${base}\n\n${extra}` : base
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
