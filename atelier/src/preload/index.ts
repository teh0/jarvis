import { contextBridge, ipcRenderer } from 'electron'
import type { Releve } from '../partage/types.js'

/** La seule surface que le rendu voit du système. Rien d'autre ne traverse. */
const atelier = {
  relever: (): Promise<Releve> => ipcRenderer.invoke('inventaire:relever'),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
