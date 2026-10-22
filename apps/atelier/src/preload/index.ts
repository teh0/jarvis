import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { UpdateState } from '../shared/update.js'
import type { Survey, Project, Editor, GhState, RepoLink, BranchDiff, DiffRange, Memory, Usage, PickedFolder, ScreenRequest } from '../shared/types.js'
import type { TicketType } from '../shared/templates.js'
import type { TicketRow, TicketInput, TicketPhase } from '../shared/entities.js'
import type { TicketPr } from '../shared/pr.js'
import type { McpContext, McpServer } from '../shared/mcp.js'
import type { Ask, SessionPhase } from '../shared/entities.js'
import type { BoardStatus, BoardSummary } from '../shared/board.js'
import type { Preparation } from '../shared/preparation.js'
import type { ThreadEvent } from '../shared/thread.js'
import type { ChatRecord } from '../shared/chat.js'
import type { DiscussionState } from '../shared/discussion.js'
import type { PhaseAgents, ModelChoice, SessionAgents } from '../shared/models.js'
import type { DemoRow, DemoStepRow } from '../shared/demo.js'
import type { ReleaseProgress, ReleaseRow } from '../shared/release.js'
import type { HomeData } from '../shared/home.js'
import type { FigmaAccount, FigmaDisplayState, FigmaFile } from '../shared/figma.js'

/** A demo attempt, with its steps and each one's duration. */
export type DemoAttempt = DemoRow & { steps: (DemoStepRow & { duration: number | null })[] }


/** A project on the Usine page: its factory's state, what it cost, its map and its tickets (main/factory.ts). */
export type FactoryView = {
  path: string
  name: string
  /** '' stopped, 'on' running, 'paused' */
  state: '' | 'on' | 'paused'
  /** why it paused: 'budget', or '' when the person paused it */
  reason: string
  /** USD, as the API would bill */
  budget: number
  cost: number
  /** its foundation exists: it can enter the factory */
  canStart: boolean
  /** `.jarvis/factory.md`, as the skill writes it; '' before */
  map: string
  /** the site manager's chat: its key, its drafts' folder, its session (the running one, else the last) */
  key: string
  folder: string
  session: string
  /** the site manager's session runs, and works right now */
  alive: boolean
  busy: boolean
  tickets: TicketRow[]
  /** what the site manager asked the person without waiting */
  asks: Ask[]
}

/** What the atelier sees of a ticket's folder: its pending questions. */
type Draft = { asks: Ask[] }

/** A ticket's content, read from the database. */
export type TicketContent = {
  /** cleaned up or not */
  phase: TicketPhase
  /** the type in the database: the cleanup may have corrected it */
  type: TicketType
  /** the board column and the ticket's progress; null if the ticket is missing */
  boardState: BoardStatus | null
  /** the pages a session put on screen, as tabs */
  previews: { id: number; url: string; title: string; phase: string }[]
  body: string
  /** the plan the route's plan step wrote, apart from the request; empty before */
  plan: string
  /** its PRs, one per repo it touches: delivered once the project's own is open */
  prs: TicketPr[]
  /** a release took it to production */
  released: boolean
  /** what its session left for the release */
  releaseNote: string
}

/** A preview of a ticket's PR, before opening it. */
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

/** The only surface the renderer sees of the system. Nothing else gets through. */
const atelier = {
  survey: (): Promise<Survey> => ipcRenderer.invoke('inventory:survey'),
  projects: (): Promise<Project[]> => ipcRenderer.invoke('projects:list'),
  /** declares the project from its folder; its setup session opens next */
  addProject: (path: string): Promise<Project | null> => ipcRenderer.invoke('projects:add', path),
  setup: {
    /** the native folder picker; null when cancelled */
    pickFolder: (): Promise<PickedFolder | null> => ipcRenderer.invoke('setup:pickFolder'),
    initGit: (path: string): Promise<PickedFolder> => ipcRenderer.invoke('setup:initGit', path),
  },
  remove: (path: string): Promise<void> => ipcRenderer.invoke('projects:remove', path),
  roots: (): Promise<string[]> => ipcRenderer.invoke('settings:roots'),
  setRoots: (l: string[]): Promise<string[]> => ipcRenderer.invoke('settings:setRoots', l),
  /** Jarvis's skills in layers, from brain. */
  skillMap: (): Promise<import('../shared/skillMap').SkillNode | null> => ipcRenderer.invoke('settings:skillMap'),
  skillText: (name: string): Promise<string | null> => ipcRenderer.invoke('settings:skillText', name),
  gh: (): Promise<GhState> => ipcRenderer.invoke('github:state'),
  ghScopes: (): Promise<{ name: string; reason: string; required: boolean }[]> =>
    ipcRenderer.invoke('github:scopes'),
  ghLogin: (token: string): Promise<{ ok: boolean; reason: string | null }> =>
    ipcRenderer.invoke('github:login', token),
  repoLinks: (slugs: string[]): Promise<RepoLink[]> => ipcRenderer.invoke('github:repoLinks', slugs),
  // A ticket's draft, and the session writing it with you.
  newDraftId: (): Promise<string> => ipcRenderer.invoke('draft:newId'),
  openDraft: (id: string): Promise<{ path: string; asks: Ask[] }> =>
    ipcRenderer.invoke('draft:open', id),
  /** The ticket and the plan, read from the database — the agent writes them there through the MCP server. */
  ticketContent: (id: string): Promise<TicketContent> => ipcRenderer.invoke('ticket:content', id),
  /** The title and body of a ticket's PR, built from its data; nothing is sent. */
  prPreview: (id: string): Promise<PrPreview> => ipcRenderer.invoke('pr:preview', id),
  /** Pushes the branch and opens the PR; the lesson, if given, goes into CLAUDE.md first. */
  openPr: (id: string, d: { title: string; body: string; lesson: string | null }): Promise<PrResult> =>
    ipcRenderer.invoke('pr:open', id, d),
  /** Forget a session to open a fresh one, with today's role. */
  forgetSession: (ticket: string, phase: SessionPhase): Promise<void> =>
    ipcRenderer.invoke('session:forget', ticket, phase),
  /**
   * The thread of a ticket's session, starting at index `from`. A changing
   * `generation` means the thread restarted from scratch. `stages`: the
   * readable names of the stages, from the sheet.
   */
  readThread: (
    ticket: string,
    from?: number,
    phase?: SessionPhase,
  ): Promise<{
    generation: string
    total: number
    events: ThreadEvent[]
    stages: Record<string, string>
  }> => ipcRenderer.invoke('thread:read', ticket, from, phase),
  /** Change a ticket's type by hand. */
  setTicketType: (id: string, type: TicketType): Promise<void> =>
    ipcRenderer.invoke('ticket:type', id, type),
  /** Write the ticket by hand. Its title is reread from its first line. */
  writeTicket: (id: string, body: string): Promise<void> =>
    ipcRenderer.invoke('ticket:write', id, body),
  /** What the cleanup and the ticket session receive before they start. */
  promptsPreview: (
    type: TicketType,
  ): Promise<{ name: string; role: string; kickoff: string; tools: string; canWrite: boolean }[]> =>
    ipcRenderer.invoke('prompts:preview', type),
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
  ): Promise<{ total: number; main: Usage; subagents: Usage; subagentCount: number } | null> =>
    ipcRenderer.invoke('session:usage', session),
  /** Start a ticket's cleanup, without mounting a terminal. */
  startCleanup: (id: string): Promise<void> => ipcRenderer.invoke('cleanup:start', id),
  /** Launch the ticket: its jarvis:ticket session starts, or resumes. */
  startTicket: (id: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:start', id),
  /** The ticket's worktree preparation, step by step; null if none ran since Jarvis started. */
  preparation: (id: string): Promise<Preparation | null> => ipcRenderer.invoke('ticket:preparation', id),
  /** The ticket's demo: its attempts, most recent first. */
  demo: (ticket: string): Promise<{ skill: boolean; attempts: DemoAttempt[] }> =>
    ipcRenderer.invoke('demo:read', ticket),
  /** The top of a ticket session's readable view: its declared state, its spells, the skills it has. */
  ticketSpells: (
    ticket: string,
  ): Promise<{
    session: string
    life: { state: string; note: string; at: string | null } | null
    used: Record<string, { count: number; last: string }>
    skills: { name: string; description: string }[]
    fill: { at: string; filled: number }[]
  }> => ipcRenderer.invoke('ticket:spells', ticket),
  /** A ticket carried by jarvis:ticket: the person sends the AI to play the test plan. */
  ticketDemoAi: (ticket: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:demoAi', ticket),
  /** The person ticks a step by hand: works, doesn't (with what they saw), or back to do. */
  demoMark: (ticket: string, stepId: number, status: 'ok' | 'failed' | 'todo', note: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('demo:mark', ticket, stepId, status, note),
  /** Every step ticked: the result goes to the ticket session. */
  ticketTestResult: (ticket: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:testResult', ticket),
  /** « Valider »: the AI demo that passed is accepted as played. */
  ticketApproveDemo: (ticket: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:approveDemo', ticket),
  /** A project's own session — the free discussion or the setup: open it (or get the running one), read it, stop it. */
  startProjectSession: (
    project: string,
    kind: 'discussion' | 'setup' | 'factory',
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
  /** The discussions' history (« Lancer une discussion »): every project's, newest first. */
  discussions: (): Promise<{ session: string; project: string; title: string; updated_at: string; state: DiscussionState }[]> =>
    ipcRenderer.invoke('discussion:list'),
  /** Resume a past discussion in its project's terminal. */
  openDiscussion: (project: string, session: string): Promise<{ ok: boolean; reason: string; key: string }> =>
    ipcRenderer.invoke('discussion:open', project, session),
  /** « Nouvelle discussion »: the next message starts a fresh conversation. */
  newDiscussion: (project: string): Promise<void> => ipcRenderer.invoke('discussion:new', project),
  deleteDiscussion: (project: string, session: string): Promise<void> =>
    ipcRenderer.invoke('discussion:delete', project, session),
  /** One piece of the foundation, as text (null if not written). */
  foundationFile: (project: string, file: string): Promise<string | null> => ipcRenderer.invoke('foundation:file', project, file),
  projectSession: (
    project: string,
    kind: 'discussion' | 'setup' | 'factory',
  ): Promise<{ key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' } | null> =>
    ipcRenderer.invoke('projectSession:read', project, kind),
  /** Jarvis in the chat (main/chat.ts): its conversation so far, a message, stop, and each record live. */
  chat: {
    read: (key: string, project: string, closed = ''): Promise<{ records: ChatRecord[]; busy: boolean }> =>
      ipcRenderer.invoke('chat:read', key, project, closed),
    send: (key: string, text: string, images: { mediaType: string; data: string }[] = []): Promise<boolean> =>
      ipcRenderer.invoke('chat:send', key, text, images),
    stop: (key: string): Promise<void> => ipcRenderer.invoke('chat:stop', key),
    /** Stop one subagent of the session, the rest going on. */
    stopTask: (key: string, taskId: string): Promise<void> => ipcRenderer.invoke('chat:stopTask', key, taskId),
    /** The Claude session behind a chat: what it consumed is read from it. */
    session: (key: string, closed = ''): Promise<string> => ipcRenderer.invoke('chat:session', key, closed),
    /** What a subagent did, from its own transcript. */
    agent: (key: string, callId: string, project: string): Promise<ChatRecord[]> => ipcRenderer.invoke('chat:agent', key, callId, project),
    onRecord: (f: (key: string, r: ChatRecord) => void): (() => void) => {
      const h = (_e: unknown, key: string, r: ChatRecord): void => f(key, r)
      ipcRenderer.on('chat:record', h)
      return () => ipcRenderer.off('chat:record', h)
    },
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
  /** Each phase's agent (Réglages › Agents), and the models the account offers. */
  phaseAgents: (): Promise<PhaseAgents> => ipcRenderer.invoke('settings:phaseAgents'),
  setPhaseAgents: (m: Partial<PhaseAgents>): Promise<PhaseAgents> => ipcRenderer.invoke('settings:setPhaseAgents', m),
  models: (): Promise<ModelChoice[]> => ipcRenderer.invoke('settings:models'),
  sessionAgents: (): Promise<SessionAgents> => ipcRenderer.invoke('settings:sessionAgents'),
  setSessionAgents: (m: Partial<SessionAgents>): Promise<SessionAgents> => ipcRenderer.invoke('settings:setSessionAgents', m),
  /** Where a session runs, or will: the chat or the terminal. */
  sessionMode: (key: string): Promise<'chat' | 'terminal'> => ipcRenderer.invoke('session:mode', key),
  /** Move a ticket's session between the chat and the terminal: it stops, the screen reopens it there. */
  setSessionMode: (key: string, mode: 'chat' | 'terminal'): Promise<void> => ipcRenderer.invoke('session:setMode', key, mode),
  /** Move a discussion between the chat and the terminal: the same conversation goes on. */
  discussionMode: (project: string, mode: 'chat' | 'terminal'): Promise<{ ok: boolean; reason: string; key: string }> =>
    ipcRenderer.invoke('discussion:mode', project, mode),
  stopProjectSession: (project: string, kind: 'discussion' | 'setup' | 'factory'): Promise<void> =>
    ipcRenderer.invoke('projectSession:stop', project, kind),
  /** The factory: every project's, and its gestures — start, pause, resume, stop, its budget. */
  factory: {
    list: (): Promise<FactoryView[]> => ipcRenderer.invoke('factory:list'),
    start: (project: string): Promise<{ ok: boolean; reason: string; key: string }> => ipcRenderer.invoke('factory:start', project),
    pause: (project: string): Promise<void> => ipcRenderer.invoke('factory:pause', project),
    resume: (project: string): Promise<{ ok: boolean; reason: string; key: string }> => ipcRenderer.invoke('factory:resume', project),
    stop: (project: string): Promise<void> => ipcRenderer.invoke('factory:stop', project),
    budget: (project: string, usd: number): Promise<void> => ipcRenderer.invoke('factory:budget', project, usd),
  },
  /** The tunnel that brings a project in: the repositories on this Mac, then the project made. */
  tunnel: {
    repos: (): Promise<{ path: string; name: string; touchedAt: number; inJarvis: string | null }[]> => ipcRenderer.invoke('tunnel:repos'),
    stacks: (path: string): Promise<string[]> => ipcRenderer.invoke('tunnel:stacks', path),
    pick: (): Promise<{ path: string; isRepo: boolean; inside: string[] } | null> => ipcRenderer.invoke('tunnel:pick'),
    makeRepo: (path: string): Promise<void> => ipcRenderer.invoke('tunnel:makeRepo', path),
    newFolder: (name: string): Promise<{ ok: true; path: string } | { ok: false; reason: string }> => ipcRenderer.invoke('tunnel:newFolder', name),
    create: (primary: string, secondaries: string[]): Promise<import('../shared/types').Project | null> =>
      ipcRenderer.invoke('tunnel:create', primary, secondaries),
  },
  /** The setup screen: the setup's state, the map its session draws (project_sketch), a word to it. */
  mission: {
    where: (cwd: string): Promise<{ branch: string; uncommitted: number; ahead: number } | null> => ipcRenderer.invoke('mission:where', cwd),
    read: (cwd: string, file: string): Promise<{ text: string; outside?: boolean; big?: boolean; gone?: boolean } | null> => ipcRenderer.invoke('mission:read', cwd, file),
    ofSession: (session: string): Promise<import('../shared/entities').MissionView | null> => ipcRenderer.invoke('mission:ofSession', session),
    list: (project: string): Promise<(import('../shared/entities').MissionView & { state: import('../shared/discussion').DiscussionState })[]> =>
      ipcRenderer.invoke('mission:list', project),
  },
  setupView: {
    sketch: (project: string): Promise<import('../shared/sketch').ProjectSketch> => ipcRenderer.invoke('setupView:sketch', project),
    say: (project: string, text: string): Promise<void> => ipcRenderer.invoke('setupView:say', project, text),
    /** the setup's folder as an IDE shows it */
    files: (project: string): Promise<{ path: string; mark: 'U' | 'M' | ''; changedAt: number }[]> => ipcRenderer.invoke('setupView:files', project),
    /** what applying the setup's changes would send to main */
    applyPreview: (project: string): Promise<{ commits: number; folders: string[]; dirty: boolean; base: string; remote: boolean }> => ipcRenderer.invoke('setup:applyPreview', project),
    /** the person's click: the setup's branch pushed, its PR merged */
    apply: (project: string): Promise<{ ok: boolean; reason: string; url: string }> => ipcRenderer.invoke('setup:apply', project),
    /** a project with no remote: merged here, then pushed to a new GitHub repository */
    publish: (project: string, owner: string, name: string, visibility: 'private' | 'public'): Promise<{ ok: boolean; reason: string; url: string }> =>
      ipcRenderer.invoke('setup:publish', project, owner, name, visibility),
    owners: (): Promise<string[]> => ipcRenderer.invoke('github:owners'),
  },
  /** A project's secrets: names only on the screen; values go in, never come back. */
  secrets: {
    list: (project: string): Promise<{ name: string; scope: 'project' | 'studio'; linked: boolean; updated_at: string; leaked_at: string | null }[]> =>
      ipcRenderer.invoke('secrets:list', project),
    set: (scope: 'project' | 'studio', project: string, name: string, value: string): Promise<{ ok: boolean; reason: string }> =>
      ipcRenderer.invoke('secrets:set', scope, project, name, value),
    remove: (scope: 'project' | 'studio', project: string, name: string): Promise<void> => ipcRenderer.invoke('secrets:remove', scope, project, name),
    link: (project: string, name: string, on: boolean): Promise<void> => ipcRenderer.invoke('secrets:link', project, name, on),
    requests: (): Promise<{ id: number; project: string; folder: string; session: string; name: string; why: string; created_at: string }[]> =>
      ipcRenderer.invoke('secrets:requests'),
    answer: (id: number, value: string | null): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('secrets:answer', id, value),
  },
  /** A project's decisions (ADRs) and its glossary, for its page. */
  /** A project's memory: what its sessions learnt, as Claude Code keeps it. */
  memories: (project: string): Promise<Memory[]> => ipcRenderer.invoke('memory:list', project),
  writeMemory: (project: string, file: string, text: string): Promise<boolean> => ipcRenderer.invoke('memory:write', project, file, text),
  removeMemory: (project: string, file: string): Promise<boolean> => ipcRenderer.invoke('memory:remove', project, file),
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
  /** Ship to prod: a release of these tickets, for this project. */
  startRelease: (project: string, tickets: string[]): Promise<{ ok: boolean; reason: string; id?: number }> =>
    ipcRenderer.invoke('release:start', project, tickets),
  /** Running releases (and whether they're waiting for an answer), and tickets already shipped. */
  releaseStatus: (): Promise<{
    running: (ReleaseRow & { name: string; tickets: string[]; waitingOnYou: boolean })[]
    shipped: string[]
  }> => ipcRenderer.invoke('release:status'),
  /** A release, for its view; null if it doesn't exist. */
  release: (id: number): Promise<(ReleaseRow & { name: string; tickets: string[]; alive: boolean; progress: ReleaseProgress }) | null> =>
    ipcRenderer.invoke('release:read', id),
  /** The releases, the latest first: every project's, or one's. */
  releases: (project = ''): Promise<(ReleaseRow & { name: string; tickets: string[]; alive: boolean; progress: ReleaseProgress })[]> =>
    ipcRenderer.invoke('release:list', project),
  /** What a release brings to main: the folder and the two commits its Modifs compare; null without a PR. */
  releaseDiffRange: (id: number): Promise<{ cwd: string; range: DiffRange } | null> => ipcRenderer.invoke('release:diffRange', id),
  /** Come back to a release: its session resumed with its whole conversation. */
  resumeRelease: (id: number): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('release:resume', id),
  /** Stop a running release: marked failed, its session cut. */
  stopRelease: (id: number): Promise<void> => ipcRenderer.invoke('release:stop', id),

  /** A project's icon: the chosen image, otherwise the app's icon found in the repo, otherwise null. */
  projectIcon: (project: string): Promise<{ source: 'image' | 'repo'; url: string } | null> =>
    ipcRenderer.invoke('project:icon', project),
  /** Keep an image for a project; refuses anything that isn't an image or exceeds 2 MB. */
  setProjectIcon: (project: string, bytes: Uint8Array, type: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('project:setIcon', project, bytes, type),
  /** Go back to the repo's icon. */
  removeProjectIcon: (project: string): Promise<void> => ipcRenderer.invoke('project:removeIcon', project),
  /** The Figma files linked to a project. */
  figmaFiles: (project: string): Promise<FigmaFile[]> => ipcRenderer.invoke('figma:project', project),
  /** Link a Figma file to a project; returns the updated list. Refuses anything that isn't a Figma link. */
  addFigmaFile: (project: string, name: string, link: string, account: number | null = null): Promise<FigmaFile[]> =>
    ipcRenderer.invoke('figma:add', project, name, link, account),
  removeFigmaFile: (id: number): Promise<void> => ipcRenderer.invoke('figma:remove', id),
  /** The account a project's Figma file depends on. */
  setFigmaFileAccount: (id: number, account: number | null): Promise<void> =>
    ipcRenderer.invoke('figma:fileAccount', id, account),
  /** A ticket's Figma screen; empty to clear it. */
  linkTicketFigma: (id: string, link: string): Promise<void> => ipcRenderer.invoke('figma:ticket', id, link),
  /** The Figma accounts: names, and who their token belongs to — never the token. */
  figmaAccounts: (): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accounts'),
  addFigmaAccount: (name: string): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accountAdd', name),
  removeFigmaAccount: (id: number): Promise<FigmaAccount[]> => ipcRenderer.invoke('figma:accountRemove', id),
  /** Hand a token over once: tested by /v1/me, encrypted in the main process, never sent back. */
  addFigmaToken: (id: number, token: string, days: number): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('figma:tokenAdd', id, token, days),
  /** Ask Figma again: a 403 makes the token « à refaire ». */
  checkFigmaToken: (id: number): Promise<FigmaAccount | null> => ipcRenderer.invoke('figma:tokenCheck', id),
  removeFigmaToken: (id: number): Promise<void> => ipcRenderer.invoke('figma:tokenRemove', id),
  /** « Affichage »: is the account's web connection signed in? */
  figmaDisplay: (id: number): Promise<FigmaDisplayState> => ipcRenderer.invoke('figma:display', id),
  /** Open figma.com/login in the account's connection; resolves when the window closes. */
  figmaSignIn: (id: number): Promise<FigmaDisplayState> => ipcRenderer.invoke('figma:signIn', id),
  figmaSignOut: (id: number): Promise<void> => ipcRenderer.invoke('figma:signOut', id),
  /** The page a ticket's Figma tab shows, for the agent (figma_current). */
  figmaLooking: (ticket: string, url: string, account: number | null): Promise<void> =>
    ipcRenderer.invoke('figma:looking', ticket, url, account),
  /** Each ticket's column and progress, by id. */
  board: (): Promise<Record<string, BoardStatus>> => ipcRenderer.invoke('tickets:board'),
  /** The board at a glance, for the rail. */
  boardSummary: (): Promise<Record<string, BoardSummary>> => ipcRenderer.invoke('tickets:summary'),
  /** Attach an image to a ticket. Returns the path the agent can read. */
  attachImage: (id: string, name: string, data: Uint8Array): Promise<string> =>
    ipcRenderer.invoke('draft:image', id, name, data),
  /** A discussion asked to open its project's setup screen. */
  onSetupOpen: (f: (project: string) => void): (() => void) => {
    const h = (_e: unknown, project: string): void => f(project)
    ipcRenderer.on('setup:open', h)
    return () => ipcRenderer.off('setup:open', h)
  },
  /** A session puts something in front of the person: a ticket, the board, the releases, a web page. */
  /** Working folders that could go: how many, and how much room they take. */
  onPurgeOffer: (f: (o: { count: number; bytes: number }) => void): (() => void) => {
    const h = (_e: unknown, o: { count: number; bytes: number }): void => f(o)
    ipcRenderer.on('purge:offer', h)
    return () => ipcRenderer.off('purge:offer', h)
  },
  /** Remove them: what was freed, and how many stayed (uncommitted work). */
  purge: (): Promise<{ count: number; bytes: number; kept: number }> => ipcRenderer.invoke('purge:run'),
  /** The footer: the Claude plan's windows, the sessions at work, the memory Jarvis holds. */
  footer: (): Promise<{ plan: { kind: string; label: string; percent: number; resetsAt: string | null; severity: string }[]; sessions: number; open: import('../shared/types').FooterSession[]; memoryBytes: number; version: string; commit: string }> =>
    ipcRenderer.invoke('footer:read'),
  /** The small being's life: its birth, and the minutes spent with Jarvis (shared/creature.ts). */
  creature: (): Promise<import('../shared/creature').CreatureLife> => ipcRenderer.invoke('creature:read'),
  /** The Claude accounts, one picked in the footer (main/claudeAccounts.ts). */
  claude: {
    accounts: (): Promise<{ accounts: import('../shared/types').ClaudeAccountView[]; login: { link: string; ended: boolean | null } }> =>
      ipcRenderer.invoke('claude:accounts'),
    use: (slug: string): Promise<void> => ipcRenderer.invoke('claude:use', slug),
    add: (): Promise<void> => ipcRenderer.invoke('claude:add'),
    code: (code: string): Promise<void> => ipcRenderer.invoke('claude:code', code),
    cancel: (): Promise<void> => ipcRenderer.invoke('claude:cancel'),
    remove: (slug: string): Promise<void> => ipcRenderer.invoke('claude:remove', slug),
  },
  /** The footer's mini player: the Spotify app of the Mac, if it plays (main/spotify.ts). */
  spotify: {
    state: (): Promise<import('../shared/types').SpotifyState> => ipcRenderer.invoke('spotify:state'),
    command: (c: 'playpause' | 'next' | 'previous'): Promise<import('../shared/types').SpotifyState> => ipcRenderer.invoke('spotify:command', c),
    installed: (): Promise<boolean> => ipcRenderer.invoke('spotify:installed'),
    open: (): Promise<void> => ipcRenderer.invoke('spotify:open'),
  },
  /** The home page: every project's work in one read. */
  home: (): Promise<HomeData> => ipcRenderer.invoke('home:read'),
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
  canResumeSession: (session: string): Promise<boolean> =>
    ipcRenderer.invoke('session:canResume', session),
  putTicket: (t: TicketInput): Promise<void> => ipcRenderer.invoke('ticket:put', t),
  touchTicket: (id: string, title: string): Promise<void> => ipcRenderer.invoke('ticket:touch', id, title),
  localTickets: (): Promise<TicketRow[]> => ipcRenderer.invoke('ticket:list'),
  /** What the ticket's worktree holds that isn't committed. */
  ticketDirtyState: (
    id: string,
  ): Promise<{
    count: number
    files: string[]
    branch: string
    unique: boolean
    elsewhere: string[]
  }> => ipcRenderer.invoke('ticket:dirty', id),
  deleteTicket: (
    id: string,
    force = false,
    withWorktree = true,
    withBranch = false,
  ): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('ticket:delete', id, force, withWorktree, withBranch),

  // The real terminal: a pty with Claude Code's full TUI.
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
  /** A dropped file's path on disk (Electron no longer puts it on the File). */
  pathForFile: (f: File): string => webUtils.getPathForFile(f),
  resizeTerminal: (id: string, cols: number, rows: number): void =>
    ipcRenderer.send('term:resize', id, cols, rows),
  closeTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:close', id),
  attachTerminal: (
    id: string,
  ): Promise<{ found: boolean; state: string; alive: boolean }> =>
    ipcRenderer.invoke('term:attach', id),
  detachTerminal: (id: string): Promise<void> => ipcRenderer.invoke('term:detach', id),
  liveTerminals: (): Promise<string[]> => ipcRenderer.invoke('term:alive'),
  /** For each terminal: is its process alive, and is it REALLY working? */
  terminalStates: (): Promise<{ id: string; alive: boolean; busy: boolean }[]> =>
    ipcRenderer.invoke('term:states'),
  /** What the ticket's branch adds since its base: commits, +N −M. */
  repoBranch: (
    cwd: string,
  ): Promise<{
    base: string
    commits: number
    additions: number
    deletions: number
    firstCommitAt: string | null
    lastCommitAt: string | null
  } | null> => ipcRenderer.invoke('repo:branch', cwd),
  /** The branch diff, "Files changed" style: commits, files, uncommitted. */
  /** A folder's files as an IDE shows them: the Fichiers tool. */
  repoFiles: (cwd: string): Promise<{ path: string; mark: 'U' | 'M' | ''; changedAt: number }[]> => ipcRenderer.invoke('repo:files', cwd),
  repoBranchDiff: (cwd: string, range?: DiffRange, local?: boolean): Promise<BranchDiff | null> =>
    ipcRenderer.invoke('repo:branchDiff', cwd, range, local),
  /** A file's diff, read when it's expanded. */
  repoFileDiff: (
    cwd: string,
    path: string,
    from: 'branche' | 'travail',
    range?: DiffRange,
    /** the whole file around its changes, not three lines of context */
    whole?: boolean,
    /** the project's folder: only what isn't committed */
    local?: boolean,
  ): Promise<{ text: string; truncated: boolean }> =>
    ipcRenderer.invoke('repo:fileDiff', cwd, path, from, range, whole, local),

  /** Where worktrees go: what's configured, and what applies. */
  /** The language Jarvis speaks with the person: 'French' (default) or 'English'. */
  language: (): Promise<string> => ipcRenderer.invoke('settings:language'),
  setLanguage: (v: string): Promise<void> => ipcRenderer.invoke('settings:setLanguage', v),
  worktreesRoot: (): Promise<{ value: string; effective: string }> =>
    ipcRenderer.invoke('settings:worktrees'),
  setWorktreesRoot: (v: string): Promise<string> =>
    ipcRenderer.invoke('settings:setWorktrees', v),

  /** What a new worktree takes along besides tracked files. */


  /** Keep the original request, for the session that will take it. */
  setRequest: (id: string, request: string): Promise<void> =>
    ipcRenderer.invoke('ticket:request', id, request),

  /** A ticket as it is in the database. */
  ticket: (id: string): Promise<TicketRow | null> => ipcRenderer.invoke('ticket:get', id),

  /** Answer an agent's question, from the interface. */
  replyAsk: (id: string, qid: string, answer: string): Promise<void> =>
    ipcRenderer.invoke('ask:reply', id, qid, answer),

  /** The tickets with a session waiting for an answer. */
  waitingTickets: (): Promise<string[]> => ipcRenderer.invoke('tickets:waiting'),

  /** The latest session of this kind (cleanup or ticket), if any. */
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
  /** What the servers proposed for a project are made from. */
  mcpContext: (repo: string): Promise<McpContext> => ipcRenderer.invoke('mcp:context', repo),
  /** Whether each variable is set in the atelier's environment — never its value. */
  detectMcp: (repo: string, kind: 'supabase-ref'): Promise<string> => ipcRenderer.invoke('mcp:detect', repo, kind),
  envHas: (names: string[], project = ''): Promise<Record<string, boolean>> => ipcRenderer.invoke('mcp:envHas', names, project),

  editors: (): Promise<Editor[]> => ipcRenderer.invoke('open:editors'),
  revealInFinder: (path: string): void => ipcRenderer.send('open:revealInFinder', path),
  openWithEditor: (path: string, app: string): void => ipcRenderer.send('open:with', path, app),
  /** Open a file at a line; without a command-line binary, just the file. */
  openAtLine: (file: string, line: number, app: string): void =>
    ipcRenderer.send('open:atLine', file, line, app),
  defaultEditor: (): Promise<string> => ipcRenderer.invoke('open:defaultEditor'),
  setDefaultEditor: (id: string): Promise<void> => ipcRenderer.invoke('open:setDefaultEditor', id),
  copyToClipboard: (text: string): void => ipcRenderer.send('open:copyToClipboard', text),
}

contextBridge.exposeInMainWorld('atelier', atelier)

export type Atelier = typeof atelier
