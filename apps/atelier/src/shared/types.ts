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

/** Un éditeur installé sur la machine. `ligne` : il sait s'ouvrir à une ligne précise. */
export type Editor = { id: string; name: string; path: string; opensAtLine: boolean }

/** Un dépôt trouvé sur la machine, proposé à l'adding. */
export type Candidate = {
  name: string
  path: string
  slug: string
  branch: string
}

export const isExposed = (s: Server): boolean => s.secret === 'en-dur' || s.secret === 'argv'

/** Un fichier changé, comme une ligne de « Files changed » d'une PR. */
export type ChangedFile = {
  path: string
  /** A ajouté, M modifié, D supprimé, ? non suivi */
  status: 'A' | 'M' | 'D' | '?'
  additions: number
  deletions: number
}

export type Commit = { hash: string; short: string; subject: string; date: string }

/** Ce que la branche porte depuis sa base : ses commits, ses fichiers, et ce qui n'est pas commité. */
export type BranchDiff = {
  base: string
  commits: Commit[]
  files: ChangedFile[]
  uncommitted: ChangedFile[]
}


/** Les jetons qu'une transcription a fait passer, poste par poste. */
export type Usage = {
  /** entrée neuve : ni lue en cache, ni déjà vue */
  input: number
  /** mise en cache, donc lue pour la première fois */
  cache: number
  /** relue du cache, tour après tour */
  cacheRead: number
  output: number
}

