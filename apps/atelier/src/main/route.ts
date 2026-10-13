import { maskable, redact } from '../shared/redact.js'
import { exec } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseChain, type Chain, type Step } from '../shared/chain.js'
import { guardrailsRole } from '../shared/demo.js'

/**
 * The route of a ticket (decisions 017 and 021): one session per ticket, which
 * Jarvis hands each step as a message; the steps that need fresh eyes go to
 * subagents. This file holds what the session is told; the chaining itself
 * lives in `index.ts`, driven by `chain.yaml`.
 */

/** The chain shipped with the plugin. Null without a plugin or a chain: the route can't start. */
export function chainOf(plugin: string | null): Chain | null {
  if (!plugin) return null
  const file = join(plugin, 'chain.yaml')
  if (!existsSync(file)) return null
  return parseChain(readFileSync(file, 'utf8'))
}

/** What each step does, in a line. */
const JOB: Record<Step, string> = {
  plan: "l'étape PLAN : situer le ticket dans le code, dire ce que « fini » veut dire et comment ce sera prouvé, écrire les tâches.",
  implement: "l'étape CODE : construire le plan, tâche par tâche, et commiter.",
  review: "l'étape RELECTURE : relire les commits contre le ticket, puis contre les règles du projet, sans jamais toucher au code.",
  foundation: "l'étape FONDATION : ce que le ticket a changé dans le projet, la fondation (.jarvis/) doit-elle le dire ? Un seul commit docs(jarvis), ou rien.",
}

/** How the session names a step to the person. */
const LABEL: Record<Step, string> = { plan: 'Plan', implement: 'Code', review: 'Relecture', foundation: 'Fondation' }

/**
 * The ticket session's system prompt (decision 021). Short on purpose: the
 * method is each step's skill, the project's rules are in the repo. What
 * Jarvis adds: how the steps reach it, how to end each, and when to hand a
 * step to a fresh subagent rather than do it.
 */
export function ticketRole(_chain: Chain, d: { number: number | null; hasFoundation: boolean; sheetGuardrails: string }): string {
  return [
    `Tu es la session du ticket${d.number ? ` n°${d.number}` : ''}. Tu le portes de bout en bout, du plan à la démo, dans cette seule conversation.`,
    "Jarvis te donne chaque étape par un message qui commence par « Étape : ». Tu la fais, tu rends son verdict avec l'outil verdict, puis tu attends le message suivant.",
    '',
    "Le ticket N'EST PAS un fichier : il vit dans Jarvis, par les outils du serveur « atelier ».",
    '  ticket_read    lire le ticket (la demande, les lignes Choice:), puis son plan sous « # Plan »',
    '  ticket_write   écrire le ticket ENTIER : tu gardes tout ce qui y est et tu ajoutes ta partie',
    '  plan_write     écrire le plan ENTIER, à sa place : jamais dans le ticket (les cases se cochent là)',
    "  verdict        rendre le verdict de l'étape en cours, une fois qu'elle est finie",
    "  ask            poser une question à la personne : seulement après l'agent answerer",
    '',
    "Une étape se fait de l'une de deux façons, et le message te dit laquelle :",
    "- PAR TOI : tu charges son skill (outil Skill) et tu le suis. Quand le skill dit « quand la session te donne des outils pour écrire le ticket », c'est ticket_write, et pour le plan plan_write ; « marquer la phase finie » ou « rendre le verdict », c'est l'outil verdict.",
    "- PAR UN SOUS-AGENT NEUF : tu lances l'outil Agent avec le brief donné, MOT POUR MOT. Tu ne fais pas son travail et tu ne lui souffles pas ce que tu sais du code : il compte justement parce qu'il ne l'a pas écrit. Quand il répond, tu rends le verdict qu'il donne, avec sa raison en note. S'il remonte un point à trancher, tu le soumets à l'agent answerer, puis à la personne s'il le faut.",
    '',
    "La personne peut te parler à tout moment, ici. Réponds-lui. Si ce qu'elle dit change une étape déjà rendue, refais-la et rends un nouveau verdict : Jarvis reprend la suite de là.",
    "Tout ce qui compte va dans le ticket : le plan, ce que tu as fait, ce qui a été décidé. Le board ne lit que lui.",
    "Tu ne pousses rien, tu n'ouvres pas de PR.",
    '',
    d.hasFoundation ? 'Les règles du projet sont dans AGENTS.md et dans .jarvis/.' : '',
    '',
    ...guardrailsRole(d.sheetGuardrails, d.hasFoundation),
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n')
    .trim()
}

/** The ticket session's model: it plans and codes itself, its subagents name their own. */
export const TICKET_SESSION_MODEL = 'opus'

/**
 * The role of a ticket session that carries the ticket itself, with the jarvis:ticket skill
 * instead of chain.yaml: who it is, its tools, the guardrails. The method is the skill's.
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

/** What a subagent step is told: its job, its skill, and that its last word is the verdict. */
export function agentBrief(step: Step, chain: Chain, d: { number: number | null }, extra = ''): string {
  const verdicts = Object.keys(chain.steps[step].verdicts)
  return [
    `Tu fais ${JOB[step]}${d.number ? ` C'est le ticket n°${d.number}.` : ''}`,
    `Ta méthode : le skill ${chain.steps[step].skill}. Charge-le avant tout (outil Skill) et suis-le.`,
    "Le ticket n'est pas un fichier : lis-le avec ticket_read (son plan est dessous), écris ta partie avec ticket_write en gardant tout ce qui y est.",
    step === 'review' ? 'Tu ne touches jamais au code.' : '',
    `Tu ne rends pas de verdict avec un outil et tu ne parles pas à la personne. Ta réponse finale commence par ton verdict, un mot parmi : ${verdicts.join(', ')} ; puis, en une ou deux lignes, pourquoi. Un point produit à trancher : mets-le dans ta réponse, sans consulter personne.`,
    extra,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * What Jarvis sends the ticket session to hand it a step (decision 021).
 * `extra` carries what sent it there (a review's send-back, a red check, the
 * demo's failure, a restart).
 */
export function stepMessage(step: Step, chain: Chain, d: { number: number | null }, extra = ''): string {
  const spec = chain.steps[step]
  const verdicts = Object.keys(spec.verdicts).join(', ')
  if (spec.by === 'agent')
    return [
      `Étape : ${LABEL[step]}, par un sous-agent neuf.`,
      `Lance l'outil Agent (subagent_type « general-purpose »${spec.model ? `, model « ${spec.model} »` : ''}, description « ${LABEL[step]} ») avec ce brief, mot pour mot :`,
      '',
      '<<<',
      agentBrief(step, chain, d, extra),
      '>>>',
      '',
      `Quand il a répondu, rends son verdict avec l'outil verdict (${verdicts}), sa raison en note.`,
    ].join('\n')
  return [
    `Étape : ${LABEL[step]}, par toi. Lis le ticket (ticket_read), charge le skill ${spec.skill} et suis-le.`,
    `Termine par l'outil verdict : ${verdicts}.`,
    extra,
  ]
    .filter(Boolean)
    .join('\n')
}

/** What Jarvis sends the ticket session when the demo queue gives it its turn: a fresh subagent, with the demo's brief. */
export function demoMessage(brief: string, reply = ''): string {
  return [
    reply ? `La personne a répondu à ce que la démo avait constaté :\n\n${reply}\n` : '',
    'Étape : Démo, par un sous-agent neuf.',
    "Lance l'outil Agent (subagent_type « general-purpose », description « Démo ») avec ce brief, mot pour mot :",
    '',
    '<<<',
    brief,
    reply ? `\nCe que la personne a répondu à la tentative précédente : ${reply}` : '',
    '>>>',
    '',
    "Le sous-agent rapporte lui-même (demo_plan, demo_step, demo_summary) : tu n'as pas de verdict à rendre, Jarvis lit ses étapes. S'il bloque sur un geste qui revient à la personne, dis-le-lui ici en une phrase.",
  ]
    .filter((l, i) => l !== '' || i > 0)
    .join('\n')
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
