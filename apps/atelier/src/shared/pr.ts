/**
 * La PR d'un ticket : son titre et son corps, construits depuis ce que
 * l'atelier sait déjà (décisions 013 et 015). Pas de session IA : tout se lit
 * dans la base, le journal, la dernière parole du workflow et `git log`.
 *
 * Fonctions pures. Le processus principal relève les faits, et pousse ; ces
 * fonctions écrivent le texte, et elles se testent seules.
 */

// ── La convention du dépôt ──────────────────────────────────────────────────

/**
 * Comment le dépôt écrit ses titres, d'après ses derniers commits :
 * - `gitmoji` : un code `:bug:` (ou l'emoji lui-même) en tête ;
 * - `conventional` : `fix(app): …`, `feat: …`.
 * Les deux peuvent aller ensemble (« :bug: fix(app): … »).
 */
export type Convention = {
  gitmoji: '' | 'code' | 'emoji'
  conventional: boolean
  /** la portée la plus fréquente, si les commits en portent une */
  scope: string
}

const RE_CODE = /^:[a-z0-9_+-]+:\s*/
// Un pictogramme en tête : on ne nomme pas une plage, on demande à Unicode.
const RE_EMOJI = /^\p{Extended_Pictographic}️?\s*/u
const RE_CONV = /^(feat|fix|docs|style|refactor|perf|test|tests|build|ci|chore|revert)(\(([^)]+)\))?!?:\s/

/** Le sujet sans son gitmoji. */
const withoutGitmoji = (s: string): string => s.replace(RE_CODE, '').replace(RE_EMOJI, '')

/**
 * Lit la convention dans les sujets de commits de la base, les plus récents
 * d'abord. Une forme compte si elle tient au moins la moitié des sujets : un
 * commit de fusion ou deux n'en font pas une autre.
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
    scope: scope,
  }
}

/** Le gitmoji d'un type de ticket, dans la forme du dépôt. */
const GITMOJI = {
  bug: { code: ':bug:', emoji: '\u{1F41B}' },
  feature: { code: ':sparkles:', emoji: '✨' },
} as const

/**
 * Le titre de la PR. Le titre du ticket, habillé à la manière du dépôt s'il en
 * a une ; sinon tel quel. La portée vient des commits de la branche s'ils en
 * donnent une, sinon de la base.
 */
export function prTitle(d: {
  title: string
  type: 'bug' | 'feature'
  convention: Convention
  /** les sujets des commits de la branche, pour leur portée */
  branchCommits?: string[]
}): string {
  let t = d.title.trim().replace(/\s+/g, ' ').replace(/\.$/, '')
  const c = d.convention
  if (!c.conventional && !c.gitmoji) return t
  if (c.conventional) {
    const branchScope = detectConvention(d.branchCommits ?? []).scope
    const scope = branchScope || c.scope
    // « Le panier se vide » → « le panier se vide », mais « API … » reste.
    if (/^\p{Lu}\p{Ll}/u.test(t)) t = t[0].toLowerCase() + t.slice(1)
    t = `${d.type === 'bug' ? 'fix' : 'feat'}${scope ? `(${scope})` : ''}: ${t}`
  }
  if (c.gitmoji) t = `${GITMOJI[d.type][c.gitmoji]} ${t}`
  return t
}

// ── Ce qu'on extrait des textes du workflow ─────────────────────────────────

/** Les décisions prises sans toi : les lignes `Ruling:` du journal, sans doublon. */
export function extractRulings(journal: string): string[] {
  const out: string[] = []
  for (const l of journal.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?Ruling(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/.exec(l)
    const r = m?.[1].trim()
    if (r && !out.includes(r)) out.push(r)
  }
  return out
}

/** La leçon proposée : la DERNIÈRE ligne `Leçon:` d'un texte, nulle s'il n'y en a pas. */
export function extractLesson(text: string): string | null {
  let lesson: string | null = null
  for (const l of text.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?Le[çc]on(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) lesson = m[1].trim()
  }
  return lesson
}

/**
 * La ligne « Rétrocompatibilité : » du résumé : ce qui casserait pour une
 * version déjà installée, ou « rien ne casse ». La dernière gagne ; nulle s'il
 * n'y en a pas.
 */
export function extractBackwardCompat(text: string): string | null {
  let r: string | null = null
  for (const l of text.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?R[ée]trocompatibilit[ée](?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) r = m[1].trim()
  }
  return r
}

/** Ce qu'on écrit quand l'agent n'a rien dit : une invite, que le dialogue refuse. */
const BACKWARD_COMPAT_PLACEHOLDER =
  '_À écrire : « rien ne casse », ou ce qui casserait pour une version déjà installée et comment c’est évité._'

/**
 * Le texte de la section « Rétrocompatibilité » d'un corps de PR, vide si elle
 * manque ou ne contient que l'invite. Le dialogue n'ouvre pas une PR sans lui.
 */
export function backwardCompatOf(body: string): string {
  const m = /^##\s*R[ée]trocompatibilit[ée]\s*$([\s\S]*?)(?=^##\s|^---\s*$|(?![\s\S]))/im.exec(body)
  const t = (m?.[1] ?? '').trim()
  return t.startsWith('_À écrire') ? '' : t
}

/**
 * Le résumé final, débarrassé de ce que le corps dit ailleurs : la leçon (elle
 * a sa case), et la liste des rulings (elle a sa section).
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
    if (/^\s*(?:[-*]\s+)?(?:\*\*)?(Le[çc]on|Ruling|R[ée]trocompatibilit[ée])(?:\*\*)?\s*:/i.test(l)) continue
    out.push(l)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * La demande, en quelques lignes : sans les captures, sans les titres vides,
 * coupée proprement. Le corps de la PR la résume, il ne la recopie pas.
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
    // Le titre du ticket est déjà celui de la PR.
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
 * Les lignes qui disent des tests lancés et leur résultat (« 42 tests passent »,
 * « vitest: 12 passed »). Courtes et sans doublon ; rien si rien n'en parle.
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

// ── Le corps ────────────────────────────────────────────────────────────────

export type ProofStep = { n: number; action: string; expected: string; note: string }

export type PrData = {
  /** « BAS-1 » */
  ident: string
  /** le corps du ticket en base : la demande mise au propre */
  request: string
  /** le résumé final de la session du workflow, s'il existe */
  summary: string | null
  /** la spec en base, quand il n'y a pas de résumé */
  spec: string | null
  tests: string[]
  /** les étapes de la démo passée, toutes vérifiées */
  steps: ProofStep[]
  rulings: string[]
  /** les commits de la branche, du plus récent au plus ancien */
  commits: { short: string; subject: string }[]
}

/** Un texte trop long se coupe à une limite de ligne, et le dit. */
function truncateLines(t: string, maxLines: number): string {
  const l = t.split('\n')
  if (l.length <= maxLines) return t
  return `${l.slice(0, maxLines).join('\n').trimEnd()}\n\n(…coupé ; le reste est dans l'atelier.)`
}

/**
 * Le corps de la PR, en Markdown, sections courtes. Une section sans rien à
 * dire n'apparaît pas — sauf la preuve, qui dit toujours où sont les captures.
 */
export function prBody(d: PrData): string {
  const s: string[] = []
  const request = summarizeRequest(d.request)
  if (request) s.push(`## Signalement\n\n${request}`)

  const cause = d.summary ? cleanSummary(d.summary) : d.spec ? d.spec.replace(/^#\s.*\n+/, '').trim() : ''
  if (cause) s.push(`## Cause et correctif\n\n${truncateLines(cause, 30)}`)

  const proof: string[] = []
  for (const t of d.tests) proof.push(`- ${t}`)
  for (const e of d.steps) {
    proof.push(`- ✓ ${e.n}. ${e.action}`)
    proof.push(`  - Attendu : ${e.expected}`)
    if (e.note.trim()) proof.push(`  - Vu : ${e.note.trim()}`)
  }
  proof.push(`- Captures dans l'atelier, ${d.ident}.`)
  s.push(`## Preuve\n\n${proof.join('\n')}`)

  // Toujours là : une PR dit ce qu'elle casserait chez ceux qui ont déjà le produit.
  s.push(`## Rétrocompatibilité\n\n${extractBackwardCompat(d.summary ?? '') ?? BACKWARD_COMPAT_PLACEHOLDER}`)

  if (d.rulings.length > 0)
    s.push(`## Décisions prises sans validation\n\n${d.rulings.map((r) => `- ${r}`).join('\n')}`)

  if (d.commits.length > 0) {
    const l = d.commits.slice(0, 10).map((c) => `- \`${c.short}\` ${c.subject}`)
    if (d.commits.length > 10) l.push(`- … et ${d.commits.length - 10} autres`)
    s.push(`## Commits\n\n${l.join('\n')}`)
  }

  s.push(`---\nAtelier : ${d.ident}`)
  return `${s.join('\n\n')}\n`
}

// ── Après ───────────────────────────────────────────────────────────────────

export type PrState = 'OPEN' | 'MERGED' | 'CLOSED'

/** L'état de la CI d'une PR : vide quand elle n'a aucun contrôle. */
export type PrCi = 'green' | 'red' | 'running' | ''

type CiCheck = { __typename?: string; status?: string; conclusion?: string | null; state?: string }

/**
 * La CI d'une PR, d'après les contrôles que GitHub en rend (`statusCheckRollup`) :
 * un échec l'emporte, puis ce qui tourne encore ; verte quand tout est passé.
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

/** Le numéro d'une PR, lu dans son URL (`…/pull/12`). */
export function prNumberFromUrl(url: string): number | null {
  const m = /\/pull\/(\d+)/.exec(url)
  return m ? Number(m[1]) : null
}

/** La dernière URL de PR que `gh pr create` a écrite. */
export function prUrlFromOutput(output: string): string | null {
  const l = [...output.matchAll(/https:\/\/\S+\/pull\/\d+/g)]
  return l.at(-1)?.[0] ?? null
}

/** Ce que l'erreur de `git push` ou de `gh` veut dire, en clair. */
export function plainError(step: 'remote' | 'push' | 'pr', raw: string): string {
  const b = raw.toLowerCase()
  if (step === 'remote') return 'Le dépôt n’a pas de dépôt distant « origin » : rien où pousser.'
  if (/not logged|auth login|authentication|gh_token|401/.test(b))
    return 'gh n’est pas connecté à GitHub : connecte-le dans Réglages › GitHub, puis recommence.'
  if (/enoent|command not found|spawn gh/.test(b) && step === 'pr')
    return 'gh n’est pas installé sur cette machine.'
  if (step === 'push') {
    if (/non-fast-forward|rejected|fetch first/.test(b))
      return 'GitHub refuse la branche : elle y a déjà des commits que le dossier de travail n’a pas. Rien n’a été écrasé.'
    if (/could not read from remote|permission denied|repository not found|403/.test(b))
      return 'Le dépôt distant refuse la connexion : droits ou accès réseau.'
  }
  if (step === 'pr' && /no commits between|has no commits/.test(b))
    return 'La branche n’a aucun commit d’avance sur la base : pas de PR possible.'
  const firstLine = raw.split('\n').map((l) => l.trim()).find((l) => l !== '') ?? ''
  return `${step === 'push' ? 'git push' : 'gh pr create'} a échoué : ${firstLine.slice(0, 200)}`
}

/** Une ligne à ajouter au CLAUDE.md : en puce, une seule ligne. */
export function lessonLine(lesson: string): string {
  return `- ${lesson.trim().replace(/^[-*]\s+/, '').replace(/\s*\n\s*/g, ' ')}`
}

/** Le CLAUDE.md avec la leçon au bout, sans doublon. */
export function addLesson(claudeMd: string, lesson: string): string {
  const line = lessonLine(lesson)
  if (claudeMd.split('\n').some((l) => l.trim() === line)) return claudeMd
  if (claudeMd.trim() === '') return `${line}\n`
  const t = claudeMd.replace(/\s*$/, '')
  // Au bout d'une liste, on la continue ; après un paragraphe, une ligne vide.
  const sep = /^\s*[-*]\s/.test(t.split('\n').at(-1) ?? '') ? '\n' : '\n\n'
  return `${t}${sep}${line}\n`
}
