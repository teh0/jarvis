import type { CiPR } from './pr'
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
export type TicketRow = {
  id: string
  /** le chemin du projet sur le disque */
  project: string
  slug: string
  type: TicketType
  title: string
  /**
   * Mis au propre ou non. Ce n'est pas la colonne du tableau : celle-ci se lit
   * sur des faits (`shared/gestion.ts`).
   */
  phase: TicketPhase
  /** le numéro de l'issue, une fois qu'elle existe — pas avant la PR */
  issue: number | null
  /** le numéro de la PR, une fois ouverte par l'atelier ; le ticket est alors livré */
  pr: number | null
  /** son lien sur GitHub, et le dernier état relu (OPEN, MERGED, CLOSED) ; absents d'une vieille base */
  pr_url?: string
  pr_state?: string
  /** la CI de la PR, relue avec elle : verte, rouge, en_cours, ou vide */
  pr_ci?: CiPR
  branch: string
  /** le dossier de travail isolé, vide tant qu'il n'existe pas */
  worktree: string
  /** le ticket lui-même, écrit par l'agent via le serveur MCP de l'atelier */
  body: string
  /** la demande d'origine, en attente d'une session qui la prenne */
  request: string
  /**
   * Hérité d'un détour : la boîte de fabrique a un temps gardé le ticket hors du
   * tableau jusqu'à validation. Elle ne fait plus que formuler la demande, donc
   * tout ticket créé est réel d'emblée. La colonne reste — une migration livrée
   * ne se modifie pas — et vaut 1 partout.
   */
  valid: number
  /** les cases à cocher du brouillon : cochées sur le total */
  criteria_done: number
  criteria_total: number
  /**
   * L'identifiant de la session Claude, imposé par l'atelier avant le
   * lancement. Il ouvre `claude --resume <id>` et nomme la transcription sous
   * ~/.claude/projects/<dossier>/<id>.jsonl.
   */
  session: string
  /** le nom de la fiche de workflow lancée sur le ticket, nul avant le lancement */
  workflow: string | null
  /** son numéro dans le projet, posé à la création : avec le préfixe du projet, « BAS-12 » */
  number: number | null
  /**
   * L'écran Figma du ticket (la frame de la feature), facultatif. Absent d'une
   * base qui n'a pas encore passé la migration.
   */
  figma?: string
  created_at: string
  updated_at: string
}

/**
 * Où en est la PRÉPARATION d'un ticket. Le flux n'a que deux temps : la mise au
 * propre (`brut`), puis le workflow de la fiche, qui décide seul de ses étapes
 * (décision 011). `pret` dit que la mise au propre est faite et que le workflow
 * peut partir ; ce que le workflow fait ensuite se lit dans sa progression, pas
 * ici.
 *
 * Les anciennes phases de l'atelier (plan, implement, review, deploy) ont été
 * ramenées à `pret` par une migration. Une valeur inconnue se lit comme `pret` :
 * seul `brut` veut dire quelque chose de particulier.
 */
export type TicketPhase = 'raw' | 'ready'

/** Ce qu'on fournit pour persist un ticket : le buffer est tenu par la base. */
export type TicketInput = Pick<
  TicketRow,
  'id' | 'project' | 'slug' | 'type' | 'title' | 'phase'
> &
  Partial<Pick<TicketRow, 'criteria_done' | 'criteria_total'>> & {
    /** false pour un ticket qui se fabrique encore dans sa boîte */
    valid?: boolean
  }

export type SettingRow = { key: string; value: string }

/**
 * La clé d'un terminal est « ticket:session », jamais le ticket seul.
 *
 * Un rôle est enregistré au premier lancement (`systemPrompt.snapshot`) : la
 * session de mise au propre restera une rédactrice de ticket pour toujours. Si
 * elle partageait sa clé avec le workflow, ouvrir le workflow rebrancherait sur
 * le terminal de la mise au propre resté vivant.
 */
export const termKey = (ticket: string, phase: SessionPhase): string => `${ticket}:${phase}`

/** Le ticket d'une clé de terminal. */
export const termTicket = (key: string): string => key.split(':')[0]

/** La session d'une clé de terminal. */
export const termPhase = (key: string): SessionPhase =>
  (key.split(':')[1] as SessionPhase) || MISE_AU_PROPRE

/** La session qui met la demande au propre, à la création du ticket. */
export const MISE_AU_PROPRE = 'cleanup' as const

/**
 * La session d'un WORKFLOW branché par sa fiche (décision 011) : une seule par
 * ticket, qui enchaîne toutes les étapes du workflow. Elle se range à côté de
 * la mise au propre, sous la clé « ticket:workflow », et en partage toute la
 * mécanique — terminal, hooks, questions, reprise.
 */
export const WORKFLOW = 'workflow' as const

/**
 * La session de DÉMO (décision 015) : une session neuve à chaque tentative,
 * qui n'a pas vu le code s'écrire, sous la clé « ticket:demo ». C'est la file
 * des démos qui l'ouvre, jamais l'écran : deux démos à la fois se battraient
 * pour le simulateur.
 */
export const DEMO = 'demo' as const

/**
 * Les sessions d'un ticket : sa mise au propre, son workflow, puis sa démo. La
 * colonne `session.phase` porte l'une ou l'autre ; les sessions des anciennes
 * phases restent en base, comme historique.
 */
export type SessionPhase = typeof MISE_AU_PROPRE | typeof WORKFLOW | typeof DEMO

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
  /** la session qui a posé la question */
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
