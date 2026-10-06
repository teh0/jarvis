import { contextBridge, ipcRenderer } from 'electron'
import type { Releve, Projet } from '../partage/types.js'

/** La seule surface que le rendu voit du système. Rien d'autre ne traverse. */
const atelier = {
  relever: (): Promise<Releve> => ipcRenderer.invoke('inventaire:relever'),
  projets: (): Promise<Projet[]> => ipcRenderer.invoke('projets:lister'),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
