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
