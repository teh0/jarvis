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

export type Projet = {
  nom: string
  chemin: string
  serveurs: Serveur[]
}

export type Inventaire = {
  projets: Projet[]
  releveLe: string
}

/** Un relevé, plus ce que la base sait du précédent. */
export type Releve = Inventaire & {
  enClairAvant: number | null
  enClairApres: number
}

export const enClair = (s: Serveur): boolean => s.secret === 'en-dur' || s.secret === 'argv'
