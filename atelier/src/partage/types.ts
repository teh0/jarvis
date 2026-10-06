/**
 * Le contrat entre le processus principal et le rendu.
 * Tout ce qui traverse le pont passe par ici, et rien d'autre.
 */

export type Serveur = {
  nom: string
  /** 'projet' = .mcp.json du dépôt · 'locale'/'utilisateur' = ~/.claude.json */
  portee: 'projet' | 'locale' | 'utilisateur'
  /** le .mcp.json est-il suivi par git, donc partagé avec l'équipe ? */
  commite: boolean | null
  /** d'où vient l'identifiant, s'il y en a un */
  secret: 'aucun' | 'variable' | 'en-dur' | 'argv'
}

export type ProjetConnexions = {
  nom: string
  chemin: string
  serveurs: Serveur[]
}

export type Inventaire = {
  projets: ProjetConnexions[]
  releveLe: string
}

/** Un relevé, plus ce que la base sait du précédent. */
export type Releve = Inventaire & {
  enClairAvant: number | null
  enClairApres: number
}

export type EtatGit = {
  branche: string
  /** fichiers modifiés ou non suivis */
  sale: number
  devant: number
  derriere: number
}

export type Perimetre = {
  /** relatif au dépôt, '.' pour la racine */
  chemin: string
  stack: string
  skill: string
  /** le fichier qui a produit ce verdict — on ne devine rien */
  preuve: string
  /** une bibliothèque n'a pas de point d'entrée : un ticket la touche, il ne la vise pas */
  bibliotheque: boolean
  /** le skill est-il réellement posé sur cette machine ? on ne promet pas un outil absent */
  skillInstalle: boolean
}

export type Projet = {
  nom: string
  chemin: string
  slug: string
  git: EtatGit
  perimetres: Perimetre[]
  monorepo: boolean
}

export type Colonne = 'a-trier' | 'infos' | 'pour-agent' | 'en-revue' | 'pour-toi'

/** Une issue GitHub, lue telle quelle. Rien n'est inventé ici. */
export type Ticket = {
  numero: number
  titre: string
  slug: string
  projet: string
  url: string
  majLe: string
  labels: string[]
  /**
   * Un chantier : la demande devenue spec, qui porte des tranches. Ce n'est pas
   * une unité de travail, c'est leur contenant. Reconnu au préfixe « Spec : »
   * posé par to-spec, ou au simple fait que des tickets le déclarent en parent.
   */
  chantier: boolean
  /** le chantier dont ce ticket est une tranche, tel qu'écrit dans « ## Parent » */
  parent: number | null
  /** les tickets qui doivent passer avant, tels qu'écrits dans « ## Blocked by » */
  bloquePar: number[]
  /** au moins un de ces tickets est encore ouvert : celui-ci ne peut pas démarrer */
  bloque: boolean
  /**
   * Une tranche déjà faite. Elle n'apparaît jamais sur le tableau, mais elle a
   * sa place dans le classeur de son chantier : c'est elle qui explique la
   * jauge, et c'est souvent là qu'on va relire ce qui a été décidé.
   */
  ferme: boolean
  /** pour un chantier seulement : ses tranches terminées sur le total */
  avancement: { faits: number; total: number } | null
  /**
   * Les cases à cocher du corps — les critères d'acceptation écrits par
   * to-tickets. Elles disent la taille d'un ticket, et sa progression seulement
   * si quelqu'un les coche : sur basta, aucune ne l'est jamais, pas même sur
   * les tickets fermés.
   */
  criteres: { faits: number; total: number } | null
  assigne: string | null
  pr: number | null
  colonne: Colonne
  extrait: string | null
}

/** L'état de l'outil `gh` sur la machine. */
export type EtatGh = {
  installe: boolean
  connecte: boolean
  compte: string | null
  /** les droits accordés, implications comprises */
  scopes: string[]
  /** les droits requis qui manquent — ce sont eux qui feront échouer un agent */
  manquants: string[]
  /** où `gh` range le jeton : keyring, ou un fichier */
  rangement: string | null
}

/** Ce que GitHub répond sur le dépôt d'un projet. */
export type LienGitHub = {
  slug: string
  accessible: boolean
  /** pourquoi ce n'est pas accessible, en une phrase lisible */
  motif: string | null
  prive: boolean | null
  archive: boolean | null
  brancheDefaut: string | null
  /** les issues sont-elles activées sur ce dépôt ? sans elles, pas de tickets */
  issuesActives: boolean | null
  issuesOuvertes: number | null
  prOuvertes: number | null
  majLe: string | null
}

/** Un éditeur installé sur la machine. */
export type Editeur = { id: string; nom: string; chemin: string }

/** Un dépôt trouvé sur la machine, proposé à l'ajout. */
export type Candidat = {
  nom: string
  chemin: string
  slug: string
  branche: string
}

export const enClair = (s: Serveur): boolean => s.secret === 'en-dur' || s.secret === 'argv'
