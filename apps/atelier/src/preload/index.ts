import { contextBridge, ipcRenderer } from 'electron'
import type { Survey, Project, Candidate, Editor, GhState, RepoLink, BranchDiff, Usage } from '../shared/types.js'
import type { TicketType } from '../shared/templates.js'
import type { TicketRow, TicketInput, TicketPhase } from '../shared/entities.js'
import type { McpServer } from '../shared/mcp.js'
import type { Ask, SessionPhase } from '../shared/entities.js'
import type { BoardStatus } from '../shared/gestion.js'
import type { Progress } from '../shared/progression.js'
import type { ThreadEvent } from '../shared/fil.js'
import type { DemoRow, DemoStepRow, ProjectSheet, SheetHistoryEntry } from '../shared/demo.js'
import type { ReleaseRow } from '../shared/livraison.js'
import type { FigmaFile } from '../shared/outils.js'

/** Une tentative de démo, avec ses étapes et la durée de chacune. */
export type DemoAttempt = DemoRow & { steps: (DemoStepRow & { duration: number | null })[] }


/** Ce que l'atelier voit du dossier d'un ticket : ses questions en attente. */
type Draft = { asks: Ask[] }

/** Le contenu d'un ticket, lu en base. */
export type TicketContent = {
  /** mis au propre ou non */
  phase: TicketPhase
  /** le type en base : la mise au propre peut l'avoir corrigé */
  type: TicketType
  /** la colonne du tableau et la progression du workflow ; nul si le ticket manque */
  boardState: BoardStatus | null
  /** les pages qu'une session a mises à l'écran, en onglets */
  previews: { id: number; url: string; title: string; phase: string }[]
  body: string
  /** ce que les anciennes phases ont ajouté au ticket en route */
  amendments: { phase: string; text: string; at: string }[]
  /** ce que le workflow a écrit dans le dossier de travail ; nul avant son lancement */
  workflow: {
    name: string
    progress: Progress
    /** `chemin` est relatif au dossier de travail ; `copie` : l'original a disparu, on lit la base */
    plan: { path: string; text: string; isCopy: boolean } | null
    journal: { path: string; text: string; isCopy: boolean } | null
  } | null
  /** la PR, une fois ouverte : le ticket est livré */
  pr: { number: number; url: string; state: 'OPEN' | 'MERGED' | 'CLOSED' | '' } | null
}

/** L'aperçu de la PR d'un ticket, avant de l'ouvrir. */
export type PrPreview =
  | {
      ok: true
      title: string
      body: string
      branch: string
      base: string
      commits: number
      uncommitted: number
      lesson: string | null
      ident: string
    }
  | { ok: false; reason: string }

export type PrResult =
  | { ok: true; url: string; number: number; state: 'OPEN' | 'MERGED' | 'CLOSED'; existed: boolean; lesson: boolean }
  | { ok: false; error: string; lesson: boolean }

/** Une version d'un document du workflow, gardée en base. */
export type DocumentVersion = {
  id: number
  ticket: string
  /** relatif au dossier de travail du ticket */
  path: string
  type: 'plan' | 'journal' | 'autre'
  content: string
  hash: string
  written_at: string
}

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
  installedSkills: (): Promise<{ name: string; origin: string }[]> => ipcRenderer.invoke('settingsFile:skills'),
  gh: (): Promise<GhState> => ipcRenderer.invoke('github:state'),
  ghScopes: (): Promise<{ name: string; reason: string; required: boolean }[]> =>
    ipcRenderer.invoke('github:scopes'),
  ghLogin: (token: string): Promise<{ ok: boolean; reason: string | null }> =>
    ipcRenderer.invoke('github:login', token),
  repoLinks: (slugs: string[]): Promise<RepoLink[]> => ipcRenderer.invoke('github:repoLinks', slugs),
  // Le draft d'un ticket, et la session qui l'écrit avec toi.
  newDraftId: (): Promise<string> => ipcRenderer.invoke('draft:newId'),
  openDraft: (id: string): Promise<{ path: string; asks: Ask[] }> =>
    ipcRenderer.invoke('draft:open', id),
  /** Le ticket et le plan, lus en base — l'agent les y écrit par le serveur MCP. */
  ticketContent: (id: string): Promise<TicketContent> => ipcRenderer.invoke('ticket:contenu', id),
  /** Le titre et le corps de la PR d'un ticket, construits depuis ses données ; rien n'est envoyé. */
  prPreview: (id: string): Promise<PrPreview> => ipcRenderer.invoke('pr:apercu', id),
  /** Pousse la branche et ouvre la PR ; la leçon, si elle est donnée, part d'abord dans CLAUDE.md. */
  openPr: (id: string, d: { title: string; body: string; lesson: string | null }): Promise<PrResult> =>
    ipcRenderer.invoke('pr:ouvrir', id, d),
  /** Toutes les versions d'un document gardé par l'atelier, de la plus ancienne à la plus récente. */
  versions: (ticket: string, path: string): Promise<DocumentVersion[]> =>
    ipcRenderer.invoke('documents:versions', ticket, path),
  /** Oublier une session pour en ouvrir une neuve, avec le rôle du jour. */
  forgetSession: (ticket: string, phase: SessionPhase): Promise<void> =>
    ipcRenderer.invoke('session:forget', ticket, phase),
  /**
   * Le fil d'une session d'un ticket, à partir du rang `depuis`. Une
   * `generation` qui change veut dire : le fil est reparti de zéro. `etapes` :
   * le nom lisible des étapes, d'après la fiche.
   */
  readThread: (
    ticket: string,
    from?: number,
    phase?: SessionPhase,
  ): Promise<{ generation: string; total: number; events: ThreadEvent[]; stages: Record<string, string> }> =>
    ipcRenderer.invoke('fil:lire', ticket, from, phase),
  /** Changer le type d'un ticket à la main. */
  setTicketType: (id: string, type: TicketType): Promise<void> =>
    ipcRenderer.invoke('ticket:type', id, type),
  /** Écrire le ticket à la main. Son titre se relit sur sa première ligne. */
  writeTicket: (id: string, body: string): Promise<void> =>
    ipcRenderer.invoke('ticket:ecrire', id, body),
  /** Ce que la mise au propre et le workflow reçoivent avant de commencer. */
  promptsPreview: (
    type: TicketType,
  ): Promise<{ name: string; role: string; kickoff: string; tools: string; canWrite: boolean }[]> =>
    ipcRenderer.invoke('prompts:apercu', type),
  /** Ce qui remplit la fenêtre d'une session. */
  context: (
    session: string,
  ): Promise<{
    windowSize: number
    baseline: number
    conversation: number
    free: number
    model: string
    cost: number
  } | null> => ipcRenderer.invoke('session:contexte', session),
  /** Ce qu'une session a consommé en tout, sous-agents compris. */
  usage: (
    session: string,
  ): Promise<{ total: number; main: Usage; subagents: Usage; subagentCount: number } | null> =>
    ipcRenderer.invoke('session:consommation', session),
  /** Démarrer la mise au propre d'un ticket, sans monter de terminal. */
  startCleanup: (id: string): Promise<void> => ipcRenderer.invoke('miseAuPropre:lancer', id),
  /** Lancer le workflow du ticket : une session, qui enchaîne les skills de sa fiche. */
  startWorkflow: (id: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('ticket:lancer', id),
  /** La démo du ticket : ses tentatives, la plus récente d'abord, et son rang dans la file. */
  demo: (ticket: string): Promise<{ queueRank: number | null; attempts: DemoAttempt[] }> =>
    ipcRenderer.invoke('demo:lire', ticket),
  /** « Lancer la démo maintenant » : elle passe devant ; celle qui tourne n'est pas coupée. */
  startDemo: (ticket: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('demo:lancer', ticket),
  /** La fiche d'un projet, nulle tant que personne ne l'a écrite. */
  projectSheet: (project: string): Promise<ProjectSheet | null> => ipcRenderer.invoke('ficheProjet:lire', project),
  writeProjectSheet: (
    project: string,
    f: Pick<ProjectSheet, 'view' | 'launch' | 'url' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'>,
  ): Promise<ProjectSheet> => ipcRenderer.invoke('ficheProjet:ecrire', project, f),
  /** Les modifications acceptées d'une fiche, la plus récente d'abord, avec qui les a proposées. */
  sheetHistory: (project: string): Promise<(SheetHistoryEntry & { author: string })[]> =>
    ipcRenderer.invoke('ficheProjet:historique', project),
  /** Revenir à ce qu'un champ valait avant une modification ; une ligne de plus dans l'historique. */
  revertChange: (id: number): Promise<void> => ipcRenderer.invoke('ficheProjet:revenir', id),
  /** Mettre en prod : une livraison de ces tickets, pour ce projet. */
  startRelease: (project: string, tickets: string[]): Promise<{ ok: boolean; reason: string; id?: number }> =>
    ipcRenderer.invoke('livraison:lancer', project, tickets),
  /** Les livraisons en cours (et si elles attendent une réponse), et les tickets déjà livrés. */
  releaseStatus: (): Promise<{
    running: (ReleaseRow & { name: string; tickets: string[]; waitingOnYou: boolean })[]
    shipped: string[]
  }> => ipcRenderer.invoke('livraison:etat'),
  /** Une livraison, pour sa vue ; nulle si elle n'existe pas. */
  release: (id: number): Promise<(ReleaseRow & { name: string; tickets: string[]; alive: boolean }) | null> =>
    ipcRenderer.invoke('livraison:lire', id),
  /** Arrêter une livraison en cours : notée échouée, sa session coupée. */
  stopRelease: (id: number): Promise<void> => ipcRenderer.invoke('livraison:arreter', id),
  /** L'icône d'un projet : l'image choisie, sinon celle de l'app trouvée dans le dépôt, sinon nulle. */
  projectIcon: (project: string): Promise<{ source: 'image' | 'depot'; url: string } | null> =>
    ipcRenderer.invoke('projet:icone', project),
  /** Garder une image pour un projet ; refuse ce qui n'est pas une image ou dépasse 2 Mo. */
  setProjectIcon: (project: string, bytes: Uint8Array, type: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('projet:poserIcone', project, bytes, type),
  /** Revenir à l'icône du dépôt. */
  removeProjectIcon: (project: string): Promise<void> => ipcRenderer.invoke('projet:retirerIcone', project),
  /** Les fichiers Figma liés à un projet. */
  figmaFiles: (project: string): Promise<FigmaFile[]> => ipcRenderer.invoke('figma:projet', project),
  /** Lier un fichier Figma à un projet ; rend la liste à jour. Refuse ce qui n'est pas un lien Figma. */
  addFigmaFile: (project: string, name: string, link: string): Promise<FigmaFile[]> =>
    ipcRenderer.invoke('figma:ajouter', project, name, link),
  removeFigmaFile: (id: number): Promise<void> => ipcRenderer.invoke('figma:retirer', id),
  /** L'écran Figma d'un ticket ; vide pour l'effacer. */
  linkTicketFigma: (id: string, link: string): Promise<void> => ipcRenderer.invoke('figma:ticket', id, link),
  /** Les fiches de workflow du dépôt, par nom. */
  workflowSheetNames: (): Promise<string[]> => ipcRenderer.invoke('fiches:noms'),
  /** La colonne et la progression de chaque ticket, par identifiant. */
  board: (): Promise<Record<string, BoardStatus>> => ipcRenderer.invoke('tickets:tableau'),
  /** Ranger un aperçu. Il reviendra si une session le rouvre. */
  closePreview: (previewId: number): Promise<void> => ipcRenderer.invoke('apercu:close', previewId),
  /** En ouvrir un à la main, depuis la barre d'adresse. */
  openPreview: (id: string, url: string, title: string): Promise<void> =>
    ipcRenderer.invoke('apercu:open', id, url, title),
  /** Joindre une image à un ticket. Rend le chemin que l'agent pourra lire. */
  attachImage: (id: string, name: string, data: Uint8Array): Promise<string> =>
    ipcRenderer.invoke('draft:image', id, name, data),
  onDraftChange: (
    f: (id: string, d: Draft) => void,
  ): (() => void) => {
    const h = (_e: unknown, id: string, d: Draft): void => f(id, d)
    ipcRenderer.on('draft:change', h)
    return () => ipcRenderer.off('draft:change', h)
  },
  canResumeSession: (session: string): Promise<boolean> =>
    ipcRenderer.invoke('session:canResume', session),
  putTicket: (t: TicketInput): Promise<void> => ipcRenderer.invoke('ticket:put', t),
  touchTicket: (id: string, title: string, done: number, total: number): Promise<void> =>
    ipcRenderer.invoke('ticket:touch', id, title, done, total),
  localTickets: (): Promise<TicketRow[]> => ipcRenderer.invoke('ticket:list'),
  /** Ce que le worktree du ticket porte et qui n'est pas commité. */
  ticketDirtyState: (
    id: string,
  ): Promise<{
    count: number
    files: string[]
    branch: string
    unique: boolean
    elsewhere: string[]
  }> => ipcRenderer.invoke('ticket:sale', id),
  deleteTicket: (
    id: string,
    force = false,
    withWorktree = true,
    withBranch = false,
  ): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('ticket:delete', id, force, withWorktree, withBranch),

  // Le vrai terminal : un pseudo-terminal avec la TUI complète de Claude Code.
  openTerminal: (
    id: string,
    d: {
      cwd: string
      slug: string
      type: TicketType
      cols: number
      rows: number
      session?: string
    },
  ): Promise<{ session: string; kickoff: string; worktree: string; branch: string }> =>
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
  ): Promise<{ found: boolean; state: string; alive: boolean }> =>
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
  /** Ce que la branche du ticket apporte depuis sa base : commits, +N −M. */
  repoBranch: (
    cwd: string,
  ): Promise<{
    base: string
    commits: number
    additions: number
    deletions: number
    firstCommitAt: string | null
    lastCommitAt: string | null
  } | null> => ipcRenderer.invoke('repo:branche', cwd),
  /** Le diff de la branche, façon « Files changed » : commits, fichiers, non-commité. */
  repoBranchDiff: (cwd: string): Promise<BranchDiff | null> =>
    ipcRenderer.invoke('repo:diffBranche', cwd),
  /** Le diff d'un fichier, lu quand on le déplie. */
  repoFileDiff: (
    cwd: string,
    path: string,
    from: 'branche' | 'travail',
  ): Promise<{ text: string; truncated: boolean }> =>
    ipcRenderer.invoke('repo:diffFichier', cwd, path, from),
  repoTree: (cwd: string, sub: string): Promise<{ name: string; dir: boolean }[]> =>
    ipcRenderer.invoke('repo:tree', cwd, sub),

  /** Où les worktrees se posent : ce qui est réglé, et ce qui s'applique. */
  worktreesRoot: (): Promise<{ value: string; effective: string }> =>
    ipcRenderer.invoke('settingsFile:worktrees'),
  setWorktreesRoot: (v: string): Promise<string> =>
    ipcRenderer.invoke('settingsFile:setWorktrees', v),

  /** Ce qu'un worktree neuf emporte en plus des fichiers suivis. */
  graft: (): Promise<string> => ipcRenderer.invoke('settingsFile:greffe'),
  setGraft: (v: string): Promise<void> => ipcRenderer.invoke('settingsFile:setGreffe', v),


  /** Garder la demande d'origine, pour la session qui la prendra. */
  setRequest: (id: string, request: string): Promise<void> =>
    ipcRenderer.invoke('ticket:demande', id, request),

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
        graft: { files: number; folders: number; errors: string[] }
      }
    | { ok: false; reason: string }
  > => ipcRenderer.invoke('ticket:worktree', id),

  /** Répondre à une question de l'agent, depuis l'interface. */
  replyAsk: (id: string, qid: string, answer: string): Promise<void> =>
    ipcRenderer.invoke('ask:reply', id, qid, answer),

  /** Les tickets dont une session attend une réponse. */
  waitingTickets: (): Promise<string[]> => ipcRenderer.invoke('tickets:enAttente'),

  /** La dernière session de ce genre (mise au propre ou workflow), s'il y en a une. */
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
  /** Ouvrir un fichier à une ligne ; sans binaire en ligne de commande, sur le fichier seul. */
  openAtLine: (file: string, line: number, app: string): void =>
    ipcRenderer.send('openPanel:aLaLigne', file, line, app),
  defaultEditor: (): Promise<string> => ipcRenderer.invoke('openPanel:editeurDefaut'),
  setDefaultEditor: (id: string): Promise<void> => ipcRenderer.invoke('openPanel:setEditeurDefaut', id),
  copyToClipboard: (text: string): void => ipcRenderer.send('openPanel:copyToClipboard', text),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
