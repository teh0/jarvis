/**
 * Ce qu'une session dit d'elle-même, traduit depuis son flux JSON. C'est le
 * contrat entre le processus principal — qui lit le flux — et l'interface, qui
 * le rend. Il vit ici parce que les deux côtés le lisent.
 */
export type Bloc =
  | { type: 'texte'; texte: string }
  | { type: 'image'; media: string; donnees: string }

export type Evenement =
  | { quoi: 'demarre'; session: string; modele: string; source: string }
  | { quoi: 'texte'; texte: string }
  | { quoi: 'reflexion'; texte: string }
  | { quoi: 'outil'; nom: string; entree: unknown; id: string }
  | { quoi: 'resultat'; id: string; sortie: string; erreur: boolean }
  | { quoi: 'question'; id: string; entree: unknown }
  | { quoi: 'tour'; cout: number | null; erreur: boolean }
  | { quoi: 'fin'; code: number | null }
  | { quoi: 'panne'; motif: string }
