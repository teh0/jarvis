/**
 * A ticket's PR: its title and body, built from what the atelier already
 * knows (decisions 013 and 015). No AI session: everything is read from the
 * database — the ticket, the hand-off its session wrote, the demo — and `git log`.
 *
 * Pure functions. The main process gathers the facts, and pushes; these
 * functions write the text, and they can be tested on their own.
 */
import { t } from './i18n/index.js'

// ── The repo's convention ───────────────────────────────────────────────────

/**
 * How the repo writes its titles, from its latest commits:
 * - `gitmoji`: a leading `:bug:` code (or the emoji itself);
 * - `conventional`: `fix(app): …`, `feat: …`.
 * Both can go together (":bug: fix(app): …").
 */
export type Convention = {
  gitmoji: '' | 'code' | 'emoji'
  conventional: boolean
  /** the most frequent scope, if the commits carry one */
  scope: string
}

const RE_CODE = /^:[a-z0-9_+-]+:\s*/
// A leading pictograph: don't name a range, ask Unicode.
const RE_EMOJI = /^\p{Extended_Pictographic}️?\s*/u
const RE_CONV = /^(feat|fix|docs|style|refactor|perf|test|tests|build|ci|chore|revert)(\(([^)]+)\))?!?:\s/

/** The subject without its gitmoji. */
const withoutGitmoji = (s: string): string => s.replace(RE_CODE, '').replace(RE_EMOJI, '')

/**
 * Reads the convention from the base branch's commit subjects, most recent
 * first. A form counts if it holds at least half the subjects: a merge commit
 * or two don't make another one.
 */
export function detectConvention(subjects: string[]): Convention {
  const l = subjects.map((s) => s.trim()).filter((s) => s !== '' && !/^Merge /.test(s))
  if (l.length === 0) return { gitmoji: '', conventional: false, scope: '' }
  const atLeastHalf = (n: number): boolean => n * 2 >= l.length
  const codes = l.filter((s) => RE_CODE.test(s)).length
  const emojis = l.filter((s) => RE_EMOJI.test(s)).length
  const conv = l.map((s) => RE_CONV.exec(withoutGitmoji(s))).filter((m) => m !== null)
  const scopes = new Map<string, number>()
  for (const m of conv) if (m[3]) scopes.set(m[3], (scopes.get(m[3]) ?? 0) + 1)
  const scope = [...scopes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  return {
    gitmoji: atLeastHalf(codes + emojis) ? (codes >= emojis ? 'code' : 'emoji') : '',
    conventional: atLeastHalf(conv.length),
    scope,
  }
}

/** A ticket type's gitmoji, in the repo's form. */
const GITMOJI = {
  bug: { code: ':bug:', emoji: '\u{1F41B}' },
  feature: { code: ':sparkles:', emoji: '✨' },
} as const

/**
 * The PR title. The ticket title, dressed the repo's way if it has one;
 * otherwise as is. The scope comes from the branch's commits if they give
 * one, else from the base.
 */
export function prTitle(d: {
  title: string
  type: 'bug' | 'feature'
  convention: Convention
  /** the branch's commit subjects, for their scope */
  branchCommits?: string[]
}): string {
  let t = d.title.trim().replace(/\s+/g, ' ').replace(/\.$/, '')
  const c = d.convention
  if (!c.conventional && !c.gitmoji) return t
  if (c.conventional) {
    const branchScope = detectConvention(d.branchCommits ?? []).scope
    const scope = branchScope || c.scope
    // "Le panier se vide" → "le panier se vide", but "API …" stays.
    if (/^\p{Lu}\p{Ll}/u.test(t)) t = t[0].toLowerCase() + t.slice(1)
    t = `${d.type === 'bug' ? 'fix' : 'feat'}${scope ? `(${scope})` : ''}: ${t}`
  }
  if (c.gitmoji) t = `${GITMOJI[d.type][c.gitmoji]} ${t}`
  return t
}

// ── What we extract from the ticket session's texts ─────────────────────────

/**
 * The hand-off a jarvis:ticket session writes at the end of its ticket (skills/ticket/SKILL.md):
 * what's under the last heading that names it — « To test », « À tester », « Hand-off » — down to
 * the next heading of the same level or above. Null when there is none, or it's empty.
 */
export function handoffOf(text: string): string | null {
  const lines = text.split('\n')
  let start = -1
  let level = 0
  lines.forEach((l, i) => {
    const m = /^(#{1,6})\s+(.+)$/.exec(l)
    if (m && /\bto test\b|à tester|\bhand-?off\b/i.test(m[2])) {
      start = i
      level = m[1].length
    }
  })
  if (start < 0) return null
  const out: string[] = []
  for (const l of lines.slice(start + 1)) {
    const m = /^(#{1,6})\s/.exec(l)
    if (m && m[1].length <= level) break
    out.push(l)
  }
  return out.join('\n').trim() || null
}

/** Decisions made without you: the `Choice:` lines (formerly `Ruling:`), without duplicates. */
export function extractRulings(text: string): string[] {
  const out: string[] = []
  for (const l of text.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?(?:Choice|Choix|Ruling)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/.exec(l)
    const r = m?.[1].trim()
    if (r && !out.includes(r)) out.push(r)
  }
  return out
}

/** The proposed lesson: a text's LAST `Leçon:` line, null if there is none. */
export function extractLesson(text: string): string | null {
  let lesson: string | null = null
  for (const l of text.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?Le[çc]on(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) lesson = m[1].trim()
  }
  return lesson
}

/**
 * The summary's "Rétrocompatibilité :" line: what would break for an already
 * installed version, or "rien ne casse". The last one wins; null if there is
 * none.
 */
export function extractBackwardCompat(text: string): string | null {
  let r: string | null = null
  for (const l of text.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?R[ée]trocompatibilit[ée](?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) r = m[1].trim()
  }
  return r
}

/**
 * The final summary, stripped of what the body says elsewhere: the lesson (it
 * has its checkbox), and the rulings list (it has its section).
 */
export function cleanSummary(text: string): string {
  const lines = text.split('\n')
  const out: string[] = []
  let inRulings = false
  for (const l of lines) {
    if (/^\s*(?:#+\s*|\*\*)?Rulings?\b.*(made|prises?|I made)/i.test(l)) {
      inRulings = true
      continue
    }
    if (inRulings) {
      if (l.trim() === '' || /^\s*([-*]|\d+\.)\s/.test(l)) continue
      inRulings = false
    }
    if (/^\s*(?:[-*]\s+)?(?:\*\*)?(Le[çc]on|Ruling|Choice|Choix|R[ée]trocompatibilit[ée])(?:\*\*)?\s*:/i.test(l)) continue
    out.push(l)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * The request, in a few lines: without screenshots, without empty headings,
 * cut cleanly. The PR body summarizes it, it doesn't copy it.
 */
export function summarizeRequest(body: string, maxLines = 6, maxChars = 700): string {
  const lines = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<img[^>]*>/gi, '')
    .split('\n')
    .map((l) => l.trimEnd())
  const out: string[] = []
  let n = 0
  for (const l of lines) {
    if (out.length >= maxLines) break
    if (l.trim() === '' && (out.length === 0 || out.at(-1) === '')) continue
    // The ticket title is already the PR's.
    if (/^#\s/.test(l)) continue
    if (n + l.length > maxChars) {
      const remaining = maxChars - n
      if (remaining > 40) out.push(`${l.slice(0, remaining).replace(/\s+\S*$/, '')}…`)
      break
    }
    out.push(l)
    n += l.length
  }
  while (out.at(-1) === '') out.pop()
  return out.join('\n').trim()
}

/**
 * The lines about tests run and their result ("42 tests passent",
 * "vitest: 12 passed"). Short and without duplicates; nothing if nothing mentions them.
 */
export function extractTests(texts: string[], max = 3): string[] {
  const out: string[] = []
  const re = /\btests?\b.*\b(pass(?:ed|ent|e|ing)?|ok|vert|green|réussi|échou\w*|fail(?:ed|ing)?)\b|\b\d+\s+(passed|failed|passent)\b/i
  for (const t of texts)
    for (const l of t.split('\n')) {
      const s = l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim()
      if (s.length < 6 || s.length > 200 || !re.test(s) || out.includes(s)) continue
      out.push(s)
      if (out.length >= max) return out
    }
  return out
}

// ── The body ────────────────────────────────────────────────────────────────

export type ProofStep = { n: number; action: string; expected: string; note: string }

export type PrData = {
  /** "BAS-1" */
  ident: string
  /** the ticket body in the database: the cleaned-up request */
  request: string
  /** the hand-off the ticket session wrote, if any */
  summary: string | null
  tests: string[]
  /** the passed demo's steps, all verified */
  steps: ProofStep[]
  rulings: string[]
  /** the branch's commits, newest to oldest */
  commits: { short: string; subject: string }[]
}

/** A text that's too long is cut at a line boundary, and says so. */
function truncateLines(t: string, maxLines: number): string {
  const l = t.split('\n')
  if (l.length <= maxLines) return t
  return `${l.slice(0, maxLines).join('\n').trimEnd()}\n\n(…coupé ; le reste est dans Jarvis.)`
}

/**
 * The PR body, in Markdown, short sections. A section with nothing to say
 * doesn't appear — except the proof, which always says where the screenshots are.
 */
export function prBody(d: PrData): string {
  const s: string[] = []
  const request = summarizeRequest(d.request)
  if (request) s.push(`## Signalement\n\n${request}`)

  const cause = d.summary ? cleanSummary(d.summary) : ''
  if (cause) s.push(`## Cause et correctif\n\n${truncateLines(cause, 30)}`)

  const proof: string[] = []
  for (const t of d.tests) proof.push(`- ${t}`)
  for (const e of d.steps) {
    proof.push(`- ✓ ${e.n}. ${e.action}`)
    proof.push(`  - Attendu : ${e.expected}`)
    if (e.note.trim()) proof.push(`  - Vu : ${e.note.trim()}`)
  }
  proof.push(`- Captures dans Jarvis, ${d.ident}.`)
  s.push(`## Preuve\n\n${proof.join('\n')}`)

  // Nothing breaking is the studio's guardrail, so the default: the section only says what the
  // session flagged.
  const backwardCompat = extractBackwardCompat(d.summary ?? '')
  if (backwardCompat) s.push(`## Rétrocompatibilité\n\n${backwardCompat}`)

  if (d.rulings.length > 0)
    s.push(`## Décisions prises sans validation\n\n${d.rulings.map((r) => `- ${r}`).join('\n')}`)

  if (d.commits.length > 0) {
    const l = d.commits.slice(0, 10).map((c) => `- \`${c.short}\` ${c.subject}`)
    if (d.commits.length > 10) l.push(`- … et ${d.commits.length - 10} autres`)
    s.push(`## Commits\n\n${l.join('\n')}`)
  }

  s.push(`---\nJarvis : ${d.ident}`)
  return `${s.join('\n\n')}\n`
}

// ── After ───────────────────────────────────────────────────────────────────

export type PrState = 'OPEN' | 'MERGED' | 'CLOSED'

/** A PR's CI state: empty when it has no checks. */
export type PrCi = 'green' | 'red' | 'running' | ''

type CiCheck = { __typename?: string; status?: string; conclusion?: string | null; state?: string }

/**
 * A PR's CI, from the checks GitHub returns (`statusCheckRollup`): a failure
 * wins, then whatever is still running; green when everything passed.
 */
export function ciOf(checks: CiCheck[] | undefined): PrCi {
  if (!checks || checks.length === 0) return ''
  const FAILURES = ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE']
  const outcome = (c: CiCheck): 'red' | 'running' | 'green' => {
    const v = (c.__typename === 'StatusContext' ? c.state : c.status === 'COMPLETED' ? c.conclusion : 'PENDING') ?? 'PENDING'
    if (FAILURES.includes(v)) return 'red'
    if (['PENDING', 'EXPECTED', 'QUEUED', 'IN_PROGRESS', 'WAITING', 'REQUESTED'].includes(v)) return 'running'
    return 'green'
  }
  const l = checks.map(outcome)
  return l.includes('red') ? 'red' : l.includes('running') ? 'running' : 'green'
}

/**
 * One of a ticket's PRs. A ticket that touches two repos has one in each — the code in the project's, its
 * dashboards in the infra's (Theo, 2026-10-21) —: a ticket holds as many as it needs, never one in place of another.
 */
export type TicketPr = {
  /** `owner/name` on GitHub */
  repo: string
  number: number
  url: string
  /** the last state read back from GitHub; empty before the first reading */
  state: PrState | ''
  ci: PrCi
  /** in the project's own repo: the one « Valider et ouvrir la PR » opens; the others, the session opened with gh */
  own: boolean
}

/** A PR's repo, `owner/name`, read from its URL. */
export function prRepoFromUrl(url: string): string | null {
  return /github\.com\/([^/]+\/[^/]+)\/pull\/\d+/.exec(url)?.[1] ?? null
}

/**
 * Where a ticket's PRs stand together: open while one is still to merge, merged once every one not closed
 * is, closed when all are; '' without any. Never merged before the project's own PR is: an infra PR merged
 * first leaves the ticket's code out of main (Theo, 2026-10-21: « PR fusionnée alors qu'aucune n'a été ouverte »).
 */
export function prsState(prs: readonly TicketPr[]): PrState | '' {
  if (prs.length === 0) return ''
  const live = prs.filter((p) => p.state !== 'CLOSED')
  if (live.length === 0) return 'CLOSED'
  return live.some((p) => p.own) && live.every((p) => p.state === 'MERGED') ? 'MERGED' : 'OPEN'
}

/** Their CI together, of those still to merge: a red one wins, then one running. */
export function prsCi(prs: readonly TicketPr[]): PrCi {
  const l = prs.filter((p) => p.state !== 'MERGED' && p.state !== 'CLOSED').map((p) => p.ci)
  return l.includes('red') ? 'red' : l.includes('running') ? 'running' : l.includes('green') ? 'green' : ''
}

/** The PR a line shows: the project's own, else the first opened. */
export function mainPr(prs: readonly TicketPr[]): TicketPr | null {
  return prs.find((p) => p.own) ?? prs[0] ?? null
}

/** A PR's number, read from its URL (`…/pull/12`). */
export function prNumberFromUrl(url: string): number | null {
  const m = /\/pull\/(\d+)/.exec(url)
  return m ? Number(m[1]) : null
}

/** The last PR URL `gh pr create` printed. */
export function prUrlFromOutput(output: string): string | null {
  const l = [...output.matchAll(/https:\/\/\S+\/pull\/\d+/g)]
  return l.at(-1)?.[0] ?? null
}

/** What a `git push` or `gh` error means, in plain words. */
export function plainError(step: 'remote' | 'push' | 'pr', raw: string): string {
  const b = raw.toLowerCase()
  if (step === 'remote') return t('pr.error.noRemote')
  if (/not logged|auth login|authentication|gh_token|401/.test(b))
    return t('pr.error.ghNotLoggedIn')
  if (/enoent|command not found|spawn gh/.test(b) && step === 'pr')
    return t('pr.error.ghNotInstalled')
  if (step === 'push') {
    if (/non-fast-forward|rejected|fetch first/.test(b))
      return t('pr.error.pushRejected')
    if (/could not read from remote|permission denied|repository not found|403/.test(b))
      return t('pr.error.remoteRefused')
  }
  if (step === 'pr' && /no commits between|has no commits/.test(b))
    return t('pr.error.noCommitsAhead')
  const firstLine = raw.split('\n').map((l) => l.trim()).find((l) => l !== '') ?? ''
  return t('pr.error.failed', { command: step === 'push' ? 'git push' : 'gh pr create', detail: firstLine.slice(0, 200) })
}

/** A line to add to CLAUDE.md: a bullet, a single line. */
export function lessonLine(lesson: string): string {
  return `- ${lesson.trim().replace(/^[-*]\s+/, '').replace(/\s*\n\s*/g, ' ')}`
}

/** CLAUDE.md with the lesson appended, without duplicates. */
export function addLesson(claudeMd: string, lesson: string): string {
  const line = lessonLine(lesson)
  if (claudeMd.split('\n').some((l) => l.trim() === line)) return claudeMd
  if (claudeMd.trim() === '') return `${line}\n`
  const t = claudeMd.replace(/\s*$/, '')
  // After a list, continue it; after a paragraph, a blank line.
  const sep = /^\s*[-*]\s/.test(t.split('\n').at(-1) ?? '') ? '\n' : '\n\n'
  return `${t}${sep}${line}\n`
}
