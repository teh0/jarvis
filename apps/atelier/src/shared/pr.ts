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
  portee: string
}

const RE_CODE = /^:[a-z0-9_+-]+:\s*/
// Un pictogramme en tête : on ne nomme pas une plage, on demande à Unicode.
const RE_EMOJI = /^\p{Extended_Pictographic}️?\s*/u
const RE_CONV = /^(feat|fix|docs|style|refactor|perf|test|tests|build|ci|chore|revert)(\(([^)]+)\))?!?:\s/

/** Le sujet sans son gitmoji. */
const sansGitmoji = (s: string): string => s.replace(RE_CODE, '').replace(RE_EMOJI, '')

/**
 * Lit la convention dans les sujets de commits de la base, les plus récents
 * d'abord. Une forme compte si elle tient au moins la moitié des sujets : un
 * commit de fusion ou deux n'en font pas une autre.
 */
export function detecterConvention(sujets: string[]): Convention {
  const l = sujets.map((s) => s.trim()).filter((s) => s !== '' && !/^Merge /.test(s))
  if (l.length === 0) return { gitmoji: '', conventional: false, portee: '' }
  const moitie = (n: number): boolean => n * 2 >= l.length
  const codes = l.filter((s) => RE_CODE.test(s)).length
  const emojis = l.filter((s) => RE_EMOJI.test(s)).length
  const conv = l.map((s) => RE_CONV.exec(sansGitmoji(s))).filter((m) => m !== null)
  const portees = new Map<string, number>()
  for (const m of conv) if (m[3]) portees.set(m[3], (portees.get(m[3]) ?? 0) + 1)
  const portee = [...portees.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  return {
    gitmoji: moitie(codes + emojis) ? (codes >= emojis ? 'code' : 'emoji') : '',
    conventional: moitie(conv.length),
    portee,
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
export function titrePR(d: {
  titre: string
  type: 'bug' | 'feature'
  convention: Convention
  /** les sujets des commits de la branche, pour leur portée */
  commitsBranche?: string[]
}): string {
  let t = d.titre.trim().replace(/\s+/g, ' ').replace(/\.$/, '')
  const c = d.convention
  if (!c.conventional && !c.gitmoji) return t
  if (c.conventional) {
    const propre = detecterConvention(d.commitsBranche ?? []).portee
    const portee = propre || c.portee
    // « Le panier se vide » → « le panier se vide », mais « API … » reste.
    if (/^\p{Lu}\p{Ll}/u.test(t)) t = t[0].toLowerCase() + t.slice(1)
    t = `${d.type === 'bug' ? 'fix' : 'feat'}${portee ? `(${portee})` : ''}: ${t}`
  }
  if (c.gitmoji) t = `${GITMOJI[d.type][c.gitmoji]} ${t}`
  return t
}

// ── Ce qu'on extrait des textes du workflow ─────────────────────────────────

/** Les décisions prises sans toi : les lignes `Ruling:` du journal, sans doublon. */
export function extraireRulings(journal: string): string[] {
  const out: string[] = []
  for (const l of journal.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?Ruling(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/.exec(l)
    const r = m?.[1].trim()
    if (r && !out.includes(r)) out.push(r)
  }
  return out
}

/** La leçon proposée : la DERNIÈRE ligne `Leçon:` d'un texte, nulle s'il n'y en a pas. */
export function extraireLecon(texte: string): string | null {
  let lecon: string | null = null
  for (const l of texte.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?Le[çc]on(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) lecon = m[1].trim()
  }
  return lecon
}

/**
 * La ligne « Rétrocompatibilité : » du résumé : ce qui casserait pour une
 * version déjà installée, ou « rien ne casse ». La dernière gagne ; nulle s'il
 * n'y en a pas.
 */
export function extraireRetrocompat(texte: string): string | null {
  let r: string | null = null
  for (const l of texte.split('\n')) {
    const m = /^\s*(?:[-*]\s+)?(?:\*\*)?R[ée]trocompatibilit[ée](?:\*\*)?\s*:\s*(?:\*\*)?\s*(.+)$/i.exec(l)
    if (m?.[1].trim()) r = m[1].trim()
  }
  return r
}

/** Ce qu'on écrit quand l'agent n'a rien dit : une invite, que le dialogue refuse. */
const INVITE_RETROCOMPAT =
  '_À écrire : « rien ne casse », ou ce qui casserait pour une version déjà installée et comment c’est évité._'

/**
 * Le texte de la section « Rétrocompatibilité » d'un corps de PR, vide si elle
 * manque ou ne contient que l'invite. Le dialogue n'ouvre pas une PR sans lui.
 */
export function retrocompatDe(corps: string): string {
  const m = /^##\s*R[ée]trocompatibilit[ée]\s*$([\s\S]*?)(?=^##\s|^---\s*$|(?![\s\S]))/im.exec(corps)
  const t = (m?.[1] ?? '').trim()
  return t.startsWith('_À écrire') ? '' : t
}

/**
 * Le résumé final, débarrassé de ce que le corps dit ailleurs : la leçon (elle
 * a sa case), et la liste des rulings (elle a sa section).
 */
export function nettoyerResume(texte: string): string {
  const lignes = texte.split('\n')
  const out: string[] = []
  let dansRulings = false
  for (const l of lignes) {
    if (/^\s*(?:#+\s*|\*\*)?Rulings?\b.*(made|prises?|I made)/i.test(l)) {
      dansRulings = true
      continue
    }
    if (dansRulings) {
      if (l.trim() === '' || /^\s*([-*]|\d+\.)\s/.test(l)) continue
      dansRulings = false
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
export function resumerDemande(corps: string, maxLignes = 6, maxCar = 700): string {
  const lignes = corps
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<img[^>]*>/gi, '')
    .split('\n')
    .map((l) => l.trimEnd())
  const out: string[] = []
  let n = 0
  for (const l of lignes) {
    if (out.length >= maxLignes) break
    if (l.trim() === '' && (out.length === 0 || out.at(-1) === '')) continue
    // Le titre du ticket est déjà celui de la PR.
    if (/^#\s/.test(l)) continue
    if (n + l.length > maxCar) {
      const reste = maxCar - n
      if (reste > 40) out.push(`${l.slice(0, reste).replace(/\s+\S*$/, '')}…`)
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
export function extraireTests(textes: string[], max = 3): string[] {
  const out: string[] = []
  const re = /\btests?\b.*\b(pass(?:ed|ent|e|ing)?|ok|vert|green|réussi|échou\w*|fail(?:ed|ing)?)\b|\b\d+\s+(passed|failed|passent)\b/i
  for (const t of textes)
    for (const l of t.split('\n')) {
      const s = l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim()
      if (s.length < 6 || s.length > 200 || !re.test(s) || out.includes(s)) continue
      out.push(s)
      if (out.length >= max) return out
    }
  return out
}

// ── Le corps ────────────────────────────────────────────────────────────────

export type EtapePreuve = { n: number; action: string; attendu: string; note: string }

export type DonneesPR = {
  /** « BAS-1 » */
  ident: string
  /** le corps du ticket en base : la demande mise au propre */
  demande: string
  /** le résumé final de la session du workflow, s'il existe */
  resume: string | null
  /** la spec en base, quand il n'y a pas de résumé */
  spec: string | null
  tests: string[]
  /** les étapes de la démo passée, toutes vérifiées */
  etapes: EtapePreuve[]
  rulings: string[]
  /** les commits de la branche, du plus récent au plus ancien */
  commits: { court: string; sujet: string }[]
}

/** Un texte trop long se coupe à une limite de ligne, et le dit. */
function borner(t: string, maxLignes: number): string {
  const l = t.split('\n')
  if (l.length <= maxLignes) return t
  return `${l.slice(0, maxLignes).join('\n').trimEnd()}\n\n(…coupé ; le reste est dans l'atelier.)`
}

/**
 * Le corps de la PR, en Markdown, sections courtes. Une section sans rien à
 * dire n'apparaît pas — sauf la preuve, qui dit toujours où sont les captures.
 */
export function corpsPR(d: DonneesPR): string {
  const s: string[] = []
  const demande = resumerDemande(d.demande)
  if (demande) s.push(`## Signalement\n\n${demande}`)

  const cause = d.resume ? nettoyerResume(d.resume) : d.spec ? d.spec.replace(/^#\s.*\n+/, '').trim() : ''
  if (cause) s.push(`## Cause et correctif\n\n${borner(cause, 30)}`)

  const preuve: string[] = []
  for (const t of d.tests) preuve.push(`- ${t}`)
  for (const e of d.etapes) {
    preuve.push(`- ✓ ${e.n}. ${e.action}`)
    preuve.push(`  - Attendu : ${e.attendu}`)
    if (e.note.trim()) preuve.push(`  - Vu : ${e.note.trim()}`)
  }
  preuve.push(`- Captures dans l'atelier, ${d.ident}.`)
  s.push(`## Preuve\n\n${preuve.join('\n')}`)

  // Toujours là : une PR dit ce qu'elle casserait chez ceux qui ont déjà le produit.
  s.push(`## Rétrocompatibilité\n\n${extraireRetrocompat(d.resume ?? '') ?? INVITE_RETROCOMPAT}`)

  if (d.rulings.length > 0)
    s.push(`## Décisions prises sans validation\n\n${d.rulings.map((r) => `- ${r}`).join('\n')}`)

  if (d.commits.length > 0) {
    const l = d.commits.slice(0, 10).map((c) => `- \`${c.court}\` ${c.sujet}`)
    if (d.commits.length > 10) l.push(`- … et ${d.commits.length - 10} autres`)
    s.push(`## Commits\n\n${l.join('\n')}`)
  }

  s.push(`---\nAtelier : ${d.ident}`)
  return `${s.join('\n\n')}\n`
}

// ── Après ───────────────────────────────────────────────────────────────────

export type EtatPR = 'OPEN' | 'MERGED' | 'CLOSED'

/** L'état de la CI d'une PR : vide quand elle n'a aucun contrôle. */
export type CiPR = 'verte' | 'rouge' | 'en_cours' | ''

type Controle = { __typename?: string; status?: string; conclusion?: string | null; state?: string }

/**
 * La CI d'une PR, d'après les contrôles que GitHub en rend (`statusCheckRollup`) :
 * un échec l'emporte, puis ce qui tourne encore ; verte quand tout est passé.
 */
export function ciDe(controles: Controle[] | undefined): CiPR {
  if (!controles || controles.length === 0) return ''
  const ECHECS = ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE']
  const issue = (c: Controle): 'rouge' | 'en_cours' | 'verte' => {
    const v = (c.__typename === 'StatusContext' ? c.state : c.status === 'COMPLETED' ? c.conclusion : 'PENDING') ?? 'PENDING'
    if (ECHECS.includes(v)) return 'rouge'
    if (['PENDING', 'EXPECTED', 'QUEUED', 'IN_PROGRESS', 'WAITING', 'REQUESTED'].includes(v)) return 'en_cours'
    return 'verte'
  }
  const l = controles.map(issue)
  return l.includes('rouge') ? 'rouge' : l.includes('en_cours') ? 'en_cours' : 'verte'
}

/** Le numéro d'une PR, lu dans son URL (`…/pull/12`). */
export function numeroDeLien(url: string): number | null {
  const m = /\/pull\/(\d+)/.exec(url)
  return m ? Number(m[1]) : null
}

/** La dernière URL de PR que `gh pr create` a écrite. */
export function lienDansSortie(sortie: string): string | null {
  const l = [...sortie.matchAll(/https:\/\/\S+\/pull\/\d+/g)]
  return l.at(-1)?.[0] ?? null
}

/** Ce que l'erreur de `git push` ou de `gh` veut dire, en clair. */
export function erreurEnClair(etape: 'remote' | 'push' | 'pr', brut: string): string {
  const b = brut.toLowerCase()
  if (etape === 'remote') return 'Le dépôt n’a pas de dépôt distant « origin » : rien où pousser.'
  if (/not logged|auth login|authentication|gh_token|401/.test(b))
    return 'gh n’est pas connecté à GitHub : connecte-le dans Réglages › GitHub, puis recommence.'
  if (/enoent|command not found|spawn gh/.test(b) && etape === 'pr')
    return 'gh n’est pas installé sur cette machine.'
  if (etape === 'push') {
    if (/non-fast-forward|rejected|fetch first/.test(b))
      return 'GitHub refuse la branche : elle y a déjà des commits que le dossier de travail n’a pas. Rien n’a été écrasé.'
    if (/could not read from remote|permission denied|repository not found|403/.test(b))
      return 'Le dépôt distant refuse la connexion : droits ou accès réseau.'
  }
  if (etape === 'pr' && /no commits between|has no commits/.test(b))
    return 'La branche n’a aucun commit d’avance sur la base : pas de PR possible.'
  const premiere = brut.split('\n').map((l) => l.trim()).find((l) => l !== '') ?? ''
  return `${etape === 'push' ? 'git push' : 'gh pr create'} a échoué : ${premiere.slice(0, 200)}`
}

/** Une ligne à ajouter au CLAUDE.md : en puce, une seule ligne. */
export function ligneDeLecon(lecon: string): string {
  return `- ${lecon.trim().replace(/^[-*]\s+/, '').replace(/\s*\n\s*/g, ' ')}`
}

/** Le CLAUDE.md avec la leçon au bout, sans doublon. */
export function ajouterLecon(claudeMd: string, lecon: string): string {
  const ligne = ligneDeLecon(lecon)
  if (claudeMd.split('\n').some((l) => l.trim() === ligne)) return claudeMd
  if (claudeMd.trim() === '') return `${ligne}\n`
  const t = claudeMd.replace(/\s*$/, '')
  // Au bout d'une liste, on la continue ; après un paragraphe, une ligne vide.
  const sep = /^\s*[-*]\s/.test(t.split('\n').at(-1) ?? '') ? '\n' : '\n\n'
  return `${t}${sep}${ligne}\n`
}
