import { contextBridge, ipcRenderer } from 'electron'
import type { Survey, Project, Candidate, Editor, GhState, RepoLink, DiffBranche, Usage } from '../shared/types.js'
import type { TicketType } from '../shared/templates.js'
import type { TicketRow, TicketInput, TicketPhase } from '../shared/entities.js'
import type { McpServer } from '../shared/mcp.js'
import type { Ask, SessionPhase } from '../shared/entities.js'
import type { Gestion } from '../shared/gestion.js'
import type { Progression } from '../shared/progression.js'
import type { Evenement } from '../shared/fil.js'
import type { DemoRow, EtapeRow, FicheProjet, ModificationFiche } from '../shared/demo.js'
import type { LivraisonRow } from '../shared/livraison.js'
import type { FichierFigma } from '../shared/outils.js'

/** Une tentative de démo, avec ses étapes et la durée de chacune. */
export type TentativeDemo = DemoRow & { etapes: (EtapeRow & { duree: number | null })[] }


/** Ce que l'atelier voit du dossier d'un ticket : ses questions en attente. */
type Draft = { asks: Ask[] }

/** Le contenu d'un ticket, lu en base. */
export type Contenu = {
  /** mis au propre ou non */
  phase: TicketPhase
  /** le type en base : la mise au propre peut l'avoir corrigé */
  type: TicketType
  /** la colonne du tableau et la progression du workflow ; nul si le ticket manque */
  gestion: Gestion | null
  /** les pages qu'une session a mises à l'écran, en onglets */
  apercus: { id: number; url: string; titre: string; phase: string }[]
  body: string
  /** ce que les anciennes phases ont ajouté au ticket en route */
  decouvertes: { phase: string; texte: string; quand: string }[]
  /** ce que le workflow a écrit dans le dossier de travail ; nul avant son lancement */
  workflow: {
    nom: string
    progression: Progression
    /** `chemin` est relatif au dossier de travail ; `copie` : l'original a disparu, on lit la base */
    plan: { chemin: string; texte: string; copie: boolean } | null
    journal: { chemin: string; texte: string; copie: boolean } | null
  } | null
  /** la PR, une fois ouverte : le ticket est livré */
  pr: { numero: number; url: string; etat: 'OPEN' | 'MERGED' | 'CLOSED' | '' } | null
}

/** L'aperçu de la PR d'un ticket, avant de l'ouvrir. */
export type ApercuPR =
  | {
      ok: true
      titre: string
      corps: string
      branche: string
      base: string
      commits: number
      nonCommites: number
      lecon: string | null
      ident: string
    }
  | { ok: false; raison: string }

export type ResultatPR =
  | { ok: true; url: string; numero: number; etat: 'OPEN' | 'MERGED' | 'CLOSED'; existait: boolean; lecon: boolean }
  | { ok: false; erreur: string; lecon: boolean }

/** Une version d'un document du workflow, gardée en base. */
export type VersionDocument = {
  id: number
  ticket: string
  /** relatif au dossier de travail du ticket */
  chemin: string
  type: 'plan' | 'journal' | 'autre'
  contenu: string
  empreinte: string
  ecrit_le: string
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
  installedSkills: (): Promise<{ name: string; ou: string }[]> => ipcRenderer.invoke('settingsFile:skills'),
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
  /** Le titre et le corps de la PR d'un ticket, construits depuis ses données ; rien n'est envoyé. */
  apercuPR: (id: string): Promise<ApercuPR> => ipcRenderer.invoke('pr:apercu', id),
  /** Pousse la branche et ouvre la PR ; la leçon, si elle est donnée, part d'abord dans CLAUDE.md. */
  ouvrirPR: (id: string, d: { titre: string; corps: string; lecon: string | null }): Promise<ResultatPR> =>
    ipcRenderer.invoke('pr:ouvrir', id, d),
  /** Toutes les versions d'un document gardé par l'atelier, de la plus ancienne à la plus récente. */
  versions: (ticket: string, chemin: string): Promise<VersionDocument[]> =>
    ipcRenderer.invoke('documents:versions', ticket, chemin),
  /** Oublier une session pour en ouvrir une neuve, avec le rôle du jour. */
  oublierSession: (ticket: string, phase: SessionPhase): Promise<void> =>
    ipcRenderer.invoke('session:forget', ticket, phase),
  /**
   * Le fil d'une session d'un ticket, à partir du rang `depuis`. Une
   * `generation` qui change veut dire : le fil est reparti de zéro. `etapes` :
   * le nom lisible des étapes, d'après la fiche.
   */
  lireFil: (
    ticket: string,
    depuis?: number,
    phase?: SessionPhase,
  ): Promise<{ generation: string; total: number; evenements: Evenement[]; etapes: Record<string, string> }> =>
    ipcRenderer.invoke('fil:lire', ticket, depuis, phase),
  /** Changer le type d'un ticket à la main. */
  changerType: (id: string, type: TicketType): Promise<void> =>
    ipcRenderer.invoke('ticket:type', id, type),
  /** Écrire le ticket à la main. Son titre se relit sur sa première ligne. */
  ecrireTicket: (id: string, corps: string): Promise<void> =>
    ipcRenderer.invoke('ticket:ecrire', id, corps),
  /** Ce que la mise au propre et le workflow reçoivent avant de commencer. */
  promptsApercu: (
    type: TicketType,
  ): Promise<{ nom: string; role: string; consigne: string; outils: string; ecrit: boolean }[]> =>
    ipcRenderer.invoke('prompts:apercu', type),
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
  /** Ce qu'une session a consommé en tout, sous-agents compris. */
  consommation: (
    session: string,
  ): Promise<{ total: number; principal: Usage; sousAgents: Usage; nbSousAgents: number } | null> =>
    ipcRenderer.invoke('session:consommation', session),
  /** Démarrer la mise au propre d'un ticket, sans monter de terminal. */
  lancerMiseAuPropre: (id: string): Promise<void> => ipcRenderer.invoke('miseAuPropre:lancer', id),
  /** Lancer le workflow du ticket : une session, qui enchaîne les skills de sa fiche. */
  lancerWorkflow: (id: string): Promise<{ ok: boolean; raison: string }> =>
    ipcRenderer.invoke('ticket:lancer', id),
  /** La démo du ticket : ses tentatives, la plus récente d'abord, et son rang dans la file. */
  demo: (ticket: string): Promise<{ rang: number | null; tentatives: TentativeDemo[] }> =>
    ipcRenderer.invoke('demo:lire', ticket),
  /** « Lancer la démo maintenant » : elle passe devant ; celle qui tourne n'est pas coupée. */
  lancerDemo: (ticket: string): Promise<{ ok: boolean; raison: string }> =>
    ipcRenderer.invoke('demo:lancer', ticket),
  /** La fiche d'un projet, nulle tant que personne ne l'a écrite. */
  ficheProjet: (projet: string): Promise<FicheProjet | null> => ipcRenderer.invoke('ficheProjet:lire', projet),
  ecrireFicheProjet: (
    projet: string,
    f: Pick<FicheProjet, 'view' | 'launch' | 'url' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'>,
  ): Promise<FicheProjet> => ipcRenderer.invoke('ficheProjet:ecrire', projet, f),
  /** Les modifications acceptées d'une fiche, la plus récente d'abord, avec qui les a proposées. */
  historiqueFiche: (projet: string): Promise<(ModificationFiche & { qui: string })[]> =>
    ipcRenderer.invoke('ficheProjet:historique', projet),
  /** Revenir à ce qu'un champ valait avant une modification ; une ligne de plus dans l'historique. */
  revenirAvantModification: (id: number): Promise<void> => ipcRenderer.invoke('ficheProjet:revenir', id),
  /** Mettre en prod : une livraison de ces tickets, pour ce projet. */
  lancerLivraison: (projet: string, tickets: string[]): Promise<{ ok: boolean; raison: string; id?: number }> =>
    ipcRenderer.invoke('livraison:lancer', projet, tickets),
  /** Les livraisons en cours (et si elles attendent une réponse), et les tickets déjà livrés. */
  etatLivraisons: (): Promise<{
    enCours: (LivraisonRow & { nom: string; tickets: string[]; attend: boolean })[]
    livres: string[]
  }> => ipcRenderer.invoke('livraison:etat'),
  /** Une livraison, pour sa vue ; nulle si elle n'existe pas. */
  livraison: (id: number): Promise<(LivraisonRow & { nom: string; tickets: string[]; vivante: boolean }) | null> =>
    ipcRenderer.invoke('livraison:lire', id),
  /** Arrêter une livraison en cours : notée échouée, sa session coupée. */
  arreterLivraison: (id: number): Promise<void> => ipcRenderer.invoke('livraison:arreter', id),
  /** L'icône d'un projet : l'image choisie, sinon celle de l'app trouvée dans le dépôt, sinon nulle. */
  iconeProjet: (projet: string): Promise<{ source: 'image' | 'depot'; url: string } | null> =>
    ipcRenderer.invoke('projet:icone', projet),
  /** Garder une image pour un projet ; refuse ce qui n'est pas une image ou dépasse 2 Mo. */
  poserIconeProjet: (projet: string, octets: Uint8Array, type: string): Promise<{ ok: boolean; raison: string }> =>
    ipcRenderer.invoke('projet:poserIcone', projet, octets, type),
  /** Revenir à l'icône du dépôt. */
  retirerIconeProjet: (projet: string): Promise<void> => ipcRenderer.invoke('projet:retirerIcone', projet),
  /** Les fichiers Figma liés à un projet. */
  fichiersFigma: (projet: string): Promise<FichierFigma[]> => ipcRenderer.invoke('figma:projet', projet),
  /** Lier un fichier Figma à un projet ; rend la liste à jour. Refuse ce qui n'est pas un lien Figma. */
  ajouterFigma: (projet: string, nom: string, lien: string): Promise<FichierFigma[]> =>
    ipcRenderer.invoke('figma:ajouter', projet, nom, lien),
  retirerFigma: (id: number): Promise<void> => ipcRenderer.invoke('figma:retirer', id),
  /** L'écran Figma d'un ticket ; vide pour l'effacer. */
  lierFigmaTicket: (id: string, lien: string): Promise<void> => ipcRenderer.invoke('figma:ticket', id, lien),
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
  /** Ce que la branche du ticket apporte depuis sa base : commits, +N −M. */
  repoBranche: (
    cwd: string,
  ): Promise<{
    base: string
    commits: number
    ajouts: number
    retraits: number
    premier: string | null
    dernier: string | null
  } | null> => ipcRenderer.invoke('repo:branche', cwd),
  /** Le diff de la branche, façon « Files changed » : commits, fichiers, non-commité. */
  repoDiffBranche: (cwd: string): Promise<DiffBranche | null> =>
    ipcRenderer.invoke('repo:diffBranche', cwd),
  /** Le diff d'un fichier, lu quand on le déplie. */
  repoDiffFichier: (
    cwd: string,
    chemin: string,
    depuis: 'branche' | 'travail',
  ): Promise<{ texte: string; coupe: boolean }> =>
    ipcRenderer.invoke('repo:diffFichier', cwd, chemin, depuis),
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

  /** Les tickets dont une session attend une réponse. */
  enAttente: (): Promise<string[]> => ipcRenderer.invoke('tickets:enAttente'),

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
  openAtLine: (fichier: string, ligne: number, app: string): void =>
    ipcRenderer.send('openPanel:aLaLigne', fichier, ligne, app),
  editeurDefaut: (): Promise<string> => ipcRenderer.invoke('openPanel:editeurDefaut'),
  setEditeurDefaut: (id: string): Promise<void> => ipcRenderer.invoke('openPanel:setEditeurDefaut', id),
  copyToClipboard: (text: string): void => ipcRenderer.send('openPanel:copyToClipboard', text),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
