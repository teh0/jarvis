import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { UpdateState } from '../shared/update.js'
import type { Survey, Project, Candidate, Editor, GhState, RepoLink, BranchDiff, Usage, PickedFolder, FolderNode } from '../shared/types.js'
import type { FoundRow, ScopeChoice, SetupStep } from '../shared/setup.js'
import type { TicketType } from '../shared/templates.js'
import type { TicketRow, TicketInput, TicketPhase } from '../shared/entities.js'
import type { McpContext, McpServer } from '../shared/mcp.js'
import type { Ask, SessionPhase } from '../shared/entities.js'
import type { BoardStatus } from '../shared/board.js'
import type { Progress } from '../shared/progress.js'
import type { ThreadEvent } from '../shared/thread.js'
import type { DemoRow, DemoStepRow, ProjectSheet, SheetHistoryEntry, SheetText } from '../shared/demo.js'
import type { ReleaseRow } from '../shared/release.js'
import type { FigmaAccount, FigmaDisplayState, FigmaFile } from '../shared/figma.js'
import type { RepoSkill, WorkflowChoice, WorkflowSummary } from '../shared/workflows.js'
import type { CreationMode, CreationRow, Decision } from '../shared/creation.js'
import type { ConversationLine } from '../shared/conversation.js'
import type { CreationStepRow, CreationTodoRow } from '../shared/creationPlan.js'

/** The creation screen's facts: the draft, its decisions, its session and its conversation. */
export type CreationStatus = {
  creation: CreationRow
  decisions: Decision[]
  alive: boolean
  busy: boolean
  asks: Ask[]
  lines: ConversationLine[]
  workedMs: number
  tokens: number
  /** the last run of « Créer »; null before */
  run: { steps: CreationStepRow[]; todos: CreationTodoRow[] } | null
  /** the imported project is in Jarvis already (ticket 17) */
  declared: boolean
  /** its GitHub repo, `owner/repo`; null without one */
  github: string | null
  /** the sheet it already has in Jarvis */
  sheet: ProjectSheet | null
}

/** A demo attempt, with its steps and each one's duration. */
export type DemoAttempt = DemoRow & { steps: (DemoStepRow & { duration: number | null })[] }


/** What the atelier sees of a ticket's folder: its pending questions. */
type Draft = { asks: Ask[] }

/** A ticket's content, read from the database. */
export type TicketContent = {
  /** cleaned up or not */
  phase: TicketPhase
  /** the type in the database: the cleanup may have corrected it */
  type: TicketType
  /** the board column and the workflow's progress; null if the ticket is missing */
  boardState: BoardStatus | null
  /** the pages a session put on screen, as tabs */
  previews: { id: number; url: string; title: string; phase: string }[]
  body: string
  /** the plan the route's plan step wrote, apart from the request; empty before */
  plan: string
  /** what the old phases added to the ticket along the way */
  amendments: { phase: string; text: string; at: string }[]
  /** what the workflow wrote in the worktree; null before it's launched */
  workflow: {
    name: string
    progress: Progress
    /** `path` is relative to the worktree; `isCopy`: the original is gone, we read the database */
    plan: { path: string; text: string; isCopy: boolean } | null
    journal: { path: string; text: string; isCopy: boolean } | null
  } | null
  /** the PR, once open: the ticket is delivered */
  pr: { number: number; url: string; state: 'OPEN' | 'MERGED' | 'CLOSED' | '' } | null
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

/** A version of a workflow document, kept in the database. */
export type DocumentVersion = {
  id: number
  ticket: string
  /** relative to the ticket's worktree */
  path: string
  type: 'plan' | 'journal' | 'other'
  content: string
  hash: string
  written_at: string
}

/** The only surface the renderer sees of the system. Nothing else gets through. */
const atelier = {
  survey: (): Promise<Survey> => ipcRenderer.invoke('inventory:survey'),
  projects: (): Promise<Project[]> => ipcRenderer.invoke('projects:list'),
  candidates: (): Promise<Candidate[]> => ipcRenderer.invoke('projects:candidates'),
  /** creates the project from its folder, its set-up opened at « Ce qu'on a trouvé » */
  addProject: (path: string): Promise<Project | null> => ipcRenderer.invoke('projects:add', path),
  setup: {
    /** the native folder picker; null when cancelled */
    pickFolder: (): Promise<PickedFolder | null> => ipcRenderer.invoke('setup:pickFolder'),
    initGit: (path: string): Promise<PickedFolder> => ipcRenderer.invoke('setup:initGit', path),
    found: (project: string): Promise<FoundRow[]> => ipcRenderer.invoke('setup:found', project),
    tree: (project: string): Promise<FolderNode[]> => ipcRenderer.invoke('setup:tree', project),
    addPath: (project: string, path: string): Promise<FoundRow[]> => ipcRenderer.invoke('setup:addPath', project, path),
    setChoices: (project: string, choices: ScopeChoice[]): Promise<void> =>
      ipcRenderer.invoke('setup:setChoices', project, choices),
    /** « Ajouter un dossier… »: the picker, opened in the project */
    addFolder: (project: string): Promise<{ ok: true; rows: FoundRow[] } | { ok: false; reason: string }> =>
      ipcRenderer.invoke('setup:addFolder', project),
    step: (project: string, step: SetupStep): Promise<void> => ipcRenderer.invoke('setup:step', project, step),
    finish: (project: string): Promise<void> => ipcRenderer.invoke('setup:finish', project),
  },
  remove: (path: string): Promise<void> => ipcRenderer.invoke('projects:remove', path),
  roots: (): Promise<string[]> => ipcRenderer.invoke('settings:roots'),
  setRoots: (l: string[]): Promise<string[]> => ipcRenderer.invoke('settings:setRoots', l),
  installedSkills: (): Promise<{ name: string; origin: string }[]> => ipcRenderer.invoke('settings:skills'),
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
  /** All versions of a document kept by the atelier, oldest to newest. */
  versions: (ticket: string, path: string): Promise<DocumentVersion[]> =>
    ipcRenderer.invoke('documents:versions', ticket, path),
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
    subagentStages?: Record<string, string>
  }> => ipcRenderer.invoke('thread:read', ticket, from, phase),
  /** Change a ticket's type by hand. */
  setTicketType: (id: string, type: TicketType): Promise<void> =>
    ipcRenderer.invoke('ticket:type', id, type),
  /** Write the ticket by hand. Its title is reread from its first line. */
  writeTicket: (id: string, body: string): Promise<void> =>
    ipcRenderer.invoke('ticket:write', id, body),
  /** What the cleanup and the workflow receive before they start. */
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
  /** Launch the ticket's workflow: one session, chaining its sheet's skills. */
  startWorkflow: (id: string, workflow?: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('ticket:start', id, workflow),
  /** The ticket's demo: its attempts, most recent first, and its rank in the queue. */
  demo: (ticket: string): Promise<{ skill: boolean; queueRank: number | null; attempts: DemoAttempt[] }> =>
    ipcRenderer.invoke('demo:read', ticket),
  /** The top of a ticket session's readable view: its declared state, its spells, the skills it has. */
  ticketSpells: (
    ticket: string,
  ): Promise<{
    session: string
    /** the ticket branch's commits, whoever made them */
    commits: number
    life: { state: string; note: string; at: string | null } | null
    used: Record<string, { count: number; last: string }>
    skills: { name: string; description: string }[]
  }> => ipcRenderer.invoke('ticket:spells', ticket),
  /** A ticket carried by jarvis:ticket: the person sends the AI to play the test plan. */
  ticketDemoAi: (ticket: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:demoAi', ticket),
  /** The person ticks a step by hand: works, doesn't (with what they saw), or back to do. */
  demoMark: (ticket: string, stepId: number, status: 'ok' | 'failed' | 'todo', note: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('demo:mark', ticket, stepId, status, note),
  /** Every step ticked: the result goes to the ticket session. */
  ticketTestResult: (ticket: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('ticket:testResult', ticket),
  /** "Lancer la démo maintenant": it jumps the queue; the one running isn't cut off. */
  demoReply: (ticket: string, text: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('demo:reply', ticket, text),
  startDemo: (ticket: string): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('demo:start', ticket),
  /** A project's sheet, null until someone writes it. */
  projectSheet: (project: string): Promise<ProjectSheet | null> => ipcRenderer.invoke('projectSheet:read', project),
  writeProjectSheet: (
    project: string,
    f: SheetText,
  ): Promise<ProjectSheet> => ipcRenderer.invoke('projectSheet:write', project, f),
  /** A sheet's accepted changes, most recent first, with who proposed them. */
  sheetHistory: (project: string): Promise<(SheetHistoryEntry & { author: string })[]> =>
    ipcRenderer.invoke('projectSheet:history', project),
  /** Revert a part to its value before a change; one more row in the history. */
  revertChange: (id: number): Promise<void> => ipcRenderer.invoke('projectSheet:revert', id),
  /** A project's own session — the free discussion or the setup: open it (or get the running one), read it, stop it. */
  startProjectSession: (
    project: string,
    kind: 'discussion' | 'setup',
    revision = false,
    /** the discussion's message, from the chat */
    message = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => ipcRenderer.invoke('projectSession:start', project, kind, revision, message),
  /** Why a ticket waits on the person after a step, if it does. */
  routeWaiting: (id: string): Promise<{ step: string; verdict: string; note: string } | null> => ipcRenderer.invoke('route:waiting', id),
  /** The person's answer to a waiting step, written in the ticket. */
  /** Updating Jarvis.app: where it stands, and the three gestures. */
  updateState: (): Promise<UpdateState> => ipcRenderer.invoke('update:state'),
  checkUpdate: (): Promise<UpdateState> => ipcRenderer.invoke('update:check'),
  buildUpdate: (): Promise<UpdateState> => ipcRenderer.invoke('update:build'),
  installUpdate: (): Promise<void> => ipcRenderer.invoke('update:install'),
  onUpdateState: (f: (s: UpdateState) => void): (() => void) => {
    const h = (_e: unknown, s: UpdateState): void => f(s)
    ipcRenderer.on('update:state', h)
    return () => ipcRenderer.removeListener('update:state', h)
  },
  /** A ticket's verdicts: what each step handed back, and Jarvis's checks (its « started » rows included). */
  routeVerdicts: (id: string): Promise<{ id: number; step: string; verdict: string; at: string; note: string }[]> =>
    ipcRenderer.invoke('route:verdicts', id),
  routeAnswer: (id: string, text: string): Promise<{ ok: boolean }> => ipcRenderer.invoke('route:answer', id, text),
  /** The discussions' history (« Lancer une discussion »): every project's, newest first. */
  discussions: (): Promise<{ session: string; project: string; title: string; updated_at: string; alive: boolean }[]> =>
    ipcRenderer.invoke('discussion:list'),
  /** Resume a past discussion in its project's terminal. */
  openDiscussion: (project: string, session: string): Promise<{ ok: boolean; reason: string; key: string }> =>
    ipcRenderer.invoke('discussion:open', project, session),
  /** « Nouvelle discussion »: the next message starts a fresh conversation. */
  newDiscussion: (project: string): Promise<void> => ipcRenderer.invoke('discussion:new', project),
  /** One piece of the foundation, as text (null if not written). */
  foundationFile: (project: string, file: string): Promise<string | null> => ipcRenderer.invoke('foundation:file', project, file),
  projectSession: (
    project: string,
    kind: 'discussion' | 'setup',
  ): Promise<{ key: string; folder: string; session: string; alive: boolean; cwd: string } | null> =>
    ipcRenderer.invoke('projectSession:read', project, kind),
  stopProjectSession: (project: string, kind: 'discussion' | 'setup'): Promise<void> =>
    ipcRenderer.invoke('projectSession:stop', project, kind),
  /** The setup screen: what it shows, and the person's gestures (said to the session). */
  setupView: {
    state: (project: string): Promise<import('../shared/setupPieces').SetupState | null> =>
      ipcRenderer.invoke('setupView:state', project),
    validate: (project: string, piece: string): Promise<void> => ipcRenderer.invoke('setupView:validate', project, piece),
    fix: (project: string, piece: string, text: string): Promise<void> => ipcRenderer.invoke('setupView:fix', project, piece, text),
    skip: (project: string, piece: string): Promise<void> => ipcRenderer.invoke('setupView:skip', project, piece),
    say: (project: string, text: string): Promise<void> => ipcRenderer.invoke('setupView:say', project, text),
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
  release: (id: number): Promise<(ReleaseRow & { name: string; tickets: string[]; alive: boolean }) | null> =>
    ipcRenderer.invoke('release:read', id),
  /** Stop a running release: marked failed, its session cut. */
  stopRelease: (id: number): Promise<void> => ipcRenderer.invoke('release:stop', id),

  /** Creating (or importing) a project with the AI: the open draft and its session, made on first read. */
  creation: (mode?: CreationMode): Promise<CreationStatus> => ipcRenderer.invoke('creation:read', mode),
  /** Your message to the creation session; the first one starts it. */
  creationSend: (text: string, mode?: CreationMode): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('creation:send', text, mode),
  /** A value corrected on screen: kept, and the session hears of it. */
  creationEdit: (key: string, value: string, mode?: CreationMode): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('creation:edit', key, value, mode),
  /** Interrupt the creation session's turn. */
  creationStop: (mode?: CreationMode): Promise<void> => ipcRenderer.invoke('creation:stop', mode),
  /** Abandon the draft and its session; the next read starts a new one. */
    /** « Créer »: runs the plan you read, exactly; refused if it changed meanwhile. */
  creationCreate: (github: boolean, commands: string[]): Promise<{ ok: boolean; reason: string }> =>
    ipcRenderer.invoke('creation:create', github, commands),
  /** Resume the run at the step that failed. */
  creationResume: (): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('creation:resume'),
  creationTodo: (id: string, done: boolean): Promise<void> => ipcRenderer.invoke('creation:todo', id, done),
  /** Close a created project's screen. */
  creationClose: (): Promise<void> => ipcRenderer.invoke('creation:close'),
  creationRestart: (mode?: CreationMode): Promise<void> => ipcRenderer.invoke('creation:restart', mode),
  /** A proposal accepted as it is; a part of the sheet enters an imported project's sheet. */
  creationAccept: (key: string, mode?: CreationMode): Promise<void> => ipcRenderer.invoke('creation:accept', key, mode),
  /** Importing (ticket 17): the folder chosen, the draft seeded, the session started on it. */
  importFolder: (path: string): Promise<{ ok: boolean; reason: string }> => ipcRenderer.invoke('creation:importFolder', path),
  /** The project's folders: an imported one's, or one being created as Jarvis makes them. */
  importFolders: (mode?: CreationMode): Promise<FolderNode[]> => ipcRenderer.invoke('creation:folders', mode),
  /** A detected sub-project checked or unchecked. */
  importKeepPart: (key: string, kept: boolean): Promise<void> => ipcRenderer.invoke('creation:keepPart', key, kept),
  /** A folder the detection missed, checked: a sub-project of yours. */
  importAddFolder: (path: string): Promise<void> => ipcRenderer.invoke('creation:addFolder', path),
  /** What « Ajouter le projet » would write in the repo, with the exact content. */
  importRepoWrites: (): Promise<{ file: string; exists: boolean; content: string }[]> => ipcRenderer.invoke('creation:repoWrites'),
  /** « Ajouter le projet »: declared in Jarvis, the repo written only if asked. */
  importAddProject: (writeInRepo: boolean): Promise<{ ok: boolean; reason: string; project: string }> =>
    ipcRenderer.invoke('creation:addProject', writeInRepo),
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
  /** The repo's workflow sheets, by name. */
  workflowSheetNames: (): Promise<string[]> => ipcRenderer.invoke('workflowSheets:names'),
  /** « Les workflows » of a project: the sheets, what was chosen, the repo's skills. */
  projectWorkflows: (
    project: string,
  ): Promise<{ sheets: WorkflowSummary[]; choice: WorkflowChoice | null; skills: RepoSkill[] }> =>
    ipcRenderer.invoke('workflows:project', project),
  setProjectWorkflows: (project: string, choice: WorkflowChoice): Promise<void> =>
    ipcRenderer.invoke('workflows:set', project, choice),
  /** The workflows a ticket of the project can launch, the default first. */
  launchableWorkflows: (project: string): Promise<string[]> => ipcRenderer.invoke('workflows:launchable', project),
  /** Each ticket's column and progress, by id. */
  board: (): Promise<Record<string, BoardStatus>> => ipcRenderer.invoke('tickets:board'),
  /** Put away a preview. It comes back if a session reopens it. */
  closePreview: (previewId: number): Promise<void> => ipcRenderer.invoke('preview:close', previewId),
  /** Open one by hand, from the address bar. */
  openPreview: (id: string, url: string, title: string): Promise<void> =>
    ipcRenderer.invoke('preview:open', id, url, title),
  /** Attach an image to a ticket. Returns the path the agent can read. */
  attachImage: (id: string, name: string, data: Uint8Array): Promise<string> =>
    ipcRenderer.invoke('draft:image', id, name, data),
  /** A discussion asked to open its project's setup screen. */
  onSetupOpen: (f: (project: string) => void): (() => void) => {
    const h = (_e: unknown, project: string): void => f(project)
    ipcRenderer.on('setup:open', h)
    return () => ipcRenderer.off('setup:open', h)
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
  touchTicket: (id: string, title: string, done: number, total: number): Promise<void> =>
    ipcRenderer.invoke('ticket:touch', id, title, done, total),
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
  /** Talk to the session: the text is pasted then submitted, in one go. */
  sendTerminal: (id: string, text: string): void => ipcRenderer.send('term:send', id, text),
  /** Interrupt what it's doing without killing it — the terminal's escape key. */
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
  /** For each terminal: is its process alive, and is it REALLY working? */
  terminalStates: (): Promise<{ id: string; alive: boolean; busy: boolean }[]> =>
    ipcRenderer.invoke('term:states'),
  /** A project repo's state: branch, ahead/behind, changed files. */
  repoState: (
    cwd: string,
  ): Promise<{
    branch: string
    ahead: number
    behind: number
    upstream: string | null
    changes: { path: string; code: string; added: number; removed: number }[]
  } | null> => ipcRenderer.invoke('repo:state', cwd),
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
  repoBranchDiff: (cwd: string): Promise<BranchDiff | null> =>
    ipcRenderer.invoke('repo:branchDiff', cwd),
  /** A file's diff, read when it's expanded. */
  repoFileDiff: (
    cwd: string,
    path: string,
    from: 'branche' | 'travail',
  ): Promise<{ text: string; truncated: boolean }> =>
    ipcRenderer.invoke('repo:fileDiff', cwd, path, from),
  repoTree: (cwd: string, sub: string): Promise<{ name: string; dir: boolean }[]> =>
    ipcRenderer.invoke('repo:tree', cwd, sub),

  /** Where worktrees go: what's configured, and what applies. */
  worktreesRoot: (): Promise<{ value: string; effective: string }> =>
    ipcRenderer.invoke('settings:worktrees'),
  setWorktreesRoot: (v: string): Promise<string> =>
    ipcRenderer.invoke('settings:setWorktrees', v),

  /** What a new worktree takes along besides tracked files. */
  graft: (): Promise<string> => ipcRenderer.invoke('settings:graft'),
  setGraft: (v: string): Promise<void> => ipcRenderer.invoke('settings:setGraft', v),


  /** Keep the original request, for the session that will take it. */
  setRequest: (id: string, request: string): Promise<void> =>
    ipcRenderer.invoke('ticket:request', id, request),

  /** A ticket as it is in the database. */
  ticket: (id: string): Promise<TicketRow | null> => ipcRenderer.invoke('ticket:get', id),

  /** Create — or find — a ticket's worktree. */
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

  /** Answer an agent's question, from the interface. */
  replyAsk: (id: string, qid: string, answer: string): Promise<void> =>
    ipcRenderer.invoke('ask:reply', id, qid, answer),

  /** The tickets with a session waiting for an answer. */
  waitingTickets: (): Promise<string[]> => ipcRenderer.invoke('tickets:waiting'),

  /** The latest session of this kind (cleanup or workflow), if any. */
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
  /** Put one server in the repo's `.mcp.json`, or take it out with null. */
  putMcp: (repo: string, name: string, server: McpServer | null): Promise<string> =>
    ipcRenderer.invoke('mcp:put', repo, name, server),
  /** What the servers proposed for a project are made from. */
  mcpContext: (repo: string): Promise<McpContext> => ipcRenderer.invoke('mcp:context', repo),
  /** Whether each variable is set in the atelier's environment — never its value. */
  envHas: (names: string[]): Promise<Record<string, boolean>> => ipcRenderer.invoke('mcp:envHas', names),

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
