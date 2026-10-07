/**
 * Le contrat entre le processus principal et le rendu.
 * Tout ce qui traverse le pont passe par ici, et rien d'autre.
 */

export type Server = {
  name: string
  /** 'project' = .mcp.json du dépôt · 'locale'/'user' = ~/.claude.json */
  scope: 'project' | 'locale' | 'user'
  /** le .mcp.json est-il suivi par git, donc partagé avec l'équipe ? */
  committed: boolean | null
  /** d'où vient l'identifiant, s'il y en a un */
  secret: 'aucun' | 'variable' | 'en-dur' | 'argv'
}

export type ProjectServers = {
  name: string
  path: string
  servers: Server[]
}

export type Inventory = {
  projects: ProjectServers[]
  surveyedAt: string
}

/** Un relevé, plus ce que la base sait du précédent. */
export type Survey = Inventory & {
  exposedBefore: number | null
  exposedAfter: number
}

export type GitState = {
  branch: string
  /** fichiers modifiés ou non suivis */
  dirty: number
  ahead: number
  behind: number
}

export type Scope = {
  /** relatif au dépôt, '.' pour la racine */
  path: string
  stack: string
  skill: string
  /** le fichier qui a produit ce verdict — on ne devine rien */
  evidence: string
  /** une bibliothèque n'a pas de point d'entrée : un ticket la touche, il ne la vise pas */
  isLibrary: boolean
  /** le skill est-il réellement posé sur cette machine ? on ne promet pas un outil absent */
  skillInstalled: boolean
}

export type Project = {
  name: string
  path: string
  slug: string
  git: GitState
  scopes: Scope[]
  monorepo: boolean
}

import type { TicketType } from './templates.js'

export type Column = 'a-trier' | 'infos' | 'pour-agent' | 'en-revue' | 'pour-toi'

/** Une issue GitHub, lue telle quelle. Rien n'est inventé ici. */
export type Issue = {
  number: number
  title: string
  slug: string
  project: string
  url: string
  updatedAt: string
  labels: string[]
  /**
   * Le ticket dont celui-ci est un enfant — la sous-issue de GitHub, ou le
   * « ## Parent » du body pour les anciens. L'atelier n'affiche jamais un
   * enfant : il ne montre que des tickets sans parent.
   */
  parent: number | null
  /** les tickets qui doivent passer avant, tels qu'écrits dans « ## Blocked by » */
  blockedBy: number[]
  /** au moins un de ces tickets est encore ouvert : celui-ci ne peut pas démarrer */
  blocked: boolean
  /** feature ou bug, lu sur les labels ; nul sur les tickets d'avant nos gabarits */
  type: TicketType | null
  /** s'il a des enfants : combien sont faits sur le total */
  progress: { done: number; total: number } | null
  /**
   * Les checkboxes à cocher du body — les critères d'acceptation écrits par
   * to-tickets. Elles disent la taille d'un ticket, et sa progression seulement
   * si quelqu'un les coche : sur basta, aucune ne l'est jamais, pas même sur
   * les tickets fermés.
   */
  criteria: { done: number; total: number } | null
  assignee: string | null
  pr: number | null
  column: Column
  excerpt: string | null
}

/** L'état de l'outil `gh` sur la machine. */
export type GhState = {
  installed: boolean
  connected: boolean
  account: string | null
  /** les droits accordés, implications comprises */
  scopes: string[]
  /** les droits requis qui manquent — ce sont eux qui feront échouer un agent */
  missing: string[]
  /** où `gh` range le jeton : keyring, ou un fichier */
  storage: string | null
}

/** Ce que GitHub répond sur le dépôt d'un project. */
export type RepoLink = {
  slug: string
  accessible: boolean
  /** pourquoi ce n'est pas accessible, en une phrase lisible */
  reason: string | null
  private: boolean | null
  archived: boolean | null
  defaultBranch: string | null
  /** les issues sont-elles activées sur ce dépôt ? sans elles, pas de tickets */
  issuesEnabled: boolean | null
  openIssues: number | null
  openPrs: number | null
  updatedAt: string | null
}

/** Un éditeur installé sur la machine. */
export type Editor = { id: string; name: string; path: string }

/** Un dépôt trouvé sur la machine, proposé à l'adding. */
export type Candidate = {
  name: string
  path: string
  slug: string
  branch: string
}

export const isExposed = (s: Server): boolean => s.secret === 'en-dur' || s.secret === 'argv'
