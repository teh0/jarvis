/**
 * The contract between the main process and the renderer.
 * Everything that crosses the bridge goes through here, and nothing else.
 */

export type Server = {
  name: string
  /** 'project' = the repo's .mcp.json · 'local'/'user' = ~/.claude.json */
  scope: 'project' | 'local' | 'user'
  /** is the .mcp.json tracked by git, hence shared with the team? */
  committed: boolean | null
  /** where the credential comes from, if there is one */
  secret: 'none' | 'variable' | 'inline' | 'argv'
}

export type ProjectServers = {
  name: string
  path: string
  servers: Server[]
}

export type Inventory = {
  projects: ProjectServers[]
  surveyedAt: string
}

/** A survey, plus what the database knows about the previous one. */
export type Survey = Inventory & {
  exposedBefore: number | null
  exposedAfter: number
}

export type GitState = {
  branch: string
  /** modified or untracked files */
  dirty: number
  ahead: number
  behind: number
}

/** One stack found in a folder. */
export type StackHit = {
  stack: string
  /** the file that produced this verdict — nothing is guessed */
  evidence: string
}

/**
 * What a scope is for. An app is what tickets target; a library is touched in
 * passing; a tool (erd/, labs/…) or an example is shown but unchecked.
 */
export type ScopeKind = 'app' | 'library' | 'tool' | 'example'

export type Scope = {
  /** relative to the repo, '.' for the root */
  path: string
  /** one or more stacks (Supabase and Firebase can share a folder), the main one first */
  stacks: StackHit[]
  kind: ScopeKind
  /** what made it a library, a tool or an example — null for an app */
  kindEvidence: string | null
}

export type Project = {
  name: string
  path: string
  slug: string
  git: GitState
  scopes: Scope[]
  monorepo: boolean
}

/** The state of the `gh` tool on the machine. */
export type GhState = {
  installed: boolean
  connected: boolean
  account: string | null
  /** the account's name on GitHub ('' when it has none); absent from a main process older than it */
  name?: string
  /** the account's picture on GitHub ('' when unread) */
  avatar?: string
  /** the granted scopes, implied ones included */
  scopes: string[]
  /** the required scopes that are missing — these are what will make an agent fail */
  missing: string[]
  /** where `gh` stores the token: keyring, or a file */
  storage: string | null
}

/** What GitHub says about a project's repo. */
export type RepoLink = {
  slug: string
  accessible: boolean
  /** why it isn't accessible, in one readable sentence */
  reason: string | null
  private: boolean | null
  archived: boolean | null
  defaultBranch: string | null
  /** are issues enabled on this repo? without them, no tickets */
  issuesEnabled: boolean | null
  openIssues: number | null
  openPrs: number | null
  updatedAt: string | null
}

/** An editor installed on the machine. `opensAtLine`: it can open at a given line. */
export type Editor = { id: string; name: string; path: string; opensAtLine: boolean }

export const isExposed = (s: Server): boolean => s.secret === 'inline' || s.secret === 'argv'

/** A changed file, like a row of a PR's "Files changed". */
export type ChangedFile = {
  path: string
  /** A added, M modified, D deleted, ? untracked */
  status: 'A' | 'M' | 'D' | '?'
  additions: number
  deletions: number
}

export type Commit = { hash: string; short: string; subject: string; date: string }

/** Two commits to compare, in place of a branch against its base: a release PR, from main before it to its merge. */
export type DiffRange = { from: string; to: string }

/**
 * A file of a folder as it is on the disk (main/repo.ts `fileContent`): its text — cut past a cap, and then said —
 * with the lines it changed since HEAD (numbers on the disk's side, new lines apart from changed ones); an image as
 * itself; a binary, a path that leaves the folder, a file no longer there, said as such.
 */
export type FileContent =
  | { kind: 'text'; text: string; truncated: boolean; added: number[]; modified: number[] }
  | { kind: 'image'; src: string }
  | { kind: 'binary' }
  | { kind: 'missing' }
  | { kind: 'refused' }

/** What the branch carries since its base: its commits, its files, and what is uncommitted. */
export type BranchDiff = {
  base: string
  commits: Commit[]
  files: ChangedFile[]
  uncommitted: ChangedFile[]
}


/** The tokens a transcript went through, line by line. */
export type Usage = {
  /** fresh input: neither read from cache nor seen before */
  input: number
  /** written to cache, so read for the first time */
  cache: number
  /** read back from cache, turn after turn */
  cacheRead: number
  output: number
}


/** What a session puts in front of the person (screen_open, notify, preview outside a ticket). */
export type ScreenRequest = {
  /** 'mission': a ticket's notification, clicked — its mission's page (`project`, `session`) */
  /** 'phone': the person's real iPhone, live (main/iphoneViewer.ts) */
  what: 'url' | 'device' | 'phone' | 'mission'
  url?: string
  /** a device's identifier (`device` outside a ticket), for Jarvis to stop it when it quits */
  device?: string
  project?: string
  /** the Claude session that asked: a page opens beside its own conversation */
  session?: string
}

/** A remark of a project's memory, as Claude Code keeps it (main/memory.ts). */
export type Memory = {
  /** its file name, in the memory folder */
  file: string
  name: string
  /** one line: what it is about */
  description: string
  /** user, feedback, project, reference — or empty */
  type: string
  /** the whole file, front matter included: what one corrects */
  text: string
  /** the remark itself, without its front matter */
  body: string
  /** its last change (ms): when it was learned, or last corrected */
  updated: number
}

/** An open Jarvis session, as the task manager reads it: what it is, where it leads, whether it works now. */
export type OpenSession = {
  key: string
  kind: 'setup' | 'discussion'
  /** where a click leads: the project's path, the discussion's session */
  target: string
  project: string
  label: string
  /** working right now; open but idle, it waits for the person */
  busy: boolean
}

/** One window of the Claude plan (main/planUsage.ts): its share used, when it resets. */
export type PlanWindow = { kind: string; label: string; percent: number; resetsAt: string | null; severity: string }

/**
 * The Claude plan as the main process last read it (main/planUsage.ts), for the gauge and the composer's footer: its
 * windows, and why there may be none — no login read, a token expired (the gauge says it, with the command that
 * refreshes it), the endpoint refusing (the last windows stay).
 */
export type PlanReading = {
  windows: PlanWindow[]
  reason: 'ok' | 'noAccount' | 'expired' | 'error'
  /** `max`, `pro`, `team`, `enterprise` as the login says it; '' when unknown */
  plan: string
  /** the account read: its slug ('' for the Mac's own) and how the screen names it (its email when known) */
  account: string
  label: string
  /** the folder Claude Code keeps that login in; '' for ~/.claude */
  configDir: string
  /** when the token expired (ISO), with reason `expired` */
  expiredAt: string | null
  /** what the endpoint answered, with reason `error` */
  error: string
}

/** What the Spotify app of the Mac plays, for the footer's mini player (main/spotify.ts); null: closed or stopped. */
/** A Claude account in the footer's list: '' is the Mac's own login; its plan's windows when logged in. */
export type ClaudeAccountView = import('./claudeAccount').AccountIdentity & {
  slug: string
  email: string
  plan: string
  loggedIn: boolean
  active: boolean
  /** the terminal's login is this same account (main/claudeAccounts.ts) */
  terminal?: boolean
  windows: { kind: string; label: string; percent: number; resetsAt: string | null; severity: string }[]
}

export type SpotifyState = {
  playing: boolean
  track: string
  artist: string
  artwork: string
  album: string
  /** where the track is, and how long it lasts, in seconds */
  position: number
  duration: number
} | null

// ── Working folders that can go (main/purge.ts) ──────────────────────────────

export type Purgeable = {
  /** the ticket or the mission it belongs to, or `setup` for a project's set-up folder */
  id: string
  project: string
  path: string
  /** why it can go, for the screen */
  reason: 'shipped' | 'merged' | 'setupDone' | 'missionDone'
}

/** A folder that can go, as the detail shows it before anything is removed (purge:list). */
export type PurgeItem = Purgeable & {
  /** `BAS-12` or `Mission 3`, and its title */
  label: string
  title: string
  projectName: string
  bytes: number
  /** files changed and not committed: git refuses to remove the folder, it stays */
  uncommitted: number
  /** commits nowhere else than this folder's branch: the branch stays, they aren't lost */
  localCommits: number
}

/** What became of a folder once freeing was asked. */
export type PurgeResult = { path: string; ok: boolean; bytes: number; reason: string }
/** A freeing under way: the folder being freed (none once done), those freed, how many are done of how many, the room freed so far. */
export type PurgeProgress = { path: string; freed: string[]; done: number; total: number; bytes: number }

/**
 * A project's overview as main reads it (`project:overview`): its README's sentence, its commits, its repo and its
 * last delivery. All but the first two are absent from a main process older than the window.
 */
export type ProjectOverviewData = {
  about: string
  /** the last fourteen days, newest first */
  commits: { hash: string; at: string; subject: string; author: string }[]
  /** how many commits in the fourteen days before */
  before?: number
  /** the last commit, whatever its age; `message` its whole message (a main process older than the window: none) */
  head?: { hash: string; at: string; subject: string; author: string; message?: string } | null
  branch?: string
  /** local branches, the current one included */
  branches?: number
  /** the last shipment at the end of its track ("Production") and the shipments still on their way */
  delivery?: { last: { at: string; stage: string; part: string; links: import('./shipmentLinks.mjs').ShipmentLink[] } | null; pending: number }
}

/** A file not committed in a working folder, by `git status`. */
export type Change = {
  path: string
  /** the two-letter code from `git status --porcelain`: "M", "A", "??"… */
  code: string
  added: number
  removed: number
}

/**
 * A file or folder of a working folder as an explorer shows it (main/repo.ts `folderFiles`): its path, its git mark —
 * new (U), modified (M), ignored by git (I), or committed —, when it last changed. `dir`: a folder whose content is read
 * only when it is opened (an ignored `node_modules`, `dist`).
 */
export type FolderEntry = { path: string; mark: 'U' | 'M' | 'I' | ''; changedAt: number; dir?: boolean }

/** A working folder's git: its branch, its distance to its remote, what lies uncommitted (main/repo.ts). */
export type RepoState = {
  branch: string
  ahead: number
  behind: number
  upstream: string | null
  changes: Change[]
}
