import { contextBridge, ipcRenderer } from 'electron'
import type {
  Releve, Projet, Candidat, Editeur, EtatGh, LienGitHub, Ticket, Colonne,
} from '../partage/types.js'
import type { TypeTicket } from '../partage/modeles.js'
import type { Bloc, Evenement } from '../partage/session.js'

/** Un ticket tel qu'il vit dans l'atelier, avant d'exister sur GitHub. */
export type TicketLocal = {
  id: string
  projet: string
  slug: string
  type: TypeTicket
  titre: string
  etat: string
}

/** Ce que la base rend en plus de ce qu'on lui pose. */
export type TicketLu = TicketLocal & { session: string; cree_le: string; maj_le: string }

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
  // Le brouillon d'un ticket, et la session qui l'écrit avec toi.
  idNeuf: (): Promise<string> => ipcRenderer.invoke('brouillon:neuf'),
  ouvrirBrouillon: (id: string, type: TypeTicket): Promise<{ chemin: string; texte: string }> =>
    ipcRenderer.invoke('brouillon:ouvre', id, type),
  ecrireBrouillon: (id: string, texte: string): Promise<void> =>
    ipcRenderer.invoke('brouillon:ecris', id, texte),
  fermerBrouillon: (id: string): Promise<void> => ipcRenderer.invoke('brouillon:ferme', id),
  surBrouillon: (f: (id: string, texte: string) => void): (() => void) => {
    const h = (_e: unknown, id: string, texte: string): void => f(id, texte)
    ipcRenderer.on('brouillon:change', h)
    return () => ipcRenderer.off('brouillon:change', h)
  },
  demarrerSession: (id: string, d: { cwd: string; type: TypeTicket }): Promise<void> =>
    ipcRenderer.invoke('session:demarre', id, d),
  envoyerALaSession: (id: string, blocs: Bloc[]): Promise<boolean> =>
    ipcRenderer.invoke('session:envoie', id, blocs),
  arreterSession: (id: string): Promise<void> => ipcRenderer.invoke('session:arrete', id),
  surSession: (f: (id: string, e: Evenement) => void): (() => void) => {
    const h = (_e: unknown, id: string, ev: Evenement): void => f(id, ev)
    ipcRenderer.on('session:evenement', h)
    return () => ipcRenderer.off('session:evenement', h)
  },

  poserTicketLocal: (t: TicketLocal): Promise<void> => ipcRenderer.invoke('ticket:pose', t),
  ticketsLocaux: (): Promise<TicketLu[]> => ipcRenderer.invoke('ticket:locaux'),
  oublierTicketLocal: (id: string): Promise<void> => ipcRenderer.invoke('ticket:oublie', id),

  // Le vrai terminal : un pseudo-terminal avec la TUI complète de Claude Code.
  ouvrirTerminal: (
    id: string,
    d: {
      cwd: string
      slug: string
      type: TypeTicket
      colonnes: number
      lignes: number
      session?: string
    },
  ): Promise<string> => ipcRenderer.invoke('term:ouvre', id, d),
  ecrireAuTerminal: (id: string, texte: string): void => ipcRenderer.send('term:ecris', id, texte),
  tailleTerminal: (id: string, colonnes: number, lignes: number): void =>
    ipcRenderer.send('term:taille', id, colonnes, lignes),
  fermerTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:ferme', id),
  rattacherTerminal: (
    id: string,
  ): Promise<{ trouve: boolean; etat: string; vivant: boolean }> =>
    ipcRenderer.invoke('term:rattache', id),
  detacherTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:detache', id),
  terminauxVivants: (): Promise<string[]> => ipcRenderer.invoke('term:vivants'),
  surTerminal: (
    f: (id: string, texte: string) => void,
    fin: (id: string, code: number) => void,
  ): (() => void) => {
    const s = (_e: unknown, id: string, texte: string): void => f(id, texte)
    const t = (_e: unknown, id: string, code: number): void => fin(id, code)
    ipcRenderer.on('term:sortie', s)
    ipcRenderer.on('term:fin', t)
    return () => {
      ipcRenderer.off('term:sortie', s)
      ipcRenderer.off('term:fin', t)
    }
  },

  editeurs: (): Promise<Editeur[]> => ipcRenderer.invoke('ouvrir:editeurs'),
  finder: (chemin: string): void => ipcRenderer.send('ouvrir:finder', chemin),
  ouvrirDans: (chemin: string, app: string): void => ipcRenderer.send('ouvrir:dans', chemin, app),
  copier: (texte: string): void => ipcRenderer.send('ouvrir:copier', texte),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
