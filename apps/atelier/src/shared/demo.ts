/**
 * La démo d'un ticket, et la fiche du projet qu'elle lit. Voir
 * docs/decisions/015-la-fin-dun-ticket.md et 012-une-fiche-par-projet.md.
 *
 * Tout ce qui se décide ici se décide sur des lignes de la base, sans rien
 * lancer : la file, l'issue d'une démo, la suite à lui donner, ce que le
 * ticket en dit. Le processus principal relève les faits et agit ; ces
 * fonctions tranchent, et elles se testent seules.
 */
import type { Progress } from './progression.js'

// ── La fiche projet ─────────────────────────────────────────────────────────

/**
 * Où l'on voit le résultat : le seul champ fixe de la fiche, parce que l'atelier
 * en a besoin lui-même pour ouvrir le bon panneau (décision 014). Le reste est
 * du texte libre, que l'IA lit.
 */
export const VIEWERS = ['ios-simulator', 'android-emulator', 'browser', 'terminal', 'none'] as const
export type Viewer = (typeof VIEWERS)[number]

export const VIEWER_NAMES: Record<Viewer, string> = {
  'ios-simulator': 'Simulateur iOS',
  'android-emulator': 'Émulateur Android',
  browser: 'Navigateur',
  terminal: 'Terminal',
  none: 'Aucun',
}

export type ProjectSheet = {
  /** le chemin du projet sur le disque */
  project: string
  /** vide tant que personne ne l'a dit */
  view: Viewer | ''
  /** comment lancer l'app, en texte libre */
  launch: string
  /** l'adresse à ouvrir quand on voit dans un navigateur ; facultative */
  url: string
  /** comment y entrer : compte de test, et OÙ trouver son secret — jamais le secret */
  sign_in: string
  /** comment vérifier que rien n'est cassé */
  verify: string
  /** ce qu'aucun agent ne fait, celui qui livre compris */
  guardrails: string
  /** comment ce projet part en prod : ce que fait l'agent seul, ce qu'il demande, quand c'est fini */
  release_process: string
  /** ce qui a été essayé avant d'enregistrer, et quand ; nul si jamais essayée */
  trial: string
  tried_at: string | null
  updated_at: string
}

/** Une modification acceptée d'un champ de la fiche. */
export type SheetHistoryEntry = {
  id: number
  project: string
  field: string
  value_before: string
  value_after: string
  /** qui l'a proposée : `main` (Theo, dans les réglages), `demo`, `livraison`… */
  source: string
  /** le ticket de la session qui l'a proposée, vide à la main */
  ticket: string
  reason: string
  at: string
}

/** Les champs qu'un agent peut proposer de changer : tout sauf l'essai. */
export const PROPOSABLE_FIELDS = ['view', 'launch', 'url', 'sign_in', 'verify', 'guardrails', 'release_process'] as const

/** Les champs de texte libre, dans l'ordre où l'écran et l'IA les lisent. */
export const SHEET_FIELDS: {
  id: 'launch' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'
  name: string
  help: string
}[] = [
  { id: 'launch', name: 'Lancer', help: 'La commande, l’appareil, l’environnement' },
  { id: 'sign_in', name: 'Entrer', help: 'Le compte de test, et où trouver son secret' },
  { id: 'verify', name: 'Vérifier', help: 'Ce qui prouve que rien n’est cassé' },
  {
    id: 'guardrails',
    name: 'Garde-fous',
    help: 'Ce qu’aucun agent ne fait, même celui qui livre. Rien qui puisse causer des soucis en prod. Si un seul agent a le droit, écris-le (« seule la livraison change la version »).',
  },
  {
    id: 'release_process',
    name: 'Livraison',
    help: 'Comment ce projet part en prod, partie par partie : ce que l’agent fait seul, ce qu’il te demande, quand c’est fini, le numéro de version et sa règle, le ton des notes de store.',
  },
]

/**
 * La règle de l'atelier, la même pour tous les projets : les garde-fous d'une
 * fiche s'y ajoutent, ils ne la remplacent pas.
 */
export const ATELIER_RULE =
  "Ne casse jamais le produit de ceux qui l'utilisent déjà : une app restée à une ancienne version, des données déjà en base, une API qu'un client appelle encore. Rien qui puisse causer des soucis en prod."

/** Les garde-fous qu'une session reçoit : la règle de l'atelier, puis ceux du projet. */
export function guardrailsRole(fromProject: string): string[] {
  return [
    '═══ GARDE-FOUS ═══',
    '',
    `Pour tous les projets : ${ATELIER_RULE}`,
    '',
    fromProject.trim()
      ? `Pour ce projet (fiche projet) : ${fromProject.trim()}`
      : "Ce projet n'a pas encore écrit de garde-fous dans sa fiche : dans le doute, demande avant de toucher à ce qui part en prod.",
  ]
}

/**
 * Un secret écrit en clair dans un champ de la fiche. La fiche dit OÙ le trouver
 * (« le mot de passe est dans .env.local, TEST_PASSWORD »), jamais le secret
 * lui-même. Le repérage est grossier exprès : il attrape « mot de passe : abcd1234 »,
 * pas une phrase qui parle d'un mot de passe.
 */
export function hasPlainSecret(text: string): boolean {
  const re = /\b(?:mot de passe|password|passwd|pwd|token|jeton|secret|api[_ -]?key|clé d'api)\b\s*(?:est|is|=|:)\s*["'`]?([^\s"'`]{6,})/gi
  // Un nom de variable (TEST_PASSWORD) dit où le trouver : ce n'est pas un secret.
  for (const m of text.matchAll(re)) if (!/^[A-Z0-9_]+$/.test(m[1])) return true
  return false
}

// ── La démo ─────────────────────────────────────────────────────────────────

/**
 * La vie d'une démo :
 * - `en_file` : elle attend son tour ;
 * - `en_cours` : sa session tourne ;
 * - `passee` : toutes ses étapes sont vérifiées ;
 * - `echec` : une étape au moins montre autre chose que l'attendu ;
 * - `bloquee` : une étape n'a pas pu être vérifiée (fiche incomplète,
 *   appareil indisponible), ou la session s'est arrêtée avant la fin ;
 * - `annulee` : le ticket a disparu, ou on l'a remplacée.
 */
export type DemoState = 'queued' | 'running' | 'passed' | 'failed' | 'blocked' | 'cancelled'

export type DemoStepStatus = 'todo' | 'ok' | 'failed' | 'blocked'

export type DemoRow = {
  id: number
  ticket: string
  /** 1, 2… : la même démo rejouée après un retour au code, ou relancée à la main */
  attempt: number
  state: DemoState
  /** plus grand passe devant : « Lancer la démo maintenant » */
  priority: number
  queued_at: string
  started_at: string | null
  ended_at: string | null
  /** la session de démo qui l'a faite */
  session: string
  /** pourquoi elle est bloquée, quand ce n'est pas une étape qui le dit */
  reason: string
  /** le retour au code : envoyé au workflow, puis repris par lui */
  feedback: '' | 'envoye' | 'repris'
  /** quand le plan de vérification a été écrit */
  planned_at: string | null
}

export type DemoStepRow = {
  id: number
  demo: number
  /** 1 à 6 */
  n: number
  action: string
  expected: string
  status: DemoStepStatus
  note: string
  /** quand l'étape a été rapportée */
  ended_at: string | null
  /** le chemin d'où la capture a été lue, pour la renvoyer au workflow */
  screenshot_path: string
  /** une capture est-elle en base ? */
  screenshot: boolean
}

/** Un plan de vérification tient en 3 à 6 étapes : assez pour le parcours, pas un cahier de recette. */
export const MIN_DEMO_STEPS = 3
export const MAX_DEMO_STEPS = 6

/** Les démos qui attendent leur tour, dans l'ordre où elles passeront. */
export function demoQueue(demos: DemoRow[]): DemoRow[] {
  return demos
    .filter((d) => d.state === 'queued')
    .sort((a, b) => b.priority - a.priority || a.queued_at.localeCompare(b.queued_at) || a.id - b.id)
}

/**
 * La démo à démarrer maintenant, s'il y en a une. Une seule tourne à la fois :
 * deux démos se battraient pour le simulateur, ou pour le port du serveur web.
 */
export function nextDemo(demos: DemoRow[]): DemoRow | null {
  if (demos.some((d) => d.state === 'running')) return null
  return demoQueue(demos)[0] ?? null
}

/**
 * Le rang d'un ticket dans la file, la démo en cours comptée : « 2e », c'est
 * « la prochaine ». Nul s'il n'y attend pas.
 */
export function queueRank(demos: DemoRow[], ticket: string): number | null {
  const i = demoQueue(demos).findIndex((d) => d.ticket === ticket)
  if (i === -1) return null
  return i + 1 + (demos.some((d) => d.state === 'running') ? 1 : 0)
}

/** « 1re », « 2e », « 3e ». */
export const ordinal = (n: number): string => (n === 1 ? '1re' : `${n}e`)

/**
 * L'issue d'une démo, une fois TOUTES ses étapes rapportées. Nulle avant, ou
 * sans plan. Une étape bloquée l'emporte sur un échec : on ne renvoie pas au
 * code une démo qui n'a pas pu tout vérifier, il faut d'abord quelqu'un.
 */
export function demoOutcome(steps: Pick<DemoStepRow, 'status'>[]): 'passed' | 'failed' | 'blocked' | null {
  if (steps.length === 0 || steps.some((e) => e.status === 'todo')) return null
  if (steps.some((e) => e.status === 'blocked')) return 'blocked'
  if (steps.some((e) => e.status === 'failed')) return 'failed'
  return 'passed'
}

/**
 * Ce qui suit une démo finie :
 * - passée → le ticket est à vérifier ;
 * - en échec → retour au code, UNE fois : si la démo d'avant avait déjà renvoyé
 *   au code, c'est toi qu'on attend ;
 * - bloquée → toi, directement.
 */
export function nextAfterDemo(
  i: 'passed' | 'failed' | 'blocked',
  alreadySentBack: boolean,
): 'a_verifier' | 'retour_code' | 't_attend' {
  if (i === 'passed') return 'a_verifier'
  if (i === 'failed' && !alreadySentBack) return 'retour_code'
  return 't_attend'
}

/**
 * Faut-il mettre une démo en file pour ce ticket, et laquelle ?
 *
 * - `eligible` : le ticket a droit à sa démo automatique (son workflow est né
 *   après la démo, ou il en a déjà eu une) ;
 * - `workflowFini` : le workflow a fini son travail — même condition que
 *   « à vérifier » avant la démo ;
 * - `derniere` : la dernière démo du ticket.
 *
 * Une première démo part quand le code est fini ; la suivante, quand le
 * workflow a REPRIS après un retour au code puis fini de nouveau. Rend la
 * tentative à mettre en file, ou nul.
 */
export function shouldQueue(d: {
  eligible: boolean
  workflowDone: boolean
  latest: Pick<DemoRow, 'state' | 'feedback' | 'attempt'> | null
}): number | null {
  if (!d.eligible || !d.workflowDone) return null
  if (!d.latest) return 1
  if (d.latest.state === 'failed' && d.latest.feedback === 'repris') return d.latest.attempt + 1
  return null
}

/**
 * Ce que l'état de gestion d'un ticket doit savoir de sa démo :
 * - `aucune` : pas de démo, et pas de démo à venir (un ticket d'avant) ;
 * - `a_venir` : le code est fini, la démo entre en file au prochain passage ;
 * - `en_file`, `en_cours` : elle attend ou elle tourne ;
 * - `au_repos` : sa session tourne mais a rendu la main sans tout rapporter ;
 * - `retour_code` : l'échec est reparti au workflow, qui corrige ;
 * - `passee` : la preuve est là ;
 * - `t_attend` : bloquée, ou en échec une seconde fois.
 */
export type TicketDemoState =
  | 'aucune'
  | 'a_venir'
  | 'en_file'
  | 'en_cours'
  | 'au_repos'
  | 'retour_code'
  | 'passee'
  | 't_attend'

export type DemoFacts = {
  state: TicketDemoState
  /** le rang dans la file, démo en cours comptée */
  queueRank: number | null
  /** étapes rapportées, sur le plan */
  done: number
  total: number
  /** l'étape ratée ou bloquée, pour le dire */
  step: Pick<DemoStepRow, 'n' | 'action' | 'expected' | 'note' | 'status'> | null
  /** pourquoi c'est bloqué quand aucune étape ne le dit */
  reason: string
}

/**
 * Les faits de démo d'un ticket, tirés de ses lignes en base.
 *
 * `precedenteRenvoyee` : la démo d'avant la dernière a-t-elle renvoyé au code ?
 * Un échec qui suit un retour n'y retourne pas.
 */
export function demoFacts(d: {
  latest: DemoRow | null
  steps: DemoStepRow[]
  queueRank: number | null
  shouldQueue: boolean
  /** la session de démo vit, a déjà répondu, et ne répond plus */
  idle: boolean
  previousSentBack: boolean
}): DemoFacts {
  const done = d.steps.filter((e) => e.status !== 'todo').length
  const total = d.steps.length
  const base = { queueRank: d.queueRank, done: done, total, step: null, reason: '' }
  const failedStep =
    d.steps.find((e) => e.status === 'blocked') ?? d.steps.find((e) => e.status === 'failed') ?? null
  const step = failedStep
    ? { n: failedStep.n, action: failedStep.action, expected: failedStep.expected, note: failedStep.note, status: failedStep.status }
    : null
  if (d.shouldQueue) return { ...base, state: 'a_venir' }
  const x = d.latest
  if (!x || x.state === 'cancelled') return { ...base, state: 'aucune' }
  switch (x.state) {
    case 'queued':
      return { ...base, state: 'en_file' }
    case 'running':
      return { ...base, state: d.idle ? 'au_repos' : 'en_cours' }
    case 'passed':
      return { ...base, state: 'passee' }
    case 'blocked':
      return { ...base, state: 't_attend', step: step, reason: x.reason }
    case 'failed':
      // Renvoyé au code : le workflow corrige, la démo repartira seule.
      if (x.feedback !== '') return { ...base, state: 'retour_code', step: step }
      return { ...base, state: nextAfterDemo('failed', d.previousSentBack) === 'retour_code' ? 'retour_code' : 't_attend', step: step }
  }
  return { ...base, state: 'aucune' }
}

/**
 * La progression que la carte affiche pendant la démo : « démo · en file, 2e »,
 * « démo 3/5 ». Nulle quand la démo n'a rien à dire de plus que le workflow
 * (pas de démo, ou retour au code : c'est alors le workflow qui avance).
 */
export function demoProgress(f: DemoFacts): Progress | null {
  const p = (label: string): Progress => ({ stage: 'demo', done: f.done, total: f.total, label: label })
  switch (f.state) {
    case 'a_venir':
      return p('démo · en file')
    case 'en_file':
      return p(f.queueRank ? `démo · en file, ${ordinal(f.queueRank)}` : 'démo · en file')
    case 'en_cours':
    case 'au_repos':
    case 'passee':
      return p(f.total > 0 ? `démo ${f.done}/${f.total}` : 'démo')
    case 't_attend':
      return p(f.step ? `démo · étape ${f.step.n} ${f.step.status === 'blocked' ? 'bloquée' : 'ratée'}` : 'démo · bloquée')
    default:
      return null
  }
}

/**
 * La durée de chaque étape : de la fin de la précédente (ou du plan) à sa
 * propre fin. Nulle tant qu'elle n'est pas rapportée.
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

/**
 * Le message qui renvoie un échec au workflow. Il dit l'étape, l'attendu, ce
 * qui a été vu, et où est la capture — la session du workflow peut la lire, le
 * dossier du ticket lui est ouvert.
 */
export function feedbackMessage(attempt: number, steps: DemoStepRow[]): string {
  const failedSteps = steps.filter((e) => e.status === 'failed')
  return [
    `La démo du ticket a échoué (tentative ${attempt}). Une session neuve a rejoué le parcours`,
    "et n'a pas vu ce qui était attendu. Corrige, vérifie par les tests, committe, puis arrête-toi",
    "comme la première fois : l'atelier rejouera la démo tout seul.",
    '',
    ...failedSteps.flatMap((e) => [
      `Étape ${e.n} — ${e.action}`,
      `Attendu : ${e.expected}`,
      `Constaté : ${e.note || '(pas de note)'}`,
      ...(e.screenshot_path ? [`Capture : ${e.screenshot_path}`] : []),
      '',
    ]),
  ]
    .join('\n')
    .trim()
}
