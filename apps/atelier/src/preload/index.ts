import { contextBridge, ipcRenderer } from 'electron'
import type {
  Survey, Project, Candidate, Editor, GhState, RepoLink, Issue, Column,
} from '../shared/types.js'
import type { TicketType } from '../shared/templates.js'
import type { Block, Event } from '../shared/session.js'

import type { TicketRow, TicketInput, TicketPhase } from '../shared/entities.js'
import type { McpServer } from '../shared/mcp.js'
import type { AnalyseTicket, Ask, SessionPhase } from '../shared/entities.js'
import type { EtatGestion } from '../shared/gestion.js'
import type { Progression } from '../shared/progression.js'


/** Ce que l'atelier voit du dossier d'un ticket : ses questions en attente. */
type Draft = { asks: Ask[] }

/** Le contenu d'un ticket, lu en base. */
export type Contenu = {
  phase: TicketPhase
  /** les pages qu'une session a mises à l'écran, en onglets */
  apercus: { id: number; url: string; titre: string; phase: string }[]
  body: string
  plan: string
  decouvertes: { cible: string; phase: string; texte: string; quand: string }[]
  finies: string[]
  /** ce que le workflow a écrit dans le dossier de travail ; nul avant son lancement */
  workflow: {
    nom: string
    progression: Progression
    plan: { chemin: string; texte: string } | null
    journal: { chemin: string; texte: string; copie: boolean } | null
  } | null
}

/** Ce que le tableau montre d'un ticket : sa colonne, et où en est son workflow. */
export type Gestion = { etat: EtatGestion; progression: Progression | null }

/** La seule surface que le rendu voit du système. Rien d'autre ne traverse. */
const atelier = {
  survey: (): Promise<Survey> => ipcRenderer.invoke('inventory:survey'),
  projects: (): Promise<Project[]> => ipcRenderer.invoke('projects:list'),
  candidates: (): Promise<Candidate[]> => ipcRenderer.invoke('projects:candidates'),
  addProject: (path: string, slug: string, name: string): Promise<Project | null> =>
    ipcRenderer.invoke('projects:add', path, slug, name),
  remove: (path: string): Promise<void> => ipcRenderer.invoke('projects:remove', path),
  roots: (): Promise<string[]> => ipcRenderer.invoke('settingsFile:roots'),
  setRoots: (l: string[]): Promise<string[]> => ipcRenderer.invoke('settingsFile:setRoots', l),
  installedSkills: (): Promise<{ name: string; ou: string }[]> => ipcRenderer.invoke('settingsFile:skills'),
  tickets: (): Promise<Issue[]> => ipcRenderer.invoke('tickets:list'),
  ticketColumns: (): Promise<{ id: Column; title: string; tint: string }[]> =>
    ipcRenderer.invoke('tickets:columns'),
  createIssue: (d: {
    slug: string
    type: TicketType
    title: string
    body: string
    pret: boolean
  }): Promise<{ ok: boolean; url: string; error: string }> => ipcRenderer.invoke('tickets:create', d),
  gh: (): Promise<GhState> => ipcRenderer.invoke('github:state'),
  ghScopes: (): Promise<{ name: string; pourquoi: string; requis: boolean }[]> =>
    ipcRenderer.invoke('github:scopes'),
  ghLogin: (jeton: string): Promise<{ ok: boolean; reason: string | null }> =>
    ipcRenderer.invoke('github:login', jeton),
  repoLinks: (slugs: string[]): Promise<RepoLink[]> => ipcRenderer.invoke('github:repoLinks', slugs),
  // Le draft d'un ticket, et la session qui l'écrit avec toi.
  newDraftId: (): Promise<string> => ipcRenderer.invoke('draft:newId'),
  openDraft: (id: string): Promise<{ path: string; asks: Ask[] }> =>
    ipcRenderer.invoke('draft:open', id),
  /** Le ticket et le plan, lus en base — l'agent les y écrit par le serveur MCP. */
  contenu: (id: string): Promise<Contenu> => ipcRenderer.invoke('ticket:contenu', id),
  /** Oublier la session d'une phase pour en ouvrir une neuve, avec le rôle du jour. */
  oublierSession: (ticket: string, phase: SessionPhase): Promise<void> =>
    ipcRenderer.invoke('session:forget', ticket, phase),
  /** Écrire le ticket à la main. Son titre se relit sur sa première ligne. */
  ecrireTicket: (id: string, corps: string): Promise<void> =>
    ipcRenderer.invoke('ticket:ecrire', id, corps),
  ecrirePlan: (id: string, texte: string): Promise<void> =>
    ipcRenderer.invoke('plan:ecrire', id, texte),
  /** Ce qu'une session reçoit avant de commencer, phase par phase. */
  rolesApercu: (
    slug: string,
    type: TicketType,
  ): Promise<
    { phase: TicketPhase; role: string; consigne: string; outils: string; ecrit: boolean }[]
  > => ipcRenderer.invoke('roles:apercu', slug, type),
  /** Ce qui remplit la fenêtre d'une session. */
  contexte: (
    session: string,
  ): Promise<{
    fenetre: number
    socle: number
    conversation: number
    libre: number
    modele: string
    cout: number
  } | null> => ipcRenderer.invoke('session:contexte', session),
  /** Ce que le ticket a consommé en entier, et le détail par phase. */
  analyse: (ticket: string): Promise<AnalyseTicket> =>
    ipcRenderer.invoke('session:analyse', ticket),
  /** Démarrer la session d'une phase sans monter de terminal. */
  lancerPhase: (id: string, phase: TicketPhase): Promise<void> =>
    ipcRenderer.invoke('phase:lancer', id, phase),
  /** Lancer le workflow du ticket : une session, qui enchaîne les skills de sa fiche. */
  lancerWorkflow: (id: string): Promise<{ ok: boolean; raison: string }> =>
    ipcRenderer.invoke('ticket:lancer', id),
  /** Les fiches de workflow du dépôt, par nom. */
  fichesNoms: (): Promise<string[]> => ipcRenderer.invoke('fiches:noms'),
  /** La colonne et la progression de chaque ticket, par identifiant. */
  tableau: (): Promise<Record<string, Gestion>> => ipcRenderer.invoke('tickets:tableau'),
  /** Ranger un aperçu. Il reviendra si une session le rouvre. */
  fermerApercu: (apercuId: number): Promise<void> => ipcRenderer.invoke('apercu:close', apercuId),
  /** En ouvrir un à la main, depuis la barre d'adresse. */
  ouvrirApercu: (id: string, url: string, titre: string): Promise<void> =>
    ipcRenderer.invoke('apercu:open', id, url, titre),
  /** Joindre une image à un ticket. Rend le chemin que l'agent pourra lire. */
  attachImage: (id: string, nom: string, data: Uint8Array): Promise<string> =>
    ipcRenderer.invoke('draft:image', id, nom, data),
  writeDraft: (id: string, text: string): Promise<void> =>
    ipcRenderer.invoke('draft:write', id, text),
  closeDraft: (id: string): Promise<void> => ipcRenderer.invoke('draft:close', id),
  onDraftChange: (
    f: (id: string, d: Draft) => void,
  ): (() => void) => {
    const h = (_e: unknown, id: string, d: Draft): void => f(id, d)
    ipcRenderer.on('draft:change', h)
    return () => ipcRenderer.off('draft:change', h)
  },
  startSession: (id: string, d: { cwd: string; type: TicketType }): Promise<void> =>
    ipcRenderer.invoke('session:start', id, d),
  sendToSession: (id: string, blocs: Block[]): Promise<boolean> =>
    ipcRenderer.invoke('session:send', id, blocs),
  stopSession: (id: string): Promise<void> => ipcRenderer.invoke('session:stop', id),
  canResumeSession: (session: string): Promise<boolean> =>
    ipcRenderer.invoke('session:canResume', session),
  onSession: (f: (id: string, e: Event) => void): (() => void) => {
    const h = (_e: unknown, id: string, ev: Event): void => f(id, ev)
    ipcRenderer.on('session:event', h)
    return () => ipcRenderer.off('session:event', h)
  },

  putTicket: (t: TicketInput): Promise<void> => ipcRenderer.invoke('ticket:put', t),
  touchTicket: (id: string, title: string, done: number, total: number): Promise<void> =>
    ipcRenderer.invoke('ticket:touch', id, title, done, total),
  localTickets: (): Promise<TicketRow[]> => ipcRenderer.invoke('ticket:list'),
  /** Ce que le worktree du ticket porte et qui n'est pas commité. */
  ticketSale: (
    id: string,
  ): Promise<{
    combien: number
    fichiers: string[]
    branche: string
    seule: boolean
    ailleurs: string[]
  }> => ipcRenderer.invoke('ticket:sale', id),
  deleteTicket: (
    id: string,
    force = false,
    leWorktree = true,
    laBranche = false,
  ): Promise<{ ok: boolean; raison: string }> =>
    ipcRenderer.invoke('ticket:delete', id, force, leWorktree, laBranche),

  // Le vrai terminal : un pseudo-terminal avec la TUI complète de Claude Code.
  openTerminal: (
    id: string,
    d: {
      cwd: string
      slug: string
      type: TicketType
      phase?: SessionPhase
      cols: number
      rows: number
      session?: string
    },
  ): Promise<{ session: string; consigne: string; worktree: string; branch: string }> =>
    ipcRenderer.invoke('term:open', id, d),
  writeTerminal: (id: string, text: string): void => ipcRenderer.send('term:write', id, text),
  /** Parler à la session : le texte est collé puis validé, d'un seul tenant. */
  sendTerminal: (id: string, text: string): void => ipcRenderer.send('term:send', id, text),
  /** Couper ce qu'elle fait sans la tuer — la touche d'échappement du terminal. */
  interruptTerminal: (id: string): void => ipcRenderer.send('term:interrupt', id),
  resizeTerminal: (id: string, cols: number, rows: number): void =>
    ipcRenderer.send('term:resize', id, cols, rows),
  closeTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:close', id),
  attachTerminal: (
    id: string,
  ): Promise<{ trouve: boolean; state: string; vivant: boolean }> =>
    ipcRenderer.invoke('term:attach', id),
  detachTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:detach', id),
  liveTerminals: (): Promise<string[]> => ipcRenderer.invoke('term:alive'),
  /** Pour chaque terminal : son processus vit-il, et travaille-t-il VRAIMENT ? */
  terminalStates: (): Promise<{ id: string; alive: boolean; busy: boolean }[]> =>
    ipcRenderer.invoke('term:states'),
  /** L'état du dépôt d'un projet : branche, avance, fichiers modifiés. */
  repoState: (
    cwd: string,
  ): Promise<{
    branch: string
    ahead: number
    behind: number
    upstream: string | null
    changes: { path: string; code: string; added: number; removed: number }[]
  } | null> => ipcRenderer.invoke('repo:state', cwd),
  repoTree: (cwd: string, sub: string): Promise<{ name: string; dir: boolean }[]> =>
    ipcRenderer.invoke('repo:tree', cwd, sub),

  /** Où les worktrees se posent : ce qui est réglé, et ce qui s'applique. */
  worktreesRoot: (): Promise<{ value: string; effectif: string }> =>
    ipcRenderer.invoke('settingsFile:worktrees'),
  setWorktreesRoot: (v: string): Promise<string> =>
    ipcRenderer.invoke('settingsFile:setWorktrees', v),

  /** Ce qu'un worktree neuf emporte en plus des fichiers suivis. */
  greffe: (): Promise<string> => ipcRenderer.invoke('settingsFile:greffe'),
  setGreffe: (v: string): Promise<void> => ipcRenderer.invoke('settingsFile:setGreffe', v),


  /** Garder la demande d'origine, pour la session qui la prendra. */
  setDemande: (id: string, demande: string): Promise<void> =>
    ipcRenderer.invoke('ticket:demande', id, demande),

  /** Un ticket tel qu'il est en base. */
  ticket: (id: string): Promise<TicketRow | null> => ipcRenderer.invoke('ticket:get', id),

  /** Créer — ou retrouver — le worktree d'un ticket. */
  ticketWorktree: (
    id: string,
  ): Promise<
    | {
        ok: true
        path: string
        branch: string
        greffe: { fichiers: number; dossiers: number; erreurs: string[] }
      }
    | { ok: false; raison: string }
  > => ipcRenderer.invoke('ticket:worktree', id),

  /** Répondre à une question de l'agent, depuis l'interface. */
  replyAsk: (id: string, qid: string, answer: string): Promise<void> =>
    ipcRenderer.invoke('ask:reply', id, qid, answer),

  /** Ce qui tourne, tous tickets confondus, et ce qui est sorti aujourd'hui. */
  liveSessions: (): Promise<{
    sessions: {
      id: string
      ticket: string
      phase: TicketPhase
      started_at: string
      title: string
      slug: string
      project: string
      type: TicketType
      running: boolean
    }[]
    done: TicketRow[]
    waiting: {
      ticket: string
      qid: string
      count: number
      header: string
      title: string
      slug: string
      project: string
      type: TicketType
      phase: TicketPhase
    }[]
  }> => ipcRenderer.invoke('sessions:live'),

  /** La session de CETTE phase, s'il y en a une. Jamais celle d'une autre. */
  sessionForPhase: (
    ticket: string,
    phase: string,
  ): Promise<{ id: string; phase: string; started_at: string; ended_at: string | null } | null> =>
    ipcRenderer.invoke('ticket:session-for', ticket, phase),
  ticketSessions: (
    ticket: string,
  ): Promise<{ id: string; phase: string; started_at: string; ended_at: string | null }[]> =>
    ipcRenderer.invoke('ticket:sessions', ticket),
  onTerminal: (
    f: (id: string, text: string) => void,
    onExit: (id: string, code: number) => void,
  ): (() => void) => {
    const s = (_e: unknown, id: string, text: string): void => f(id, text)
    const t = (_e: unknown, id: string, code: number): void => onExit(id, code)
    ipcRenderer.on('term:onData', s)
    ipcRenderer.on('term:onExit', t)
    return () => {
      ipcRenderer.off('term:onData', s)
      ipcRenderer.off('term:onExit', t)
    }
  },

  readMcp: (repo: string): Promise<{ servers: Record<string, McpServer>; raw: string }> =>
    ipcRenderer.invoke('mcp:read', repo),
  previewMcp: (servers: Record<string, McpServer>): Promise<string> =>
    ipcRenderer.invoke('mcp:preview', servers),
  writeMcp: (repo: string, servers: Record<string, McpServer>): Promise<string> =>
    ipcRenderer.invoke('mcp:write', repo, servers),

  editors: (): Promise<Editor[]> => ipcRenderer.invoke('openPanel:editors'),
  revealInFinder: (path: string): void => ipcRenderer.send('openPanel:revealInFinder', path),
  openWithEditor: (path: string, app: string): void => ipcRenderer.send('openPanel:dans', path, app),
  copyToClipboard: (text: string): void => ipcRenderer.send('openPanel:copyToClipboard', text),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
