/**
 * Les rows de la base, déclarées une fois.
 *
 * Elles vivent ici plutôt que dans `main/base.ts` parce que plusieurs
 * traversent le pont vers l'interface. Et surtout : tant qu'un type était
 * écrit en `as { … }` à chaque requête, c'était une promesse et non une
 * vérification — renommer une column ne faisait rien dire à TypeScript, ça
 * cassait à l'exécution.
 */
import type { TicketType } from './templates.js'

/** Un project déclaré par l'utilisateur. Juste l'identité : le buffer est relu sur le disque. */
export type ProjectRow = {
  path: string
  slug: string
  name: string
  ajoute_le: string
}

/** Un relevé des connexions, pour l'historique. */
export type SurveyRow = {
  id: number
  fait_le: string
  projects: number
  servers: number
  en_clair: number
}

/**
 * Un ticket, du jour de sa capture à sa pull request. Il naît dans l'atelier
 * et n'arrive sur GitHub qu'à la fin, comme trace.
 */
/**
 * La taille d'une demande, et donc le chemin qu'elle prend.
 *
 * Un `null` mal placé et la refonte d'un sous-système passaient par les quatre
 * mêmes phases. Le plan d'un ticket d'une ligne coûtait une fenêtre entière pour
 * dire « change cette ligne ».
 */
export type Calibre = 'petit' | 'moyen' | 'gros'

export const CALIBRES: Record<Calibre, { titre: string; dit: string }> = {
  petit: {
    titre: 'Petit',
    dit: "un comportement déjà là qu'on corrige ou qu'on règle, sans choix de conception ouvert. Pas de découpe : on écrit le ticket et on implémente.",
  },
  moyen: {
    titre: 'Moyen',
    dit: "un ajout cadré sur du code qui existe. Ticket, puis une découpe courte — deux ou trois étapes.",
  },
  gros: {
    titre: 'Gros',
    dit: "un sous-système neuf, ou un changement qui déplace des frontières. Le chemin complet.",
  },
}

export type TicketRow = {
  id: string
  /** le chemin du projet sur le disque */
  project: string
  slug: string
  type: TicketType
  title: string
  /**
   * La phase. C'est le SEUL état d'un ticket : le tableau n'a plus de colonnes
   * à lui, ses colonnes SONT les phases. Voir `BOARD`.
   */
  phase: TicketPhase
  /** le numéro de l'issue, une fois qu'elle existe — pas avant la PR */
  issue: number | null
  pr: number | null
  branch: string
  /** le dossier de travail isolé, vide tant qu'il n'existe pas */
  worktree: string
  /**
   * La taille de la demande, posée à la normalisation : 'petit', 'moyen' ou
   * 'gros'. Elle décide du chemin — un petit ticket saute la découpe. Vide tant
   * qu'elle n'a pas été posée.
   */
  calibre: Calibre | ''
  /** le ticket lui-même, écrit par l'agent via le serveur MCP de l'atelier */
  body: string
  /** le plan, écrit par la phase de découpe */
  plan: string
  /** la demande d'origine, en attente d'une session qui la prenne */
  demande: string
  /**
   * Hérité d'un détour : la boîte de fabrique a un temps gardé le ticket hors du
   * tableau jusqu'à validation. Elle ne fait plus que formuler la demande, donc
   * tout ticket créé est réel d'emblée. La colonne reste — une migration livrée
   * ne se modifie pas — et vaut 1 partout.
   */
  valide: number
  /** les cases à cocher du brouillon : cochées sur le total */
  criteria_done: number
  criteria_total: number
  /**
   * L'identifiant de la session Claude, imposé par l'atelier avant le
   * lancement. Il ouvre `claude --resume <id>` et nomme la transcription sous
   * ~/.claude/projects/<dossier>/<id>.jsonl.
   */
  session: string
  created_at: string
  updated_at: string
}

/**
 * Les phases de la vie d'un ticket. Chacune a sa session, parce qu'on ne
 * réinstruit pas une session reprise : son rôle est enregistré au lancement.
 */
export type TicketPhase = 'normalize' | 'plan' | 'implement' | 'review' | 'done'

/**
 * Les quatre états de gestion de projet — ceux du tableau. Ils ne sont jamais
 * stockés : chacun se lit sur un fait. Une colonne qui dépend de quelqu'un qui
 * pense à changer une étiquette finit toujours par mentir.
 */
/** Ce que la phase dit, en clair, dans une phrase. */
export const PHASES: Record<TicketPhase, string> = {
  normalize: 'en cours de rédaction',
  plan: 'en cours de découpe',
  implement: 'en implémentation',
  review: 'en relecture',
  done: 'fini',
}

/**
 * Les colonnes du tableau SONT les phases.
 *
 * Il y avait deux modèles d'état : la phase du traitement et une colonne de
 * gestion (à faire / en cours / à relire / fait) qu'on en déduisait. Deux
 * vocabulaires pour une même réalité — on ne pouvait ni voir la phase depuis le
 * tableau, ni l'y changer, et le bouton qui la faisait avancer changeait de nom
 * selon l'endroit. C'est ce qui rendait tout laborieux.
 *
 * Un seul modèle : où est la carte EST où en est le ticket.
 *
 * L'ambre ne figure pas ici. Elle garde son seul rôle dans tout l'atelier : ce
 * qui attend une décision de toi.
 */
export const BOARD: { id: TicketPhase; title: string; tint: string }[] = [
  { id: 'normalize', title: 'Normalisation', tint: '#A1A1AA' },
  { id: 'plan', title: 'Plan', tint: '#6366F1' },
  { id: 'implement', title: 'Implémentation', tint: '#8B5CF6' },
  { id: 'review', title: 'Relecture', tint: '#38BDF8' },
  { id: 'done', title: 'Fait', tint: '#14B8A6' },
]

/** L'ordre des phases, d'où se déduisent l'avant et l'après. */
export const PHASE_ORDER: TicketPhase[] = ['normalize', 'plan', 'implement', 'review', 'done']

/**
 * Les phases du suivi. La normalisation en fait partie : un ticket validé peut y
 * REVENIR pour être réécrit, et sa session se rouvre comme les autres.
 *
 * Ce qui a changé, c'est qu'on n'y entre plus par là — la première rédaction se
 * fait dans la boîte de fabrique, avant que le ticket existe.
 */
export const PHASES_SUIVI: TicketPhase[] = PHASE_ORDER


/** La phase d'après, ou null si on est au bout. */
export function nextPhase(p: TicketPhase): TicketPhase | null {
  const i = PHASE_ORDER.indexOf(p)
  return i >= 0 && i < PHASE_ORDER.length - 1 ? PHASE_ORDER[i + 1] : null
}

/** La phase d'avant, ou null si on est au début. Avancer n'est pas irréversible. */
export function previousPhase(p: TicketPhase): TicketPhase | null {
  const i = PHASE_ORDER.indexOf(p)
  return i > 0 ? PHASE_ORDER[i - 1] : null
}

/** Ce qu'on fournit pour persist un ticket : le buffer est tenu par la base. */
export type TicketInput = Pick<
  TicketRow,
  'id' | 'project' | 'slug' | 'type' | 'title' | 'phase'
> &
  Partial<Pick<TicketRow, 'criteria_done' | 'criteria_total'>> & {
    /** false pour un ticket qui se fabrique encore dans sa boîte */
    valide?: boolean
  }

export type SettingRow = { key: string; value: string }

/**
 * La clé d'un terminal est « ticket:phase », jamais le ticket seul.
 *
 * Un rôle est enregistré au premier lancement (`systemPrompt.snapshot`) : la
 * session de normalisation restera une rédactrice de ticket pour toujours. Si
 * deux phases partageaient une clé, rouvrir un ticket passé au plan rebrancherait
 * sur le terminal de la normalisation resté vivant — on verrait son ancienne
 * conversation, et le rond tournerait pour un travail qui n'a plus lieu.
 */
export const termKey = (ticket: string, phase: TicketPhase): string => `${ticket}:${phase}`

/** Le ticket d'une clé de terminal. */
export const termTicket = (key: string): string => key.split(':')[0]

/** La phase d'une clé de terminal. */
export const termPhase = (key: string): TicketPhase =>
  (key.split(':')[1] as TicketPhase) || 'normalize'

/**
 * Un terminal LIBRE : un shell ordinaire dans le worktree du ticket.
 *
 * Dès qu'un ticket a son propre dossier, on veut y lancer des choses à la main —
 * une installation, un test, un coup d'œil au git. Sans ça il faut ouvrir un
 * terminal ailleurs et retrouver le chemin soi-même.
 *
 * Ils partagent la mécanique des sessions — même pseudo-terminal, même miroir,
 * même rebranchement — mais aucune session de Claude : pas de rôle, pas de ligne
 * en base, rien à reprendre.
 */
export const shellKey = (ticket: string, n: number): string => `${ticket}:shell${n}`
export const isShell = (key: string): boolean => key.split(':')[1]?.startsWith('shell') === true


/**
 * Une question posée par l'agent, interceptée avant le terminal.
 *
 * C'est la forme exacte de `tool_input` d'`AskUserQuestion`, telle que le hook
 * la reçoit. On ne la retraduit pas : ce que l'agent a demandé est ce que
 * l'écran affiche.
 */
export type Ask = {
  qid: string
  /** la session qui a posé la question — donc la phase à qui elle appartient */
  session: string
  questions: {
    /** la question SEULE, une phrase interrogative */
    question: string
    /** ce qu'il faut savoir pour trancher, en Markdown. Facultatif. */
    contexte?: string
    header: string
    multiSelect?: boolean
    options: { label: string; description?: string }[]
  }[]
}


/**
 * Un tour de conversation, tiré de la transcription qu'écrit Claude Code.
 *
 * Le terminal montre ce qui s'affiche ; ceci montre ce qui s'est DIT. Les gestes
 * de l'agent y tiennent en une ligne — « a lu recipe-form.tsx » — là où le
 * terminal déroule la sortie entière.
 */
export type Tour =
  | { quoi: 'humain'; texte: string; quand: string }
  | { quoi: 'agent'; texte: string; quand: string }
  /** Ce que l'agent s'est dit à lui-même. Replié par défaut : c'est du contexte,
   *  pas de la conversation, mais le cacher tout à fait rend ses choix opaques. */
  | { quoi: 'pensee'; texte: string; quand: string }
  | {
      quoi: 'outil'
      nom: string
      /** Le serveur MCP d'où vient l'outil. Vide pour les outils natifs. */
      serveur: string
      resume: string
      /** Ce que l'outil a RENDU, pour qui veut vérifier sans ouvrir le terminal. */
      detail: string
      echec: boolean
      quand: string
    }
