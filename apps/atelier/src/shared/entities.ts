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
/**
 * Les états d'un ticket, nommés par CE QUI PEUT SE PASSER ENSUITE.
 *
 * « Normalisation », « Plan », « Implémentation » nommaient un travail en cours,
 * et on ne savait jamais en regardant le tableau si la colonne contenait des
 * tickets qui travaillaient ou des tickets qui attendaient. « Prêt à planifier »
 * ne laisse aucun doute : il attend, et il attend ça.
 *
 * Un seul état fait exception, « brut », parce qu'il ne dure que quelques
 * secondes : le temps qu'un agent de fond mette la demande au propre.
 */
export type TicketPhase = 'brut' | 'plan' | 'implement' | 'review' | 'deploy'

/**
 * Les quatre états de gestion de projet — ceux du tableau. Ils ne sont jamais
 * stockés : chacun se lit sur un fait. Une colonne qui dépend de quelqu'un qui
 * pense à changer une étiquette finit toujours par mentir.
 */
/** Ce que la phase dit, en clair, dans une phrase. */
export const PHASES: Record<TicketPhase, string> = {
  brut: 'en cours de mise au propre',
  plan: 'prêt à planifier',
  implement: 'prêt à implémenter',
  review: 'prêt à relire',
  deploy: 'prêt à livrer',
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
  { id: 'brut', title: 'Brut', tint: '#A1A1AA' },
  { id: 'plan', title: 'Prêt à planifier', tint: '#6366F1' },
  { id: 'implement', title: 'Prêt à implémenter', tint: '#8B5CF6' },
  { id: 'review', title: 'Prêt à relire', tint: '#38BDF8' },
  { id: 'deploy', title: 'Prêt à livrer', tint: '#14B8A6' },
]

/** L'ordre des phases, d'où se déduisent l'avant et l'après. */
export const PHASE_ORDER: TicketPhase[] = ['brut', 'plan', 'implement', 'review', 'deploy']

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

/**
 * Le relevé d'une session : ce qu'elle a consommé, et ce dont elle s'est servie.
 *
 * Le coût est celui qu'aurait facturé l'API. Nos sessions passent par
 * l'abonnement, donc personne ne le paie : c'est une mesure de POIDS, pas une
 * facture, et la seule façon honnête de comparer deux phases entre elles.
 */
export type Analyse = {
  cout: number
  duree: number
  dureeOutils: number
  lignesAjoutees: number
  lignesRetirees: number
  modeles: {
    nom: string
    entree: number
    sortie: number
    reflexion: number
    cacheLu: number
    cacheEcrit: number
    cout: number
  }[]
  /** Combien de fois la session s'est fait résumer pour continuer ailleurs. */
  compactages: number
  sousAgents: number
  outils: { nom: string; serveur: string; appels: number; echecs: number }[]
  skills: { nom: string; appels: number }[]
  /** Les derniers gestes, du plus récent au plus ancien. */
  derniers: { nom: string; serveur: string; quoi: string; quand: string }[]
  /**
   * Où en est la fenêtre de contexte, lue sur le DERNIER tour de l'agent.
   *
   * C'est ce qui prédit le compactage, donc le moment où la session va oublier
   * quelque chose. Aucun autre chiffre ne dit ça.
   */
  contexte: { jetons: number; fenetre: number }
}

/**
 * Ce qu'un TICKET a consommé, toutes ses sessions réunies.
 *
 * Une session seule ne dit pas ce qu'un ticket coûte : il en traverse quatre, et
 * c'est leur somme qui se compare à un autre ticket. Le détail par phase reste
 * là-dessous, pour voir laquelle a pesé — c'est presque toujours
 * l'implémentation, et c'est bien de le vérifier plutôt que de le supposer.
 */
export type AnalyseTicket = {
  /** Toutes les phases additionnées. Nul si aucune session n'a tourné. */
  total: Analyse | null
  /** Une entrée par phase ayant tourné, dans l'ordre du flux. */
  phases: { phase: TicketPhase; sessions: number; releve: Analyse }[]
  /** Les serveurs MCP déclarés pour ce ticket, appelés ou non. */
  serveurs: string[]
}

/**
 * Un agent et ce qu'il fait, en ce moment.
 *
 * L'arbre d'une session : la session mère, les sous-agents qu'elle a lancés, et
 * ce que chacun est en train de faire. Il se lit en direct, pendant que ça
 * tourne — c'est ça son objet. Le panneau d'usage dit ce qui a été consommé ;
 * celui-ci dit QUI travaille, et à quoi.
 *
 * Tout vient des transcriptions. Claude Code écrit chaque sous-agent dans son
 * propre fichier, sous `<session>/subagents/`, avec un `.meta.json` qui porte
 * le `toolUseId` de l'appel qui l'a lancé. C'est ce lien qui donne l'arbre —
 * on ne le devine pas, il est écrit.
 */
export type Geste = {
  nom: string
  /** Le serveur MCP, vide pour un outil natif. */
  serveur: string
  /** De quoi ça parle, en quelques mots. */
  quoi: string
  quand: string
  /** Une skill invoquée, pas un outil comme les autres. */
  skill: boolean
  echec: boolean
}

export type Agent = {
  /** L'identifiant de l'appel qui l'a lancé. Vide pour la session mère. */
  cle: string
  /** Son type : « Explore », « general-purpose »… Vide pour la mère. */
  type: string
  /** Ce qu'on lui a demandé, tel que la mère l'a écrit. */
  quoi: string
  modele: string
  /** Travaille-t-il encore ? Vrai tant que son appel n'a pas rendu. */
  vivant: boolean
  debut: string
  /** Sa durée en millisecondes, si son appel a rendu. */
  duree: number
  /** Son dernier tour : ce qu'il avait en tête, et la taille de sa fenêtre. */
  jetons: number
  fenetre: number
  /** Ses gestes, du plus récent au plus ancien. */
  gestes: Geste[]
  /** Combien de gestes en tout — `gestes` n'en porte que les derniers. */
  total: number
  enfants: Agent[]
}
