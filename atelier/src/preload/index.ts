import { contextBridge, ipcRenderer } from 'electron'
import type {
  Releve, Projet, Candidat, Editeur, EtatGh, LienGitHub, Ticket, Colonne,
} from '../partage/types.js'
import type { TypeTicket } from '../partage/modeles.js'

/** La seule surface que le rendu voit du système. Rien d'autre ne traverse. */
const atelier = {
  relever: (): Promise<Releve> => ipcRenderer.invoke('inventaire:relever'),
  projets: (): Promise<Projet[]> => ipcRenderer.invoke('projets:lister'),
  candidats: (): Promise<Candidat[]> => ipcRenderer.invoke('projets:candidats'),
  ajouter: (chemin: string, slug: string, nom: string): Promise<Projet | null> =>
    ipcRenderer.invoke('projets:ajouter', chemin, slug, nom),
  retirer: (chemin: string): Promise<void> => ipcRenderer.invoke('projets:retirer', chemin),
  racines: (): Promise<string[]> => ipcRenderer.invoke('reglages:racines'),
  poserRacines: (l: string[]): Promise<string[]> => ipcRenderer.invoke('reglages:poserRacines', l),
  skillsPoses: (): Promise<{ nom: string; ou: string }[]> => ipcRenderer.invoke('reglages:skills'),
  tickets: (): Promise<Ticket[]> => ipcRenderer.invoke('tickets:lister'),
  colonnes: (): Promise<{ id: Colonne; titre: string; teinte: string }[]> =>
    ipcRenderer.invoke('tickets:colonnes'),
  creerTicket: (d: {
    slug: string
    type: TypeTicket
    titre: string
    corps: string
    pret: boolean
  }): Promise<{ ok: boolean; url: string; erreur: string }> => ipcRenderer.invoke('tickets:creer', d),
  gh: (): Promise<EtatGh> => ipcRenderer.invoke('github:etat'),
  ghScopes: (): Promise<{ nom: string; pourquoi: string; requis: boolean }[]> =>
    ipcRenderer.invoke('github:scopes'),
  ghConnecter: (jeton: string): Promise<{ ok: boolean; motif: string | null }> =>
    ipcRenderer.invoke('github:connecter', jeton),
  liens: (slugs: string[]): Promise<LienGitHub[]> => ipcRenderer.invoke('github:liens', slugs),
  editeurs: (): Promise<Editeur[]> => ipcRenderer.invoke('ouvrir:editeurs'),
  finder: (chemin: string): void => ipcRenderer.send('ouvrir:finder', chemin),
  ouvrirDans: (chemin: string, app: string): void => ipcRenderer.send('ouvrir:dans', chemin, app),
  copier: (texte: string): void => ipcRenderer.send('ouvrir:copier', texte),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
