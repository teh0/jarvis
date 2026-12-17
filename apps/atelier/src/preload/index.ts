import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { UpdateState } from '../shared/update.js'
import type { IconSettings, ProjectIcon } from '../shared/projectIcon.js'
import type { RepoState, Survey, Project, Editor, GhState, RepoLink, BranchDiff, DiffRange, FileContent, FolderEntry, Memory, Usage, ScreenRequest, ProjectOverviewData } from '../shared/types.js'
import type { TicketRow } from '../shared/entities.js'
import type { GhLoginView } from '../shared/githubLogin.js'
import type { McpContext, McpServer } from '../shared/mcp.js'
import type { Ask } from '../shared/entities.js'
import type { ChatRecord } from '../shared/chat.js'
import type { ApplyEvent } from '../shared/applySteps.js'
import type { DiscussionState } from '../shared/discussion.js'
import type { Effort, ModelChoice, SessionAgents } from '../shared/models.js'
import type { Appearance } from '../shared/appearance.js'
import type { DemoRow, DemoStepRow } from '../shared/demo.js'
import type { HomeData } from '../shared/home.js'
import type { FigmaAccount, FigmaDisplayState, FigmaFile } from '../shared/figma.js'
import type { TelegramStatus } from '../shared/telegram.js'
import type { CatalogueAnalysis, CatalogueApp, CatalogueReply } from '../shared/catalogue.js'
import type { TodoItem } from '../shared/todos.mjs'

/** A demo attempt, with its steps and each one's duration. */
export type DemoAttempt = DemoRow & { steps: (DemoStepRow & { duration: number | null })[] }

/** What the atelier sees of a ticket's folder: its pending questions. */
type Draft = { asks: Ask[] }

/** The only surface the renderer sees of the system. Nothing else gets through. */
const atelier = {
  survey: (): Promise<Survey> => ipcRenderer.invoke('inventory:survey'),
  projects: (): Promise<Project[]> => ipcRenderer.invoke('projects:list'),
  remove: (path: string): Promise<void> => ipcRenderer.invoke('projects:remove', path),
  roots: (): Promise<string[]> => ipcRenderer.invoke('settings:roots'),
  setRoots: (l: string[]): Promise<string[]> => ipcRenderer.invoke('settings:setRoots', l),
  /** The welcome, at first launch (shared/onboarding.ts). */
  onboarding: {
    /** Claude Code, GitHub's CLI, git and Node on this Mac: where, which version, how to install the missing. */
    tools: (): Promise<import('../shared/onboarding').ToolCheck[]> => ipcRenderer.invoke('onboarding:tools'),
    /** whether the welcome was finished or left */
    done: (): Promise<boolean> => ipcRenderer.invoke('onboarding:state'),
    finish: (): Promise<void> => ipcRenderer.invoke('onboarding:finish'),
  },
  /** Jarvis's workflows from brain, its agents and its skills (Réglages › Skills). */
  workflows: (): Promise<import('../shared/flow').Workflows | null> => ipcRenderer.invoke('settings:workflows'),
  skillText: (name: string): Promise<string | null> => ipcRenderer.invoke('settings:skillText', name),
  skillFile: (path: string): Promise<string | null> => ipcRenderer.invoke('settings:skillFile', path),
  gh: (): Promise<GhState> => ipcRenderer.invoke('github:state'),
  ghScopes: (): Promise<{ name: string; reason: string; required: boolean }[]> =>
    ipcRenderer.invoke('github:scopes'),
  ghLogin: (token: string): Promise<{ ok: boolean; reason: string | null }> =>
    ipcRenderer.invoke('github:login', token),
  /** Signing in to GitHub through the browser (main/githubLogin.ts): its state pushed on every change. */
  ghWebLogin: {
    start: (): Promise<void> => ipcRenderer.invoke('github:webLogin:start'),
    cancel: (): Promise<void> => ipcRenderer.invoke('github:webLogin:cancel'),
    state: (): Promise<GhLoginView> => ipcRenderer.invoke('github:webLogin:state'),
    /** the page where the code goes, opened again */
    open: (): Promise<void> => ipcRenderer.invoke('github:webLogin:open'),
    onChange: (f: (v: GhLoginView) => void): (() => void) => {
      const h = (_e: unknown, v: GhLoginView): void => f(v)
      ipcRenderer.on('github:webLogin', h)
      return () => ipcRenderer.off('github:webLogin', h)
    },
  },
  repoLinks: (slugs: string[]): Promise<RepoLink[]> => ipcRenderer.invoke('github:repoLinks', slugs),
  // A ticket's draft, and the session writing it with you.
  openDraft: (id: string): Promise<{ path: string; asks: Ask[] }> =>
    ipcRenderer.invoke('draft:open', id),
  /** What fills a session's window. */
  context: (
    session: string,
  ): Promise<{
    windowSize: number
    baseline: number
    conversation: number
    free: number
    model: string
    cost: number
  } | null> => ipcRenderer.invoke('session:context', session),
  /** What a session consumed in total, subagents included. */
  usage: (
    session: string,
  ): Promise<{ total: number; main: Usage; subagents: Usage; subagentCount: number; agents: { role: string; description: string; tokens: number }[] } | null> =>
    ipcRenderer.invoke('session:usage', session),
  /** The ticket's demo: its attempts, most recent first. */
  demo: (ticket: string): Promise<{ skill: boolean; attempts: DemoAttempt[] }> =>
    ipcRenderer.invoke('demo:read', ticket),
  /** A project's own session — the free discussion or the setup: open it (or get the running one), read it, stop it. */
  startProjectSession: (
    project: string,
    kind: 'discussion' | 'setup',
    revision = false,
    /** the discussion's message, from the chat */
    message = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => ipcRenderer.invoke('projectSession:start', project, kind, revision, message),
  /** Updating Jarvis.app: where it stands, and the three gestures. */
  updateState: (): Promise<UpdateState> => ipcRenderer.invoke('update:state'),
  checkUpdate: (): Promise<UpdateState> => ipcRenderer.invoke('update:check'),
  buildUpdate: (): Promise<UpdateState> => ipcRenderer.invoke('update:build'),
  installUpdate: (): Promise<void> => ipcRenderer.invoke('update:install'),
  /** A link that would have taken the window away: the screen asks where to open it. */
  onLinkNavigate: (f: (url: string) => void): (() => void) => {
    const h = (_e: unknown, url: string): void => f(url)
    ipcRenderer.on('link:navigate', h)
    return () => ipcRenderer.removeListener('link:navigate', h)
  },
  onUpdateState: (f: (s: UpdateState) => void): (() => void) => {
    const h = (_e: unknown, s: UpdateState): void => f(s)
    ipcRenderer.on('update:state', h)
    return () => ipcRenderer.removeListener('update:state', h)
  },
  /** The discussions' history (the "start a discussion" list): every project's, newest first. */
  discussions: (): Promise<{ session: string; project: string; title: string; created_at: string; updated_at: string; state: DiscussionState; /** its last words, one line */ excerpt: string }[]> =>
    ipcRenderer.invoke('discussion:list'),
  /** Resume a past discussion in its project's terminal. */
  openDiscussion: (project: string, session: string): Promise<{ ok: boolean; reason: string; key: string }> =>
    ipcRenderer.invoke('discussion:open', project, session),
  /** New discussion: the next message starts a fresh conversation. */
  newDiscussion: (project: string): Promise<void> => ipcRenderer.invoke('discussion:new', project),
  /** One piece of the foundation, as text (null if not written). */
  foundationFile: (project: string, file: string): Promise<string | null> => ipcRenderer.invoke('foundation:file', project, file),
  /** One discussion by its own session: its key, folder, whether it runs (a desktop window per mission). */
  discussionSession: (
    project: string,
    session: string,
  ): Promise<{ key: string; folder: string; session: string; alive: boolean; cwd: string } | null> =>
    ipcRenderer.invoke('discussion:read', project, session),
  projectSession: (
    project: string,
    kind: 'discussion' | 'setup',
  ): Promise<{ key: string; folder: string; session: string; alive: boolean; cwd: string } | null> =>
    ipcRenderer.invoke('projectSession:read', project, kind),
  /** Jarvis in the chat (main/chat.ts): its conversation so far, a message, stop, and each record live. */
  chat: {
    read: (key: string, project: string, closed = ''): Promise<{ records: ChatRecord[]; busy: boolean }> =>
      ipcRenderer.invoke('chat:read', key, project, closed),
    send: (key: string, text: string, images: { mediaType: string; data: string }[] = []): Promise<boolean> =>
      ipcRenderer.invoke('chat:send', key, text, images),
    stop: (key: string): Promise<void> => ipcRenderer.invoke('chat:stop', key),
    /** The model a conversation runs on, and its effort; null before it is opened. */
    model: (key: string): Promise<{ model: string; effort: Effort | '' } | null> => ipcRenderer.invoke('chat:model', key),
    /** Another model or effort for a conversation, from its next answer. */
    setModel: (key: string, model: string, effort: Effort | ''): Promise<void> => ipcRenderer.invoke('chat:setModel', key, model, effort),
    /** the skills its `/` offers (main/chat.ts, `commandsOf`) */
    commands: (key: string): Promise<import('../shared/chat').ChatCommand[]> => ipcRenderer.invoke('chat:commands', key),
    /** Stop one subagent of the session, the rest going on. */
    stopTask: (key: string, taskId: string): Promise<void> => ipcRenderer.invoke('chat:stopTask', key, taskId),
    /** Continue on the phone, in the Claude app (main/away.ts): false and why when it can't now. */
    away: (key: string, name: string): Promise<{ ok: true; url: string } | { ok: false; why: 'busy' | 'empty' | 'failed' }> => ipcRenderer.invoke('chat:away', key, name),
    /** Take the conversation back from the phone. */
    comeBack: (key: string): Promise<void> => ipcRenderer.invoke('chat:comeBack', key),
    /** Stop everything: the session and all it runs stop; the next message resumes it. */
    halt: (key: string): Promise<void> => ipcRenderer.invoke('chat:halt', key),
    /** Put in the background what the turn waits on (Ctrl+B): the command or subagent a call started, else all of them. */
    background: (key: string, toolUseId?: string): Promise<boolean> => ipcRenderer.invoke('chat:background', key, toolUseId),
    /** The Claude session behind a chat: what it consumed is read from it. */
    session: (key: string, closed = ''): Promise<string> => ipcRenderer.invoke('chat:session', key, closed),
    /** What a subagent did, from its own transcript. */
    agent: (key: string, callId: string, project: string): Promise<ChatRecord[]> => ipcRenderer.invoke('chat:agent', key, callId, project),
    onRecord: (f: (key: string, r: ChatRecord) => void): (() => void) => {
      const h = (_e: unknown, key: string, r: ChatRecord): void => f(key, r)
      ipcRenderer.on('chat:record', h)
      return () => ipcRenderer.off('chat:record', h)
    },
    /** The MCP servers' requests the sessions wait on (shared/elicitation.ts), and when they change. */
    elicitations: (): Promise<import('../shared/elicitation').Elicitation[]> => ipcRenderer.invoke('chat:elicitations'),
    onElicitations: (f: () => void): (() => void) => {
      const h = (): void => f()
      ipcRenderer.on('chat:elicitations', h)
      return () => ipcRenderer.off('chat:elicitations', h)
    },
    /** The person's answer on a request's card: false when it no longer waits, or its form isn't filled. */
    answerElicitation: (id: number, action: import('../shared/elicitation').ElicitAction, values: import('../shared/elicitation').ElicitValues = {}): Promise<boolean> =>
      ipcRenderer.invoke('chat:elicitationAnswer', id, action, values),
  },
  /** What a ticket's sessions read and write (main/trail.ts): all of it so far, then each call as it lands. */
  trail: {
    open: (id: string): Promise<import('../shared/trail').TrailEvent[]> => ipcRenderer.invoke('trail:open', id),
    close: (id: string): Promise<void> => ipcRenderer.invoke('trail:close', id),
    onAdd: (f: (id: string, events: import('../shared/trail').TrailEvent[]) => void): (() => void) => {
      const h = (_e: unknown, id: string, events: import('../shared/trail').TrailEvent[]): void => f(id, events)
      ipcRenderer.on('trail:add', h)
      return () => ipcRenderer.off('trail:add', h)
    },
  },
  models: (): Promise<ModelChoice[]> => ipcRenderer.invoke('settings:models'),
  /** The theme and density kept in the settings, read at once (before the first paint). */
  appearanceNow: (): Appearance => ipcRenderer.sendSync('settings:appearanceNow'),
  setAppearance: (change: Partial<Appearance>): Promise<Appearance> => ipcRenderer.invoke('settings:setAppearance', change),
  sessionAgents: (): Promise<SessionAgents> => ipcRenderer.invoke('settings:sessionAgents'),
  setSessionAgents: (m: Partial<SessionAgents>): Promise<SessionAgents> => ipcRenderer.invoke('settings:setSessionAgents', m),
  stopProjectSession: (project: string, kind: 'discussion' | 'setup'): Promise<void> =>
    ipcRenderer.invoke('projectSession:stop', project, kind),
  /** The tunnel that brings a project in: the repositories on this Mac, then the project made. */
  tunnel: {
    repos: (): Promise<{ path: string; name: string; touchedAt: number; inJarvis: string | null }[]> => ipcRenderer.invoke('tunnel:repos'),
    stacks: (path: string): Promise<string[]> => ipcRenderer.invoke('tunnel:stacks', path),
    pick: (): Promise<{ path: string; isRepo: boolean; inside: string[] } | null> => ipcRenderer.invoke('tunnel:pick'),
    makeRepo: (path: string): Promise<void> => ipcRenderer.invoke('tunnel:makeRepo', path),
    create: (primary: string, secondaries: string[]): Promise<import('../shared/types').Project | null> =>
      ipcRenderer.invoke('tunnel:create', primary, secondaries),
    /** Create a project: an empty folder, picked or made in the Mac's dialog. */
    pickEmpty: (): Promise<{ path: string; empty: boolean } | null> => ipcRenderer.invoke('tunnel:pickEmpty'),
    /** Whether a repo was already set up for Jarvis: its `.jarvis/` and the pieces in it. */
    prepared: (path: string): Promise<{ prepared: boolean; pieces: string[] }> => ipcRenderer.invoke('tunnel:prepared', path),
    /** 'Remake an app': an App Store app by its id — its name, seller and icon (a data address) — or null if unknown. */
    storeApp: (id: string): Promise<{ id: string; name: string; seller: string; icon: string } | null> => ipcRenderer.invoke('tunnel:storeApp', id),
    /** 'On GitHub': the person's repos and their organisations', each with its clone here if any. */
    github: (fresh = false): Promise<import('../shared/githubRepos').GithubList> => ipcRenderer.invoke('tunnel:github', fresh),
    /** Where a GitHub repo is cloned by default. */
    cloneTarget: (slug: string): Promise<string> => ipcRenderer.invoke('tunnel:cloneTarget', slug),
    /** Whether a folder can take a project: free, empty, or taken. */
    place: (path: string): Promise<'free' | 'empty' | 'taken'> => ipcRenderer.invoke('tunnel:place', path),
    /** The folder a new project's folder goes in by default. */
    newRoot: (): Promise<string> => ipcRenderer.invoke('tunnel:newRoot'),
    clone: (slug: string, dest: string): Promise<import('../shared/githubRepos').CloneResult> => ipcRenderer.invoke('tunnel:clone', slug, dest),
    cancelClone: (): Promise<void> => ipcRenderer.invoke('tunnel:cancelClone'),
    onCloneProgress: (f: (p: import('../shared/githubRepos').CloneProgress) => void): (() => void) => {
      const h = (_e: unknown, p: import('../shared/githubRepos').CloneProgress): void => f(p)
      ipcRenderer.on('tunnel:cloneProgress', h)
      return () => ipcRenderer.off('tunnel:cloneProgress', h)
    },
  },
  /** The setup screen: the setup's state, the map its session draws (project_sketch), a word to it. */
  mission: {
    ofSession: (session: string): Promise<import('../shared/entities').MissionView | null> => ipcRenderer.invoke('mission:ofSession', session),
    /** the mission a ticket belongs to: its project and its brain's session */
    ofTicket: (ticket: string): Promise<{ project: string; session: string } | null> => ipcRenderer.invoke('mission:ofTicket', ticket),
    list: (project: string): Promise<(import('../shared/entities').MissionView & { state: import('../shared/discussion').DiscussionState })[]> =>
      ipcRenderer.invoke('mission:list', project),
    /** what reached where: the project's stages, the mission's shipments, each ticket stage by stage */
    releases: (mission: string): Promise<import('../shared/releases').MissionReleases | null> => ipcRenderer.invoke('mission:releases', mission),
    /** its gallery: what the person or its brain kept from the conversation, the newest first */
    gallery: (mission: string): Promise<import('../shared/gallery.mjs').GalleryItem[]> => ipcRenderer.invoke('gallery:list', mission),
    /** keep a media of its conversation: a diagram or a chart by its source, a picture by where it was shown (`src`) */
    keep: (k: { mission: string; kind: string; title: string; source?: string; src?: string }): Promise<{ item: import('../shared/gallery.mjs').GalleryItem } | { error: string }> =>
      ipcRenderer.invoke('gallery:keep', k),
    /** remove an item from its gallery */
    unkeep: (id: string): Promise<void> => ipcRenderer.invoke('gallery:drop', id),
    /** when the project last shipped (ISO), by its release agent's records; null before the first */
    lastShipment: (project: string): Promise<string | null> => ipcRenderer.invoke('project:lastShipment', project),
  },
  /** A project's « À faire » (main/todos.ts): its lines, to do the newest first then done the last done first, and when a project's list moved. */
  todos: {
    list: (project: string): Promise<TodoItem[]> => ipcRenderer.invoke('todos:list', project),
    /** a line added; null when its text is empty */
    add: (project: string, text: string): Promise<TodoItem | null> => ipcRenderer.invoke('todos:add', project, text),
    /** its text changed (an empty one changes nothing), or ticked, or unticked */
    update: (id: number, change: { text?: string; done?: boolean }): Promise<TodoItem | null> => ipcRenderer.invoke('todos:update', id, change),
    remove: (id: number): Promise<void> => ipcRenderer.invoke('todos:remove', id),
    /** a project's list moved: from its page, or a session noted a line */
    onChange: (f: (project: string) => void): (() => void) => {
      const h = (_e: unknown, project: string): void => f(project)
      ipcRenderer.on('todos:changed', h)
      return () => ipcRenderer.off('todos:changed', h)
    },
  },
  /** A page of the right-hand panel in a window of its own; `place` keeps its storage (a project's pages). */
  popOut: (url: string, title: string, place: string): Promise<void> => ipcRenderer.invoke('panel:popOut', url, title, place),
  /** an image pasted into an answer, kept as a file: its path, or null when it isn't an image */
  keepAnswerImage: (data: string, mediaType: string): Promise<string | null> => ipcRenderer.invoke('answer:keepImage', data, mediaType),
  /** The Design page's index: each deliverable of `.jarvis/design/`, done or not (shared/designDeliverables.ts). */
  designIndex: (project: string): Promise<import('../shared/designDeliverables').DesignIndex> => ipcRenderer.invoke('design:index', project),
  /** The project's Figma files (its foundation's `figma:`), as Figma has them now (shared/designFigma.ts); null without one. */
  designFigma: (project: string): Promise<import('../shared/designFigma').FigmaView | null> => ipcRenderer.invoke('design:figma', project),
  /** One deliverable's canvas: its files drawn (shared/canvas.ts) to fill a view of that `aspect`, with its notes' text. */
  designCanvas: (project: string, deliverable: string, aspect?: number): Promise<import('../shared/canvas').DesignCanvas> => ipcRenderer.invoke('design:canvas', project, deliverable, aspect),
  /** A page of the canvas as a picture, drawn once per change; null when it can't be. */
  /** a question's pictures, checked and read in the project (main/questionVisuals.ts); null for a project Jarvis doesn't know */
  questionVisuals: (project: string, cwd: string, paths: string[], canvas?: { deliverable: string; section?: string }): Promise<import('../shared/questionVisuals').QuestionVisuals | null> =>
    ipcRenderer.invoke('question:visuals', project, cwd, paths, canvas),
  designSnapshot: (slug: string, f: Pick<import('../shared/canvas').CanvasFrame, 'file' | 'kind' | 'stamp' | 'width' | 'height'>): Promise<string | null> => ipcRenderer.invoke('design:snapshot', slug, f),
  /** A page on the disk inside a project: a stamp that changes with it or what lies beside it, empty elsewhere. */
  fileStamp: (path: string): Promise<string> => ipcRenderer.invoke('file:stamp', path),
  /** A `tokens.json`'s sheet (its path from `.jarvis/design/`) as a file, for the browser panel. */
  designSheet: (project: string, file: string): Promise<string | null> => ipcRenderer.invoke('design:sheet', project, file),
  /** A diagram's source (`.mmd`, its path from `.jarvis/design/`), its project by its slug; null when it isn't one. */
  designRead: (slug: string, file: string): Promise<string | null> => ipcRenderer.invoke('design:read', slug, file),
  /** A diagram's source saved from the flow view; false when refused. */
  designWrite: (project: string, file: string, text: string): Promise<boolean> => ipcRenderer.invoke('design:write', project, file, text),
  /**
   * Taking the design out (main/designExport.ts): an item of the canvas saved in a format of its kind or copied, a
   * deliverable as a zip, the logo's variants; each save through the save dialog. `size`: a page's frame; `drawing`: a
   * diagram's SVG as the screen draws it.
   */
  designExport: {
    item: (project: string, file: string, format: import('../shared/designExport').ExportFormat, size?: { width: number; height: number }, drawing?: import('../shared/designExport').Drawing): Promise<import('../shared/designExport').ExportResult> =>
      ipcRenderer.invoke('design:exportItem', project, file, format, size, drawing),
    copy: (project: string, file: string, size?: { width: number; height: number }, drawing?: import('../shared/designExport').Drawing): Promise<{ copied: 'image' | 'text' } | { error: string }> =>
      ipcRenderer.invoke('design:copyItem', project, file, size, drawing),
    deliverable: (project: string, id: string): Promise<import('../shared/designExport').ExportResult> => ipcRenderer.invoke('design:exportDeliverable', project, id),
    logoMarks: (project: string): Promise<string[]> => ipcRenderer.invoke('design:logoMarks', project),
    logo: (project: string, o: { file: string; mark: string | null; ground: string; as: 'zip' | 'folder' }): Promise<import('../shared/designExport').ExportResult> => ipcRenderer.invoke('design:exportLogo', project, o),
    /** a file of the design shown in the Finder */
    reveal: (project: string, file: string): void => ipcRenderer.send('design:reveal', project, file),
    /** a file an export just saved shown in the Finder */
    revealSaved: (path: string): void => ipcRenderer.send('design:revealSaved', path),
  },
  /** The app's development gallery (main/designGallery.ts): built and its entries listed, an entry or `/` opened live in the Simulateur panel; the captures taken in the background. */
  designGallery: {
    build: (project: string): Promise<void> => ipcRenderer.invoke('design:galleryBuild', project),
    open: (project: string, entry: string, mode?: string): Promise<void> => ipcRenderer.invoke('design:galleryOpen', project, entry, mode),
    capture: (project: string, entry?: string): Promise<void> => ipcRenderer.invoke('design:galleryCapture', project, entry),
    status: (project: string): Promise<import('../shared/designGallery').GalleryStatus | null> => ipcRenderer.invoke('design:galleryStatus', project),
    onStatus: (f: (s: import('../shared/designGallery').GalleryStatus) => void): (() => void) => {
      const h = (_e: unknown, s: import('../shared/designGallery').GalleryStatus): void => f(s)
      ipcRenderer.on('design:gallery', h)
      return () => ipcRenderer.off('design:gallery', h)
    },
  },
  setupView: {
    sketch: (project: string): Promise<import('../shared/sketch').ProjectSketch> => ipcRenderer.invoke('setupView:sketch', project),
    say: (project: string, text: string): Promise<void> => ipcRenderer.invoke('setupView:say', project, text),
    /** the person ends a setup stopped at its flow's last step; false before it */
    finish: (project: string): Promise<boolean> => ipcRenderer.invoke('setupView:finish', project),
    /** the setup's folder as an IDE shows it */
    files: (project: string): Promise<FolderEntry[]> => ipcRenderer.invoke('setupView:files', project),
    /** what applying the setup's changes would send to main */
    applyPreview: (project: string): Promise<{ commits: number; folders: string[]; dirty: boolean; base: string; remote: boolean }> => ipcRenderer.invoke('setup:applyPreview', project),
    /** the person's click: the setup's branch pushed, its PR opened (or, no remote, merged here) */
    apply: (project: string): Promise<{ ok: boolean; reason: string; url: string }> => ipcRenderer.invoke('setup:apply', project),
    /** a project with no remote: merged here, then pushed to a new GitHub repository */
    publish: (project: string, owner: string, name: string, visibility: 'private' | 'public'): Promise<{ ok: boolean; reason: string; url: string }> =>
      ipcRenderer.invoke('setup:publish', project, owner, name, visibility),
    owners: (): Promise<string[]> => ipcRenderer.invoke('github:owners'),
    /** each step of applying or publishing, as it starts, ends or fails */
    onStep: (f: (project: string, step: ApplyEvent) => void): (() => void) => {
      const h = (_e: unknown, project: string, step: ApplyEvent): void => f(project, step)
      ipcRenderer.on('setup:step', h)
      return () => void ipcRenderer.removeListener('setup:step', h)
    },
  },
  /** Whether each MCP server of a repo really works for its sessions (shared/mcpHealth.ts); `force` tries them again now. */
  mcpHealth: (repo: string, force = false): Promise<Record<string, import('../shared/mcpHealth').McpHealth>> => ipcRenderer.invoke('mcp:health', repo, force),
  /** Jarvis's MCP servers for every project, and those a project turned off for itself (main/mcp.ts globalFile). */
  mcpGlobals: (project = ''): Promise<{ file: string; servers: Record<string, import('../shared/mcp').McpServer>; off: string[] }> => ipcRenderer.invoke('mcp:globals', project),
  /** Whether each of them works, with a project's secrets (or those given to every project); `force` tries them now. */
  mcpGlobalHealth: (project = '', force = false): Promise<Record<string, import('../shared/mcpHealth').McpHealth>> => ipcRenderer.invoke('mcp:globalHealth', project, force),
  mcpSetOff: (project: string, name: string, off: boolean): Promise<void> => ipcRenderer.invoke('mcp:setOff', project, name, off),
  mcpRemoveGlobal: (name: string): Promise<void> => ipcRenderer.invoke('mcp:removeGlobal', name),
  /** A catalogue's server that needs no value, added to Jarvis's list for every project: its name there, null if refused. */
  mcpAddGlobal: (id: string): Promise<string | null> => ipcRenderer.invoke('mcp:addGlobal', id),
  /** A list of MCP servers changed (a session's mcp_add or mcp_remove, a global server removed): read them again. */
  onMcpChanged: (f: () => void): (() => void) => {
    const h = (): void => f()
    ipcRenderer.on('mcp:changed', h)
    return () => ipcRenderer.off('mcp:changed', h)
  },
  /** A session's MCP servers in trouble, as Claude tells it (shared/mcpAlerts.ts), and when they change. */
  mcpAlerts: (key: string): Promise<import('../shared/mcpAlerts').McpAlert[]> => ipcRenderer.invoke('mcp:alerts', key),
  onMcpAlerts: (f: (key: string) => void): (() => void) => {
    const h = (_e: unknown, key: string): void => f(key)
    ipcRenderer.on('mcp:alerts', h)
    return () => ipcRenderer.off('mcp:alerts', h)
  },
  /**
   * Sign into a server that logs in by the browser (main/mcpSignIn.ts): its page in a window of Jarvis, in the
   * conversation's own session when `chatKey` names a running one.
   */
  mcpLogin: (project: string, name: string, chatKey = ''): Promise<import('../shared/mcpLogin').LoginResult> => ipcRenderer.invoke('mcp:login', project, name, chatKey),
  /** The sessions waiting on a sign-in (`mcp_login`), a card each, and when they change. */
  mcpLoginAsks: (): Promise<import('../shared/mcpLogin').LoginAsk[]> => ipcRenderer.invoke('mcp:loginAsks'),
  onMcpLoginAsks: (f: () => void): (() => void) => {
    const h = (): void => f()
    ipcRenderer.on('mcp:loginAsks', h)
    return () => ipcRenderer.off('mcp:loginAsks', h)
  },
  /** The person signs in from a card, or declines: the session gets the result. */
  mcpLoginAnswer: (id: number, go: boolean): Promise<import('../shared/mcpLogin').LoginResult | null> => ipcRenderer.invoke('mcp:loginAnswer', id, go),
  mcpLoginReopen: (id: number): Promise<boolean> => ipcRenderer.invoke('mcp:loginReopen', id),
  mcpLoginStop: (id: number): Promise<void> => ipcRenderer.invoke('mcp:loginStop', id),
  /**
   * Jarvis's vault (« Coffre de Jarvis »): names only on the screen; values go in, never come back. A secret is this
   * project's (`project`) or every project's (`global`, project '').
   */
  secrets: {
    list: (project: string): Promise<{ name: string; scope: 'project' | 'global'; off: boolean; updated_at: string; leaked_at: string | null }[]> =>
      ipcRenderer.invoke('secrets:list', project),
    /** the names each of the project's git-ignored `.env` files holds, never a value */
    envNames: (project: string): Promise<{ file: string; names: { name: string; leaked_at: string | null }[] }[]> => ipcRenderer.invoke('secrets:envNames', project),
    set: (scope: 'project' | 'global', project: string, name: string, value: string): Promise<{ ok: boolean; reason: string }> =>
      ipcRenderer.invoke('secrets:set', scope, project, name, value),
    remove: (scope: 'project' | 'global', project: string, name: string): Promise<void> => ipcRenderer.invoke('secrets:remove', scope, project, name),
    /** onto the clipboard, decrypted in the main process: the value never reaches the screen */
    copy: (scope: 'project' | 'global', project: string, name: string): Promise<boolean> => ipcRenderer.invoke('secrets:copy', scope, project, name),
    /** a global secret switched off for one project, or on again */
    setOff: (project: string, name: string, off: boolean): Promise<void> => ipcRenderer.invoke('secrets:setOff', project, name, off),
    requests: (): Promise<{ id: number; project: string; folder: string; session: string; name: string; why: string; file: string | null; scope: 'project' | 'global'; created_at: string; inEnv: string[] }[]> =>
      ipcRenderer.invoke('secrets:requests'),
    answer: (id: number, value: string | null): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('secrets:answer', id, value),
    /** Answer with one of the project's `.env` files that already holds it: nothing copied, the session loads that file. */
    answerFromEnv: (id: number, file: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('secrets:answerFromEnv', id, file),
  },
  /** A project's memory: what its sessions learnt, as Claude Code keeps it. */
  memories: (project: string): Promise<Memory[]> => ipcRenderer.invoke('memory:list', project),
  writeMemory: (project: string, file: string, text: string): Promise<boolean> => ipcRenderer.invoke('memory:write', project, file, text),
  removeMemory: (project: string, file: string): Promise<boolean> => ipcRenderer.invoke('memory:remove', project, file),
  /** A project's decisions (ADRs) and its glossary, for its page. */
  decisions: (project: string): Promise<{ file: string; number: number; title: string; status: string; body: string }[]> =>
    ipcRenderer.invoke('decisions:list', project),
  glossary: (project: string): Promise<{ file: string; text: string } | null> => ipcRenderer.invoke('glossary:read', project),
  /** A project's foundation (.jarvis/), from its repo or from the setup's worktree. */
  foundation: (
    project: string,
  ): Promise<{
    source: 'repo' | 'setup' | null
    foundation: {
      name: string
      version: number
      parts: { path: string; role: string; see: string; url: string; needs: string[]; install: string; run: string; verify: string }[]
      figma: { name: string; url: string }[]
    } | null
    error: string
    texts: string[]
    agents: boolean
  }> => ipcRenderer.invoke('foundation:read', project),

  /** A project's default branch against its remote, read again at most once a minute unless `force` (shared/mainSync.ts). */
  mainSync: (project: string, force = false): Promise<import('../shared/mainSync').MainSync> => ipcRenderer.invoke('main:sync', project, force),
  /** « Mettre à jour main »: a fast-forward only, or why not. */
  updateMain: (project: string): Promise<{ ok: boolean; refusal: import('../shared/mainSync').UpdateRefusal; reason: string; sync: import('../shared/mainSync').MainSync }> =>
    ipcRenderer.invoke('main:update', project),
  /** What the conversation's result cards read: a PR as GitHub has it (a minute kept, `force` sooner), a commit's count, a page's look. */
  card: {
    pr: (url: string, force = false): Promise<import('../shared/prCard').PrCard | null> => ipcRenderer.invoke('card:pr', url, force),
    commit: (cwd: string, sha: string): Promise<{ files: number; plus: number; minus: number } | null> => ipcRenderer.invoke('card:commit', cwd, sha),
    page: (url: string): Promise<{ icon: string; shot: string }> => ipcRenderer.invoke('card:page', url),
    /** the browser panel has shown a page: its webview's contents, its address, its icon's address */
    keepPage: (id: number, url: string, icon: string): void => ipcRenderer.send('card:keepPage', id, url, icon),
    onPage: (f: (key: string) => void): (() => void) => {
      const h = (_e: unknown, key: string): void => f(key)
      ipcRenderer.on('page:looked', h)
      return () => ipcRenderer.off('page:looked', h)
    },
  },
  /** What a project is in a sentence, its commits, its repo, its last delivery. */
  projectOverview: (project: string): Promise<ProjectOverviewData> =>
    ipcRenderer.invoke('project:overview', project),
  /** A project's icon: the image chosen, else the path its jarvis.yaml names, else what is found in the repo, else null. */
  projectIcon: (project: string): Promise<ProjectIcon | null> => ipcRenderer.invoke('project:icon', project),
  /** Where the icon comes from, the path named and whether it holds, what the repo gives by itself. */
  iconSettings: (project: string): Promise<IconSettings> => ipcRenderer.invoke('project:iconSettings', project),
  /** What a path of the repo would show, before it is written; or why it can't be the icon. */
  previewIconPath: (project: string, path: string): Promise<{ ok: true; icon: ProjectIcon } | { ok: false; reason: string }> =>
    ipcRenderer.invoke('project:previewIconPath', project, path),
  /** Name the icon by a path of the repo: written as `icon:` in its jarvis.yaml, left uncommitted. */
  setIconPath: (project: string, path: string): Promise<{ ok: boolean; reason: string; settings: IconSettings }> =>
    ipcRenderer.invoke('project:setIconPath', project, path),
  /** Back to the automatic search: `icon:` leaves the jarvis.yaml. */
  removeIconPath: (project: string): Promise<{ ok: boolean; reason: string; settings: IconSettings }> =>
    ipcRenderer.invoke('project:removeIconPath', project),
  /** The Mac's dialog, opened on the repo, images only: the file from the repo's root, null when cancelled. */
  pickIconFile: (project: string): Promise<{ ok: boolean; path: string; reason: string } | null> =>
    ipcRenderer.invoke('project:pickIconFile', project),
  /** Keep an image for a project; refuses anything that isn't an image or exceeds 2 MB. */
  setProjectIcon: (project: string, bytes: Uint8Array, type: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('project:setIcon', project, bytes, type),
  /** Go back to the repo's icon. */
  removeProjectIcon: (project: string): Promise<void> => ipcRenderer.invoke('project:removeIcon', project),
  /** The Figma files of a project: its jarvis.yaml's `figma:`, each with the account that reads it. */
  figmaFiles: (project: string): Promise<FigmaFile[]> => ipcRenderer.invoke('figma:project', project),
  /** Link a Figma file to a project (written in its jarvis.yaml); returns the updated list. Refuses anything that isn't a Figma link. */
  addFigmaFile: (project: string, name: string, link: string, account: number | null = null): Promise<FigmaFile[]> =>
    ipcRenderer.invoke('figma:add', project, name, link, account),
  /** Unlink a file, by its link (out of the project's jarvis.yaml); returns the updated list. */
  removeFigmaFile: (project: string, link: string): Promise<FigmaFile[]> => ipcRenderer.invoke('figma:remove', project, link),
  /** The account that reads a Figma file, by its link (kept in Jarvis, by file key). */
  setFigmaFileAccount: (link: string, account: number | null): Promise<void> =>
    ipcRenderer.invoke('figma:fileAccount', link, account),
  /** The Figma accounts: names, and who their token belongs to — never the token. */
  figmaAccounts: (): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accounts'),
  /** an account's token onto the clipboard, decrypted in the main process */
  copyFigmaToken: (id: number): Promise<boolean> => ipcRenderer.invoke('figma:copyToken', id),
  addFigmaAccount: (name: string): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accountAdd', name),
  removeFigmaAccount: (id: number): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accountRemove', id),
  /** Hand a token over once: tested by /v1/me, encrypted in the main process, never sent back. */
  addFigmaToken: (id: number, token: string, days: number): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('figma:tokenAdd', id, token, days),
  /** Ask Figma again: a 403 marks the token to be redone. */
  checkFigmaToken: (id: number): Promise<FigmaAccount | null> => ipcRenderer.invoke('figma:tokenCheck', id),
  removeFigmaToken: (id: number): Promise<void> => ipcRenderer.invoke('figma:tokenRemove', id),
  /** The Display check: is the account's web connection signed in? */
  figmaDisplay: (id: number): Promise<FigmaDisplayState> => ipcRenderer.invoke('figma:display', id),
  /** Open figma.com/login in the account's connection; resolves when the window closes. */
  figmaSignIn: (id: number): Promise<FigmaDisplayState> => ipcRenderer.invoke('figma:signIn', id),
  figmaSignOut: (id: number): Promise<void> => ipcRenderer.invoke('figma:signOut', id),
  /** A discussion asked to open its project's setup screen. */
  onSetupOpen: (f: (project: string) => void): (() => void) => {
    const h = (_e: unknown, project: string): void => f(project)
    ipcRenderer.on('setup:open', h)
    return () => ipcRenderer.off('setup:open', h)
  },
  /** Working folders that could go: how many, and how much room they take. */
  onPurgeOffer: (f: (o: { count: number; bytes: number }) => void): (() => void) => {
    const h = (_e: unknown, o: { count: number; bytes: number }): void => f(o)
    ipcRenderer.on('purge:offer', h)
    return () => ipcRenderer.off('purge:offer', h)
  },
  /** The task manager: each open conversation's memory, tokens and agents, and what Jarvis holds besides. */
  tasks: (): Promise<{
    sessions: {
      key: string
      session: string
      project: string
      projectName: string
      title: string
      mission: string
      busy: boolean
      state: '' | 'working' | 'asks'
      bytes: number
      tokens: number
      cost: number
      agents: { id: string; agent: string; description: string; step: string; ticket: string; startedAt: string; parent: string }[]
    }[]
    jarvisBytes: number
    totalBytes: number
  }> => ipcRenderer.invoke('tasks:read'),
  /** End a conversation's task: its session stops; reopened, it resumes. */
  endTask: (key: string): Promise<void> => ipcRenderer.invoke('tasks:end', key),
  /** The Claude plan as last read, and why there may be nothing (main/planUsage.ts): the user bar's gauge and its card. */
  plan: (): Promise<import('../shared/types').PlanReading> => ipcRenderer.invoke('plan:read'),
  /** The account changed in Réglages: its plan was read again. */
  onPlanChanged: (f: () => void): (() => void) => {
    const h = (): void => f()
    ipcRenderer.on('plan:changed', h)
    return () => ipcRenderer.off('plan:changed', h)
  },
  /** A mission or a discussion deleted from a right click: what its folder would lose, then the deletion itself; a discussion renamed. */
  channel: {
    risk: (project: string, session: string): Promise<{ folder: string; uncommitted: number; localCommits: number }> => ipcRenderer.invoke('channel:risk', project, session),
    delete: (project: string, session: string, force = false): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('channel:delete', project, session, force),
    rename: (project: string, session: string, title: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('channel:rename', project, session, title),
  },
  /** The conversations kept in the sidebar's « Favoris », by their session, the first marked first; and when they change. */
  favorites: {
    list: (): Promise<string[]> => ipcRenderer.invoke('favorites:list'),
    set: (session: string, on: boolean): Promise<void> => ipcRenderer.invoke('favorites:set', session, on),
    onChange: (f: () => void): (() => void) => {
      const h = (): void => f()
      ipcRenderer.on('favorites:changed', h)
      return () => ipcRenderer.off('favorites:changed', h)
    },
  },
  /** The Claude accounts, one picked in Settings (main/claudeAccounts.ts). */
  claude: {
    accounts: (): Promise<{
      accounts: import('../shared/types').ClaudeAccountView[]
      login: { link: string; ended: boolean | null; problem: import('../shared/claudeAccount').LoginProblem | null }
      lost: string | null
    }> =>
      ipcRenderer.invoke('claude:accounts'),
    use: (slug: string): Promise<void> => ipcRenderer.invoke('claude:use', slug),
    add: (): Promise<void> => ipcRenderer.invoke('claude:add'),
    code: (code: string): Promise<void> => ipcRenderer.invoke('claude:code', code),
    cancel: (): Promise<void> => ipcRenderer.invoke('claude:cancel'),
    remove: (slug: string): Promise<void> => ipcRenderer.invoke('claude:remove', slug),
    /** The account Claude refused, if any (main/claudeLogin.ts): Jarvis is down until it is logged back in. */
    lost: (): Promise<{ slug: string; label: string } | null> => ipcRenderer.invoke('claude:lost'),
    onLost: (f: () => void): (() => void) => {
      const h = (): void => f()
      ipcRenderer.on('claude:login', h)
      return () => ipcRenderer.off('claude:login', h)
    },
    /** An account logged back in where it is, through the browser — `slug` ('' the Mac's own), else the one Claude refused: watched as `add` is, through `accounts`. */
    reconnect: (slug?: string): Promise<void> => ipcRenderer.invoke('claude:reconnect', slug),
  },
  /** The rail's mini player: the Spotify app of the Mac, if it plays (main/spotify.ts). */
  spotify: {
    state: (): Promise<import('../shared/types').SpotifyState> => ipcRenderer.invoke('spotify:state'),
    command: (c: 'playpause' | 'next' | 'previous'): Promise<import('../shared/types').SpotifyState> => ipcRenderer.invoke('spotify:command', c),
    open: (): Promise<void> => ipcRenderer.invoke('spotify:open'),
  },
  /** The home page: every project's work in one read. */
  home: (): Promise<HomeData> => ipcRenderer.invoke('home:read'),
  /** A device's screen for the message being written (main/deviceShots.ts): the devices it can be taken of, then one taken. */
  deviceShot: {
    list: (): Promise<import('../shared/deviceShot').ShotDevice[]> => ipcRenderer.invoke('deviceShot:list'),
    take: (d: import('../shared/deviceShot').ShotDevice): Promise<{ mediaType: string; data: string } | { error: string }> => ipcRenderer.invoke('deviceShot:take', d),
  },
  /** A capture just taken (macOS's screenshot folder): offered to the conversation. */
  onScreenshot: (f: (s: { name: string; mediaType: string; data: string; copied?: boolean }) => void): (() => void) => {
    const h = (_e: unknown, s: { name: string; mediaType: string; data: string; copied?: boolean }): void => f(s)
    ipcRenderer.on('screenshot:new', h)
    return () => ipcRenderer.off('screenshot:new', h)
  },
  /** A session kept a remark in a project's memory. */
  onMemoryWritten: (f: (m: { project: string; projectName: string; file: string; text: string }) => void): (() => void) => {
    const h = (_e: unknown, m: { project: string; projectName: string; file: string; text: string }): void => f(m)
    ipcRenderer.on('memory:written', h)
    return () => ipcRenderer.off('memory:written', h)
  },
  startDevice: (platform: 'ios' | 'android'): Promise<{ ok: true; url: string; device: string } | { ok: false; reason: string }> =>
    ipcRenderer.invoke('device:start', platform),
  onScreenOpen: (f: (r: ScreenRequest) => void): (() => void) => {
    const h = (_e: unknown, r: ScreenRequest): void => f(r)
    ipcRenderer.on('screen:open', h)
    return () => ipcRenderer.off('screen:open', h)
  },
  onDraftChange: (
    f: (id: string, d: Draft) => void,
  ): (() => void) => {
    const h = (_e: unknown, id: string, d: Draft): void => f(id, d)
    ipcRenderer.on('draft:change', h)
    return () => ipcRenderer.off('draft:change', h)
  },
  localTickets: (): Promise<TicketRow[]> => ipcRenderer.invoke('ticket:list'),
  /** A dropped file's path on disk (Electron no longer puts it on the File). */
  pathForFile: (f: File): string => webUtils.getPathForFile(f),
  /** A folder's git state, told when it moves (main/gitWatch.ts): watch it, hear each change, let it go. */
  git: {
    watch: (cwd: string): Promise<void> => ipcRenderer.invoke('git:watch', cwd),
    unwatch: (cwd: string): Promise<void> => ipcRenderer.invoke('git:unwatch', cwd),
    /** Every project's working folders, for the Git tool. */
    folders: (): Promise<{ project: string; name: string; folders: { path: string; branch: string }[] }[]> => ipcRenderer.invoke('git:folders'),
    /** A folder's branch, its distance to its remote, what lies uncommitted. */
    state: (cwd: string): Promise<RepoState | null> => ipcRenderer.invoke('git:state', cwd),
    /** Every file of a folder with its mark (U new, M modified, I ignored by git), its heavy folders folded: its tree in the folder view. */
    files: (cwd: string): Promise<FolderEntry[]> => ipcRenderer.invoke('git:files', cwd),
    /** A folded folder of that tree, opened: what it holds, one level, and how many more beyond the cap. */
    folderChildren: (cwd: string, dir: string): Promise<{ files: FolderEntry[]; more: number }> => ipcRenderer.invoke('git:folderChildren', cwd, dir),
    onChanged: (f: (cwd: string) => void): (() => void) => {
      const h = (_e: unknown, cwd: string): void => f(cwd)
      ipcRenderer.on('git:changed', h)
      return () => ipcRenderer.off('git:changed', h)
    },
  },
  /** The branch diff, "Files changed" style: commits, files, uncommitted. */
  repoBranchDiff: (cwd: string, range?: DiffRange, local?: boolean): Promise<BranchDiff | null> =>
    ipcRenderer.invoke('repo:branchDiff', cwd, range, local),
  /** A file's diff, read when it's expanded. */
  repoFileDiff: (
    cwd: string,
    path: string,
    /** a commit: what changed since it, on the disk (a turn, from the HEAD it began on) */
    from: 'branch' | 'worktree' | { since: string },
    range?: DiffRange,
    /** the whole file around its changes, not three lines of context */
    whole?: boolean,
    /** the project's folder: only what isn't committed */
    local?: boolean,
  ): Promise<{ text: string; truncated: boolean }> =>
    ipcRenderer.invoke('repo:fileDiff', cwd, path, from, range, whole, local),
  /** A file as it is on the disk — its text (capped), an image, or why not —, never outside `cwd`. */
  repoFileContent: (cwd: string, path: string): Promise<FileContent> => ipcRenderer.invoke('repo:fileContent', cwd, path),

  /** The language Jarvis speaks with the person: 'French' (default) or 'English'. */
  language: (): Promise<string> => ipcRenderer.invoke('settings:language'),
  setLanguage: (v: string): Promise<void> => ipcRenderer.invoke('settings:setLanguage', v),
  /** Where worktrees go: what's configured, and what applies. */
  worktreesRoot: (): Promise<{ value: string; effective: string }> =>
    ipcRenderer.invoke('settings:worktrees'),
  setWorktreesRoot: (v: string): Promise<string> =>
    ipcRenderer.invoke('settings:setWorktrees', v),

  /** Answer an agent's question, from the interface. */
  replyAsk: (id: string, qid: string, answer: string): Promise<void> =>
    ipcRenderer.invoke('ask:reply', id, qid, answer),
  /** Close an agent's question unanswered: its badge goes, the session stops waiting. */
  dismissAsk: (id: string, qid: string): Promise<void> => ipcRenderer.invoke('ask:dismiss', id, qid),

  readMcp: (repo: string): Promise<{ servers: Record<string, McpServer>; raw: string }> =>
    ipcRenderer.invoke('mcp:read', repo),
  previewMcp: (servers: Record<string, McpServer>): Promise<string> =>
    ipcRenderer.invoke('mcp:preview', servers),
  writeMcp: (repo: string, servers: Record<string, McpServer>): Promise<string> =>
    ipcRenderer.invoke('mcp:write', repo, servers),
  /** What the servers proposed for a project are made from. */
  mcpContext: (repo: string): Promise<McpContext> => ipcRenderer.invoke('mcp:context', repo),
  /** Whether each variable is set in the atelier's environment — never its value. */
  detectMcp: (repo: string, kind: 'supabase-ref'): Promise<string> => ipcRenderer.invoke('mcp:detect', repo, kind),
  envHas: (names: string[], project = ''): Promise<Record<string, boolean>> => ipcRenderer.invoke('mcp:envHas', names, project),

  editors: (): Promise<Editor[]> => ipcRenderer.invoke('open:editors'),
  revealInFinder: (path: string): void => ipcRenderer.send('open:revealInFinder', path),
  showInFinder: (path: string): void => ipcRenderer.send('open:showInFinder', path),
  /** download a picture the conversation shows (`src`, as shown): saved where the save dialog says, Downloads first */
  savePicture: (src: string, title: string): Promise<{ saved: string } | { canceled: true } | { error: string }> => ipcRenderer.invoke('picture:save', src, title),
  /** the first of these places that is a file on the Mac (`~` the home folder), '' when none is */
  locateFile: (candidates: string[]): Promise<string> => ipcRenderer.invoke('file:locate', candidates),
  /** Jarvis's worktrees, each with what holds it, its size and what deleting it would lose (Réglages › Dossiers). */
  worktrees: (): Promise<import('../shared/worktrees').WorktreeFacts[]> => ipcRenderer.invoke('worktrees:list'),
  /** Delete one worktree the list lets one delete; its branch and commits stay in the repository. */
  removeWorktree: (path: string): Promise<boolean> => ipcRenderer.invoke('worktrees:remove', path),
  openWithEditor: (path: string, app: string): void => ipcRenderer.send('open:with', path, app),
  /** Open a file at a line; without a command-line binary, just the file. */
  openAtLine: (file: string, line: number, app: string): void =>
    ipcRenderer.send('open:atLine', file, line, app),
  defaultEditor: (): Promise<string> => ipcRenderer.invoke('open:defaultEditor'),
  setDefaultEditor: (id: string): Promise<void> => ipcRenderer.invoke('open:setDefaultEditor', id),
  copyToClipboard: (text: string): void => ipcRenderer.send('open:copyToClipboard', text),

  /** The studio's catalogue of analysed apps (main/catalogue.ts): the person's GitHub token stays in the main process. */
  catalogue: {
    apps: (): Promise<CatalogueReply<CatalogueApp[]>> => ipcRenderer.invoke('catalogue:apps'),
    /** one analysis whole, its screenshots' links signed for an hour */
    analysis: (id: number): Promise<CatalogueReply<CatalogueAnalysis>> => ipcRenderer.invoke('catalogue:analysis', id),
  },

  /** Jarvis on the phone (main/telegram.ts): the bot's token (stored encrypted, never read back), on/off, the group. */
  telegram: {
    status: (): Promise<TelegramStatus> => ipcRenderer.invoke('telegram:status'),
    setToken: (token: string): Promise<{ ok: boolean; reason: '' | 'format' | 'refused' | 'network' | 'encryption' }> =>
      ipcRenderer.invoke('telegram:setToken', token),
    setOn: (on: boolean): Promise<void> => ipcRenderer.invoke('telegram:setOn', on),
    unlink: (): Promise<void> => ipcRenderer.invoke('telegram:unlink'),
    onStatus: (cb: (s: TelegramStatus) => void): (() => void) => {
      const h = (_e: unknown, s: TelegramStatus): void => cb(s)
      ipcRenderer.on('telegram:status', h)
      return () => ipcRenderer.off('telegram:status', h)
    },
  },
}

contextBridge.exposeInMainWorld('atelier', atelier)

// A session typing in a page of the browser panel took the focus to it (main/jarvisBrowser.ts): once it is done, the
// person's own field — their message being written — gets it back, caret and all, so what they type next stays theirs.
let lastField: HTMLElement | null = null
window.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement | null
  if (el && el.tagName !== 'WEBVIEW') lastField = el
})
// A page kept behind another conversation (shell/panels.ts), clicked by its session, never takes the person's focus: it
// gets none of the focus events, the field it took it from gets it back.
window.addEventListener('focusout', (e) => {
  const was = e.target as HTMLElement | null
  setTimeout(() => {
    const now = document.activeElement
    if (was?.isConnected && was.tagName !== 'WEBVIEW' && now?.tagName === 'WEBVIEW' && now.closest('[inert]')) was.focus()
  })
})
ipcRenderer.on('browser:focusBack', () => {
  if (lastField?.isConnected && document.activeElement?.tagName === 'WEBVIEW') lastField.focus()
})

export type Atelier = typeof atelier
