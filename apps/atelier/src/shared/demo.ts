/**
 * A ticket's demo, and the project sheet it reads. See
 * docs/decisions/015-la-fin-dun-ticket.md and 012-une-fiche-par-projet.md.
 *
 * Everything decided here is decided on database rows, without launching
 * anything: a demo's outcome, what the ticket says about it. The main process gathers the facts and acts; these
 * functions decide, and they can be tested on their own.
 */
import { t } from './i18n/index.js'
import type { Progress } from './progress.js'

// ── The project sheet ───────────────────────────────────────────────────────

/**
 * The sheet's parts, all free text (.scratch/onboarding/issues/12, revised
 * 2026-10-11): no fixed value left, not even « Voir » — the agent opens the
 * simulator or the page itself. The parts stay named so that each session
 * receives the ones it needs, and an agent can read or propose just one.
 * In the order the screen and the AI read them.
 */
export const SHEET_PARTS = ['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process'] as const
export type SheetPart = (typeof SHEET_PARTS)[number]

export const isSheetPart = (x: unknown): x is SheetPart => (SHEET_PARTS as readonly unknown[]).includes(x)

/** The parts' names as the agents read them: in French, like everything sent to them. */
export const PART_LABELS: Record<SheetPart, string> = {
  launch: 'Lancer',
  view: 'Voir',
  sign_in: 'Entrer',
  verify: 'Vérifier',
  guardrails: 'Garde-fous',
  release_process: 'Livraison',
}

/** The parts' names and help, for the screen. */
export const SHEET_FIELDS: { id: SheetPart; name: string; help: string }[] = [
  { id: 'launch', name: t('demo.sheet.launch'), help: t('demo.sheet.launchHelp') },
  { id: 'view', name: t('demo.sheet.view'), help: t('demo.sheet.viewHelp') },
  { id: 'sign_in', name: t('demo.sheet.signIn'), help: t('demo.sheet.signInHelp') },
  { id: 'verify', name: t('demo.sheet.verify'), help: t('demo.sheet.verifyHelp') },
  { id: 'guardrails', name: t('demo.sheet.guardrails'), help: t('demo.sheet.guardrailsHelp') },
  { id: 'release_process', name: t('demo.sheet.releaseProcess'), help: t('demo.sheet.releaseProcessHelp') },
]

/** The parts' text: what the screen edits and the sessions receive. */
export type SheetText = Record<SheetPart, string>

export type ProjectSheet = SheetText & {
  /** the project's path on disk */
  project: string
  /** what was tried before saving, and when; null if never tried */
  trial: string
  tried_at: string | null
  updated_at: string
}

/** An accepted change to one part of the sheet. */
export type SheetHistoryEntry = {
  id: number
  project: string
  /** a part; `url` in rows written before the address joined « Lancer » */
  field: string
  value_before: string
  value_after: string
  /** who proposed it: `main` (Theo, in settings), `demo`, `release`… */
  source: string
  /** the ticket of the session that proposed it, empty when by hand */
  ticket: string
  reason: string
  at: string
}

/**
 * The old fixed values of « Voir », as the sentence that replaces them. Stored
 * text read by the agents: in French.
 */
const VIEWER_WORDS: Record<string, string> = {
  'ios-simulator': 'simulateur iOS',
  'android-emulator': 'émulateur Android',
  browser: 'navigateur',
  terminal: 'terminal',
  none: 'aucun',
}

/**
 * « Voir » as a sentence: the old stored list (`["ios-simulator","browser"]`),
 * an old single value or an array becomes « Simulateur iOS et navigateur ».
 * Anything else is already free text, and is kept as written.
 */
export function viewAsSentence(raw: unknown): string {
  let items: unknown[] | null = null
  if (Array.isArray(raw)) items = raw
  else if (typeof raw === 'string') {
    const s = raw.trim()
    if (s.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(s)
        if (Array.isArray(parsed)) items = parsed
      } catch {
        /* not a list: free text */
      }
    } else if (s && s.split(',').every((x) => x.trim() in VIEWER_WORDS)) items = s.split(',')
    if (items === null) return s
  } else return ''
  const words = [...new Set(items.map((x) => String(x).trim()))].map((x) => VIEWER_WORDS[x] ?? x).filter(Boolean)
  if (words.length === 0) return ''
  const sentence = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/** « Lancer » with the old « Adresse » field in it, unless it already says it. */
export function withAddress(launch: string, url: string): string {
  const u = url.trim()
  const l = launch.trim()
  if (!u || l.includes(u)) return l
  return l ? `${l}\n\nAdresse : ${u}` : `Adresse : ${u}`
}

/**
 * The atelier's rule, the same for every project: a sheet's guardrails add to
 * it, they don't replace it.
 */
export const ATELIER_RULE =
  "Ne casse jamais le produit de ceux qui l'utilisent déjà : une app restée à une ancienne version, des données déjà en base, une API qu'un client appelle encore. Rien qui puisse causer des soucis en prod."

/**
 * The studio's guardrails, the same for every project (`guardrails.md` at the
 * plugin's root), set once by the main process. Until then, the short rule.
 */
let studioGuardrails = ''
let studioArchitecture = ''
export function setStudioGuardrails(text: string, architecture = ''): void {
  studioGuardrails = text.trim()
  studioArchitecture = architecture.trim()
}

/**
 * The guardrails a session receives: the studio's, then the project's — its
 * foundation's (`.jarvis/guardrails.md`, read from the repo) or its old sheet's.
 */
export function guardrailsRole(fromProject: string, hasFoundation = false): string[] {
  return [
    '═══ GARDE-FOUS ═══',
    '',
    studioGuardrails ? `Pour tous les projets :\n\n${studioGuardrails}` : `Pour tous les projets : ${ATELIER_RULE}`,
    '',
    ...(studioArchitecture ? ['', `Le cap d'architecture du studio (un cap, pas une barrière) :\n\n${studioArchitecture}`] : []),
    '',
    hasFoundation
      ? 'Pour ce projet : .jarvis/guardrails.md s’il existe, à lire avant tout. Il s’ajoute aux garde-fous ci-dessus. Il s’écrit au fil des tickets : ce que tu découvres qui pourrait toucher la prod ou les utilisateurs, dis-le dans ton compte rendu, l’étape Fondation l’y ajoutera.'
      : fromProject.trim()
        ? `Pour ce projet (fiche projet) : ${fromProject.trim()}`
        : "Ce projet n'a pas encore écrit de garde-fous : dans le doute, demande avant de toucher à ce qui part en prod.",
  ]
}

/** The sessions that receive part of the sheet in their system prompt. */
export type SheetSession = 'workflow' | 'cleanup' | 'demo' | 'release'

/**
 * Which parts each session receives (ticket 13): the one that codes needs to
 * verify, the demo to launch, see, sign in and verify, the release to ship.
 * Everyone gets the guardrails.
 */
export const SESSION_PARTS: Record<SheetSession, readonly SheetPart[]> = {
  workflow: ['verify', 'guardrails'],
  cleanup: ['guardrails'],
  demo: ['launch', 'view', 'sign_in', 'verify', 'guardrails'],
  release: ['release_process', 'guardrails'],
}

/**
 * A session's parts of the sheet, for its system prompt: its parts as the
 * project wrote them, then the guardrails, last, with the atelier's rule.
 */
export function sheetRole(session: SheetSession, sheet: Partial<SheetText> | null): string[] {
  const parts = SESSION_PARTS[session].filter((p) => p !== 'guardrails')
  const lines: string[] = []
  if (parts.length > 0) {
    lines.push('═══ LA FICHE DU PROJET ═══', '')
    if (!sheet) lines.push("Ce projet n'a pas encore de fiche.", '')
    else {
      lines.push("Ce que la fiche du projet dit pour ton travail, écrit avec l'utilisateur, en texte libre :", '')
      for (const p of parts) lines.push(`${PART_LABELS[p]} :`, sheet[p]?.trim() || '(non dit)', '')
    }
  }
  return [...lines, ...guardrailsRole(sheet?.guardrails ?? '')]
}

/**
 * A placeholder sheet, for showing a session's prompt without a project: each
 * part says where its text will come from.
 */
export const PLACEHOLDER_SHEET: SheetText = Object.fromEntries(
  SHEET_PARTS.map((p) => [p, `<la partie « ${PART_LABELS[p]} » de la fiche du projet>`]),
) as SheetText

/**
 * A secret written in plain text in a sheet field. The sheet says WHERE to find
 * it ("le mot de passe est dans .env.local, TEST_PASSWORD"), never the secret
 * itself. The detection is deliberately crude: it catches "mot de passe : abcd1234",
 * not a sentence that talks about a password.
 */
export function hasPlainSecret(text: string): boolean {
  const re = /\b(?:mot de passe|password|passwd|pwd|token|jeton|secret|api[_ -]?key|clé d'api)\b\s*(?:est|is|=|:)\s*["'`]?([^\s"'`]{6,})/gi
  // A variable name (TEST_PASSWORD) says where to find it: that's not a secret.
  for (const m of text.matchAll(re)) if (!/^[A-Z0-9_]+$/.test(m[1])) return true
  return false
}

// ── The demo ────────────────────────────────────────────────────────────────

/**
 * A demo's lifecycle:
 * - `toTest`: its test plan waits for the person, who tests by hand or sends
 *   the AI;
 * - `running`: the AI demo plays it;
 * - `passed`: all its steps are verified;
 * - `failed`: at least one step shows something other than expected;
 * - `blocked`: a step could not be verified (incomplete sheet, device
 *   unavailable), or the session stopped before the end;
 * - `cancelled`: the ticket is gone, or the demo was replaced.
 */
export type DemoState = 'toTest' | 'running' | 'passed' | 'failed' | 'blocked' | 'cancelled'

export type DemoStepStatus = 'todo' | 'ok' | 'failed' | 'blocked'

/** Where a demo attempt comes from. */
export type DemoOrigin = 'code' | 'fix' | 'hand' | 'reply' | 'session'

export type DemoRow = {
  id: number
  ticket: string
  /** 1, 2…: a new attempt for each test plan to test, after a fix */
  attempt: number
  state: DemoState
  /** unused since the demo queue went; the column stays */
  priority: number
  /** when the attempt was opened */
  queued_at: string
  started_at: string | null
  ended_at: string | null
  /** the ticket session whose subagent ran the AI demo */
  session: string
  /** why it is blocked, when no step says so */
  reason: string
  /** the session's summary of the attempt, in a sentence: why it stopped, or what it proved */
  summary: string
  /** what the person has to do for the next attempt to get through, as a JSON list of lines */
  todo: string
  /** unused since the demo queue went (the person's answer that reopened a demo); the column stays */
  reply: string
  /** why this attempt: after the code, after a fix, relaunched by hand, after your answer, asked in the session; empty before it was kept */
  origin: DemoOrigin | ''
  /** unused since the demo queue went (the send-back to code); the column stays */
  feedback: '' | 'sent' | 'resumed'
  /** when the verification plan was written */
  planned_at: string | null
}

export type DemoStepRow = {
  id: number
  demo: number
  /** 1 to 6 */
  n: number
  action: string
  expected: string
  status: DemoStepStatus
  note: string
  /** when the step was reported */
  ended_at: string | null
  /** the path the screenshot was read from, to pass it back to the workflow */
  screenshot_path: string
  /** is a screenshot stored in the database? */
  screenshot: boolean
}

/** A verification plan fits in 3 to 6 steps: enough for the flow, not a full test spec. */
export const MIN_DEMO_STEPS = 3
export const MAX_DEMO_STEPS = 6

/**
 * A demo's outcome, once ALL its steps are reported. Null before that, or
 * without a plan. A blocked step wins over a failure: a demo that couldn't
 * verify everything isn't sent back to code, someone is needed first.
 */
export function demoOutcome(steps: Pick<DemoStepRow, 'status'>[]): 'passed' | 'failed' | 'blocked' | null {
  if (steps.length === 0 || steps.some((e) => e.status === 'todo')) return null
  if (steps.some((e) => e.status === 'blocked')) return 'blocked'
  if (steps.some((e) => e.status === 'failed')) return 'failed'
  return 'passed'
}

/**
 * What a ticket's board and screen need to know about its latest demo:
 * - `none`: no demo yet, or the last one was cancelled;
 * - `toTest`: its test plan waits for the person;
 * - `running`: the AI demo plays it;
 * - `passed`, `failed`, `blocked`: how the last attempt ended.
 */
export type TicketDemoState = 'none' | 'toTest' | 'running' | 'passed' | 'failed' | 'blocked'

export type DemoFacts = {
  state: TicketDemoState
  /** reported steps, out of the plan */
  done: number
  total: number
  /** the failed or blocked step, to say which */
  step: Pick<DemoStepRow, 'n' | 'action' | 'expected' | 'note' | 'status'> | null
  /** why it's blocked when no step says so */
  reason: string
  /** the session's summary of the attempt (demo_summary) */
  summary: string
}

/** A ticket's demo facts, drawn from its latest demo's rows. */
export function demoFacts(d: { latest: DemoRow | null; steps: DemoStepRow[] }): DemoFacts {
  const done = d.steps.filter((e) => e.status !== 'todo').length
  const total = d.steps.length
  const base = { done, total, step: null, reason: '', summary: d.latest?.summary ?? '' }
  const failedStep =
    d.steps.find((e) => e.status === 'blocked') ?? d.steps.find((e) => e.status === 'failed') ?? null
  const step = failedStep
    ? { n: failedStep.n, action: failedStep.action, expected: failedStep.expected, note: failedStep.note, status: failedStep.status }
    : null
  const x = d.latest
  if (!x || x.state === 'cancelled') return { ...base, state: 'none' }
  if (x.state === 'blocked') return { ...base, state: 'blocked', step, reason: x.reason }
  if (x.state === 'failed') return { ...base, state: 'failed', step }
  return { ...base, state: x.state }
}

/**
 * The progress the card shows for the demo: "à tester 1/5", "démo 3/5".
 * Null without a demo.
 */
export function demoProgress(f: DemoFacts): Progress | null {
  const p = (label: string): Progress => ({ stage: 'demo', done: f.done, total: f.total, label })
  switch (f.state) {
    case 'toTest':
      return p(t('demo.progress.toTest', { done: f.done, total: f.total }))
    case 'running':
    case 'passed':
      return p(f.total > 0 ? t('demo.progress.steps', { done: f.done, total: f.total }) : t('demo.progress.demo'))
    case 'failed':
    case 'blocked':
      return p(
        f.step
          ? t(f.step.status === 'blocked' ? 'demo.progress.stepBlocked' : 'demo.progress.stepFailed', { n: f.step.n })
          : t('demo.progress.blocked'),
      )
    default:
      return null
  }
}

/**
 * Each step's duration: from the end of the previous one (or the plan) to its
 * own end. Null until it's reported.
 */
export function stepDurations(plannedAt: string | null, steps: Pick<DemoStepRow, 'ended_at'>[]): (number | null)[] {
  let since = plannedAt ? Date.parse(plannedAt) : NaN
  return steps.map((e) => {
    if (!e.ended_at) return null
    const end = Date.parse(e.ended_at)
    const d = Number.isFinite(since) ? Math.max(0, end - since) : null
    since = end
    return d
  })
}

/** What the person has to do, read from the demo's `todo` column; a broken value reads as nothing. */
export function todoOf(raw: string | undefined): string[] {
  try {
    const l = JSON.parse(raw || '[]') as unknown
    return Array.isArray(l) ? l.map(String).filter((x) => x.trim() !== '') : []
  } catch {
    return []
  }
}

/**
 * What the person's hand test sends the ticket session (the jarvis:ticket skill):
 * every step, working or not, with what they saw. The session sorts it.
 */
export function testResultMessage(attempt: number, steps: Pick<DemoStepRow, 'n' | 'action' | 'expected' | 'status' | 'note'>[]): string {
  return [
    `Test (attempt ${attempt}): the person tested by hand.`,
    '',
    ...steps.map(
      (e) =>
        `${e.n}. ${e.action} → ${e.expected} — ${e.status === 'ok' ? 'works' : `doesn't work: ${e.note || '(no note)'}`}`,
    ),
  ].join('\n')
}
