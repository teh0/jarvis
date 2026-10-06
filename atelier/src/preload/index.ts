import { contextBridge, ipcRenderer } from 'electron'
import type { Releve, Projet, Candidat } from '../partage/types.js'

/** La seule surface que le rendu voit du système. Rien d'autre ne traverse. */
const atelier = {
  relever: (): Promise<Releve> => ipcRenderer.invoke('inventaire:relever'),
  projets: (): Promise<Projet[]> => ipcRenderer.invoke('projets:lister'),
  candidats: (): Promise<Candidat[]> => ipcRenderer.invoke('projets:candidats'),
  ajouter: (chemin: string, slug: string, nom: string): Promise<Projet | null> =>
    ipcRenderer.invoke('projets:ajouter', chemin, slug, nom),
  retirer: (chemin: string): Promise<void> => ipcRenderer.invoke('projets:retirer', chemin),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
