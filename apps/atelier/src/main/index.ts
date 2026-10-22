import { execFileSync } from 'node:child_process'
import { spotifyCommand, spotifyInstalled, spotifyOpen, spotifyState } from './spotify.js'
import type { CreatureLife } from '../shared/creature.js'
import { app, shell, BrowserWindow, dialog, ipcMain, protocol, Notification } from 'electron'
import { join, extname, basename, dirname, resolve as resolvePath } from 'node:path'
import { readFileSync, mkdirSync, writeFileSync, existsSync, readdirSync, rmSync, statSync, appendFileSync } from 'node:fs'
import { trustFolder } from './trust.js'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { survey, trackedByGit } from './inventory.js'
import type { McpContext } from '../shared/mcp.js'
import { t as tr } from '../shared/i18n/index.js'
import {
  record, declaredProjects, projectSketch, clearProjectSketch, projectRepos, setProjectRepos, declareProject, forgetProject, setting, setSetting, openRunOfTicketMission,
  putTicket, touchTicket, localTickets, deleteTicket, setTicketSession,
  setTicketWorktree, localTicket, writeBody,
  setRequest, takeRequest,
  previews,
  figmaFiles, addFigmaFile, removeFigmaFile, setTicketFigma, addTicketPr, setPrState,
  openSession, closeSession, sessionsOf, sessionFor, forgetSession, setTicketType,
  recordVerdict, recordDiscussion, discussionsAll, forgetDiscussion, markVerdictHandled, pendingScreenRequests, answerRequest,
  setDriver, setLife, takePendingSecrets,
  factoryProjects, setFactory, setFactoryBudget, factoryTickets, markFactorySeen, recordFactorySession, factorySessions,
} from './db.js'
import { movesOf, overBudget, factoryCost, wakeMessage, wakeAction, answersOf, RESUME_MESSAGE, stalled, STALL_WAKES, STALL_MESSAGE } from './factory.js'
import { fromJarvis } from '../shared/chat.js'
import type { Ask, TicketInput, TicketPhase, TicketRow, SessionPhase } from '../shared/entities.js'
import { termTicket, termPhase, termKey, isShell, CLEANUP, TICKET } from '../shared/entities.js'
import { planProgress } from '../shared/progress.js'
import { skillMessages, runCommands } from './route.js'
import { jarvisRole, jarvisKickoff, revisionKickoff, unmarked, reposRole, JARVIS_TOOLS, type JarvisJob } from './jarvis.js'
import { FOUNDATION_VERSION } from '../shared/foundationVersion.js'
import * as chat from './chat.js'
import { planUsage } from './planUsage.js'
import { trailOf, watchTrail, watchWorktree } from './trail.js'
import type { TrailEvent } from '../shared/trail.js'
import { phaseAgentsOf, agentDefinitions, sessionAgentsOf, type PhaseAgents, type SessionAgents } from '../shared/models.js'
import { foundationOf } from './foundation.js'
import { installsOf } from './installs.js'
import * as secrets from './secrets.js'
import {
  PROJECT_SESSION_FOLDER_ID,
  PROJECT_SESSION_KEY,
  type DiscussionState,
  SETUP_BRANCH,
  isProjectSessionKey,
  type ProjectSessionKind,
} from '../shared/discussion.js'
import { lifeBoardState, waitingOn, type BoardStatus, type BoardSummary } from '../shared/board.js'
import {
  newPreparation,
  withInstalls,
  setStep,
  finishPreparation,
  type Preparation,
} from '../shared/preparation.js'
import * as demos from './demo.js'
import * as releases from './release.js'
import { proofOf } from '../shared/setupChapters.js'
import { RELEASE_TERMINAL_KEY, RELEASE_FOLDER_ID, releaseIdFromKey, releaseName, progressOf } from '../shared/release.js'
import { sketchOf } from '../shared/sketch.js'
import { refsOf, skillMap } from '../shared/skillMap.js'
import { ensureRepo, localRepos, newRepo, reposIn, type LocalRepo } from './localRepos.js'
import {
  stepDurations,
  demoFacts,
  demoOutcome,
  testResultMessage,
  approvalMessage,
  demoProgress,
  type DemoRow,
  type DemoFacts,
} from '../shared/demo.js'
import { openPr, readPr } from './pr.js'
import {
  prBody,
  detectConvention,
  extractLesson,
  extractRulings,
  extractTests,
  handoffOf,
  prTitle,
  prsState,
  type TicketPr,
} from '../shared/pr.js'
import { shortId } from '../shared/format.js'
import * as thread from './thread.js'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { APP_NAME, dataFolder, worktreesFolder } from './dataFolder.js'
import {
  figmaAccounts, addFigmaAccount, removeFigmaAccount, setFigmaFileAccount, setFigmaView,
  missionOfSession,
  missionsOf,
  ticketsOfMission,
  runsOfMission,
  stopOrphanRuns,
} from './db.js'
import { addToken, checkToken, removeToken, sessionFigma, figmaNote } from './figmaAccounts.js'
import { electronCipher, nodeFetch, figmaPopups, displayState, signIn, signOut } from './figmaDisplay.js'
import { figmaChoices, fileKeyOf, nodeIdOf } from '../shared/figma.js'

/**
 * What a session gets of Figma: one Framelink per account concerned that has
 * an MCP access (in its MCP file, the token as `${VAR}`), the tokens in the
 * `claude` process environment only, and the note saying which server reads
 * which file.
 */
function figmaForSession(
  files: { name: string; link: string; account: number | null }[],
): { servers: Record<string, unknown>; env: Record<string, string>; note: string } {
  const wanted = files.flatMap((f) => (f.account == null ? [] : [f.account]))
  if (wanted.length === 0 && files.length === 0) return { servers: {}, env: {}, note: '' }
  const s = sessionFigma(wanted, electronCipher)
  const note = figmaNote(files, s.slugs)
  return { servers: s.servers, env: s.env, note }
}

/** A project's designs, for a session: its files and the ticket's screen, each with its account. */
const projectDesigns = (project: string, ticketLink = ''): { name: string; link: string; account: number | null }[] =>
  project ? figmaChoices(ticketLink, figmaFiles(project), figmaAccounts()) : []

// Installed (Jarvis.app), the sessions need the terminal's PATH: claude, git, gh, pnpm.
if (app.isPackaged) adoptLoginPath()

// The tool is called Jarvis, its data folder keeps its old name: see
// dataFolder.ts. Both BEFORE anything touches `userData` (lock, base, drafts).
app.setName(APP_NAME)
// A separate data folder (`ATELIER_DATA`): a second Jarvis with its own base,
// lock and drafts, to try a change — or a freshly built Jarvis.app — without
// touching the one in use.
app.setPath(
  'userData',
  process.env.ATELIER_DATA
    ? process.env.ATELIER_DATA
    : app.isPackaged
      ? // Jarvis.app: ~/.jarvis/data.
        dataFolder(homedir())
      : dataFolder(homedir(), true),
)

/** The repo as a single path segment: "acme/shop" → "shop". */
const folderSlug = (slug: string): string =>
  (slug.split('/').pop() || slug).replace(/[^A-Za-z0-9._-]+/g, '-')

/**
 * Where worktrees go. Configurable, because it's a machine question, not a
 * product one: everyone keeps their code where they like.
 *
 * The default avoids two traps — the repo itself, where a worktree would show
 * up in everyone's searches and builds, and the app's data folder, whose path
 * contains a space. A leading "~" is expanded: people type it naturally, and
 * `join` wouldn't understand it.
 */
const worktreesRoot = (): string => {
  const raw = setting('worktrees', '').trim() || worktreesFolder(homedir(), !app.isPackaged)
  return raw.startsWith('~') ? join(homedir(), raw.slice(1)) : raw
}
import {
  read, DEFAULT_ROOT, scopes, slugOf, pickedFolder, initRepo,
} from './projects.js'
import { subProjectsRole } from '../shared/setup.js'
import type { DiffRange, Project, Scope } from '../shared/types.js'
import * as projectIcons from './projectIcon.js'
import { editors, reveal, openWith, openAtLine, copy } from './opener.js'
import { ghState, repoLinks, loginWithToken, SCOPES } from './github.js'
import * as draft from './draft.js'
import * as terminal from './terminal.js'
import * as mcp from './mcp.js'
import * as repo from './repo.js'
import * as transcript from './transcript.js'
import * as memory from './memory.js'
import { watchScreenshots } from './screenshots.js'
import { purgeableTickets, sizeOf, type Purgeable } from './purge.js'
import { activityOfFiles } from './home.js'
import type { HomeData, HomeTicket } from '../shared/home.js'
import { watchClipboardImages } from './clipboardImages.js'
import { maskable, redact, redactDeep } from '../shared/redact.js'
import { makeScanner, transcriptsUnder } from './leaks.js'
import { discussionTitle } from '../shared/discussionTitle.js'
import { cleanupRole, CLEANUP_KICKOFF } from './cleanup.js'
import { setStudioGuardrails } from '../shared/demo.js'
import { pluginDir, mcpServerPath } from './plugin.js'
import { adoptLoginPath } from './shellPath.js'
import * as update from './update.js'
import * as accounts from './claudeAccounts.js'
import { startDevice, stopDevices } from './devices.js'

/** A declared project's sub-projects, as the detection sees them now. */
const scopesOf = (path: string): Scope[] => {
  const d = declaredProjects().find((x) => x.path === path)
  return (d && projectOf(d.path, d.slug)?.scopes) || []
}

/** A declared project, read on disk: its sub-projects are what the detection sees now. */
const projectOf = (path: string, slug: string): Project | null => read(path, slug)

/** A project's secrets, for a session's or a command's environment (never shown, never written in the repo). */
const projectSecrets = (project: string): Record<string, string> => {
  try {
    return secrets.envFor(electronCipher, project)
  } catch {
    return {}
  }
}
/** Where a project's discussion keeps the id of its conversation, to resume it after a restart. */
const conversationFile = (folderId: string): string => join(draft.folderOf(folderId), 'conversation')
const savedConversation = (folderId: string): string => {
  try {
    return readFileSync(conversationFile(folderId), 'utf8').trim()
  } catch {
    return ''
  }
}

/** What must never come back to the screen from a project's sessions: its secrets' values, and its `.env` values. */
const secretMask = (project: string): string[] =>
  project ? maskable([...Object.values(projectSecrets(project)), ...secrets.envFileValues(project)]) : []

/** What a ticket's thread knows about it: its worktree. The thread comes from Claude Code and is complete. */
const threadSettingsOf = (t: TicketRow): thread.ThreadSettings => ({ root: t.worktree })

/**
 * Where a terminal's bytes go. A session opened from the screen talks to it;
 * a session the atelier opens on its own — the ticket session, started from a
 * discussion or told about the person's test — talks to every window, and a ticket's screen reattaches when it opens
 * (`term:attach`).
 */
type Sender = (channel: string, ...args: unknown[]) => void

const toScreen =
  (e: Electron.IpcMainInvokeEvent): Sender =>
  (channel, ...args) => {
    if (!e.sender.isDestroyed()) e.sender.send(channel, ...args)
  }

const toAllWindows: Sender = (channel, ...args) => {
  for (const w of BrowserWindow.getAllWindows())
    if (!w.webContents.isDestroyed()) w.webContents.send(channel, ...args)
}

/**
 * A ticket's sessions that are answering right now. A closed session's marker
 * doesn't count, and is removed along the way (see `draft.busySessions`).
 */
const closedSessions = (ticket: string): Set<string> =>
  new Set(sessionsOf(ticket).filter((s) => s.ended_at !== null).map((s) => s.id))

const busySessionsOf = (ticket: string): Set<string> =>
  new Set(draft.busySessions(ticket, closedSessions(ticket)))

/**
 * A ticket's questions that are REALLY waiting: those of a closed session
 * — stopped with the button, killed from outside, crashed — are dropped.
 */
const pendingAsksOf = (ticket: string): Ask[] => draft.pendingAsks(ticket, closedSessions(ticket))

/**
 * A Jarvis session runs in a terminal or in the chat (main/chat.ts): these answer for both, so
 * whoever talks to a session doesn't need to know where it runs.
 */
const sessions = {
  alive: (): string[] => [...terminal.alive(), ...chat.keys()],
  send: (key: string, text: string): void => {
    if (chat.isOpen(key)) chat.send(key, text)
    else terminal.send(key, text)
  },
  close: (key: string): void => {
    terminal.close(key)
    chat.close(key)
  },
  /** Its process runs: a chat is open as soon as its screen is, but runs from its first message. */
  running: (key: string): boolean => terminal.alive().includes(key) || chat.isRunning(key),
}

/** Each phase's agent (Réglages › Agents), defaults included; an older setting held models only. */
const phaseAgents = (): PhaseAgents => phaseAgentsOf(setting('phaseAgents', '') || setting('phaseModels', ''))
/** The model and effort of each session Jarvis launches (Réglages › Agents). */
const sessionAgents = (): SessionAgents => sessionAgentsOf(setting('sessionAgents', ''))

/** Sessions the person moved to the terminal: they stay there until they come back to the chat. */
const inTerminal = new Set<string>()

/**
 * End a session: its database row, its activity marker, its questions, then
 * its terminal.
 *
 * `terminal.close` cuts the pty's exit callback — on purpose, a killed terminal
 * no longer talks to a screen that may be gone — so the cleanup that callback
 * does must happen here. It didn't: a cleanup closed right after `phase_done`,
 * while it was finishing its turn and before its `Stop` hook removed the
 * marker, stayed "busy" forever, even though its session was closed in the
 * database.
 */
const endSession = (key: string): void => {
  if (!isShell(key)) {
    const ticket = termTicket(key)
    const s = sessionFor(ticket, termPhase(key))
    if (s) {
      closeSession(s.id)
      draft.clearBusy(ticket, s.id)
      draft.clearAsks(ticket, s.id)
    }
  }
  sessions.close(key)
}

/**
 * Each ticket's worktree preparation, in memory: its steps for the screen (`ticket:preparation`),
 * and the tickets whose « Démarrer » was clicked and whose session isn't open yet — the board
 * shows them at work from the click, not a minute later.
 */
const preparations = new Map<string, Preparation>()
const startingTickets = new Set<string>()

/**
 * A ticket's board state and progress (decision 023): the jarvis:ticket session carries it.
 * Without a ticket session, the ticket is to do: the cleanup prepares it, nobody works on it.
 * The board shows what the session declared with ticket_state, and the test plan's progress
 * once it's to test or the AI demo runs.
 */
const ticketBoardStatus = (t: TicketRow, aliveKeys: Set<string>): BoardStatus => {
  const s = sessionFor(t.id, TICKET)
  if (!s) return { state: startingTickets.has(t.id) ? 'inProgress' : 'todo', progress: null, subagents: 0, demo: null }
  const alive = aliveKeys.has(termKey(t.id, TICKET))
  const question = pendingAsksOf(t.id).length > 0
  // Only a running process has subagents at work: those of a session that stopped died with it.
  const subagents =
    alive && sessions.running(termKey(t.id, TICKET)) && s.ended_at === null ? thread.activeSubagents(s.id, threadSettingsOf(t)) : 0
  const demo = demoFactsOf(t.id)
  const plan = planProgress(t.plan?.trim() ? t.plan : (t.body ?? ''))
  const showDemo = demo && (demo.state === 'toTest' || demo.state === 'running') && t.life_state !== 'working'
  const progress = showDemo
    ? demoProgress(demo)
    : plan
      ? { stage: 'code' as const, done: plan.done, total: plan.total, label: tr('progress.codeOf', { done: plan.done, total: plan.total }) }
      : null
  const state = lifeBoardState(t.life_state ?? '', question)
  // At work by what it last said, but nothing runs: it was cut off, and stays where it was.
  const interrupted = state === 'inProgress' && !sessions.running(termKey(t.id, TICKET)) && !startingTickets.has(t.id)
  return { state, progress, subagents, demo, interrupted }
}

/** What a ticket's latest demo tells its board state (decision 015); null without a demo. */
const demoFactsOf = (ticket: string): DemoFacts | null => {
  const latest = demos.demosOf(ticket).at(-1) ?? null
  return latest ? demoFacts({ latest, steps: demos.demoStepsOf(latest.id) }) : null
}
import type { TicketType } from '../shared/templates.js'

/** The folders where the app looks for repos. Configurable, with a sensible default. */
function roots(): string[] {
  try {
    const l = JSON.parse(setting('roots', '[]')) as string[]
    if (Array.isArray(l) && l.length > 0) return l
  } catch {
    /* broken setting: fall back to the default */
  }
  return [DEFAULT_ROOT]
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#F9FAFC',
    title: APP_NAME,
    titleBarStyle: 'hiddenInset',
    // The traffic lights are centered in the 40 px bar (h-10): (40 − 12) / 2 = 14.
    // Higher up, they touched the window's rounded corner and the system
    // clipped one — we don't stick them to the corner, we center them.
    trafficLightPosition: { x: 20, y: 14 },
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
      // Web previews: a third-party page runs in its own process, behind a
      // <webview> tag, with no access to our preload or to node.
      webviewTag: true,
    },
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())
  // The whole screen's size, as a browser's (Theo, 2026-10-22: « la police un peu petite de manière générale »):
  // ⌘+ / ⌘− a step, ⌘0 back to 100 %, kept for the next launch. By the key's character, so an AZERTY's + and − work.
  const zoomSteps = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5]
  const zoomOf = (): number => {
    const z = Number(setting('zoom', '1'))
    return zoomSteps.includes(z) ? z : 1
  }
  mainWindow.webContents.on('did-finish-load', () => mainWindow.webContents.setZoomFactor(zoomOf()))
  mainWindow.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || !(input.meta || input.control) || input.alt) return
    const k = zoomSteps.indexOf(zoomOf())
    const next = input.key === '+' || input.key === '=' ? zoomSteps[Math.min(k + 1, zoomSteps.length - 1)] : input.key === '-' ? zoomSteps[Math.max(k - 1, 0)] : input.key === '0' ? 1 : null
    if (next === null) return
    e.preventDefault()
    setSetting('zoom', String(next))
    mainWindow.webContents.setZoomFactor(next)
  })
  // The screen's process gone — out of memory, a crash — leaves a white window (2026-10-21): it reloads by itself,
  // the sessions (in this process) never stopped. Its reason goes to the data folder's `crashes.log`. Three in a
  // minute: something breaks it as it loads, it stays as it is rather than loop.
  const reloads: number[] = []
  mainWindow.webContents.on('render-process-gone', (_e, d) => {
    try {
      appendFileSync(join(app.getPath('userData'), 'crashes.log'), `${new Date().toISOString()} screen gone: ${d.reason} (exit ${d.exitCode})\n`)
    } catch {
      /* nowhere to write: the reload matters more */
    }
    if (d.reason === 'clean-exit' || mainWindow.isDestroyed()) return
    const now = Date.now()
    while (reloads.length > 0 && now - reloads[0] > 60_000) reloads.shift()
    if (reloads.length >= 3) return
    reloads.push(now)
    mainWindow.webContents.reload()
  })
  // A Figma tab's popups stay in its account's connection when they're
  // figma.com, open in the browser otherwise; other webviews keep none.
  mainWindow.webContents.on('did-attach-webview', (_e, wc) => figmaPopups(wc))
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  // The window never leaves Jarvis (Theo, 2026-10-19: a link took the whole window to GitHub): a link
  // that would navigate it goes to the screen, which asks where to open it.
  mainWindow.webContents.on('will-navigate', (e, url) => {
    const own = url.startsWith('file:') || (!!process.env['ELECTRON_RENDERER_URL'] && url.startsWith(process.env['ELECTRON_RENDERER_URL']))
    if (own) return
    e.preventDefault()
    if (/^https?:\/\//.test(url)) mainWindow.webContents.send('link:navigate', url)
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else mainWindow.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

// A single instance, and that's structural: they all share the same data
// folder, hence the same SQLite database and the same drafts. Two ateliers open
// means two screens contradicting each other about a ticket's state, and a
// terminal alive in one that you look for in the other. A second launch hands
// over to the one already running.
// A debugging port, only when asked (`ATELIER_CDP`): scripts/capture screenshots
// the atelier and clicks in it — the dev one, or a Jarvis.app being checked.
if (process.env.ATELIER_CDP)
  app.commandLine.appendSwitch('remote-debugging-port', process.env.ATELIER_CDP)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [w] = BrowserWindow.getAllWindows()
    if (!w) return
    if (w.isMinimized()) w.restore()
    w.focus()
  })
}

/**
 * A ticket's images go through a protocol of our own.
 *
 * They used to live at `file://`, and Chromium REFUSES to load a `file://`
 * from a page served over http — which is the case in development. The
 * screenshot showed as an empty square, and only there: in production, where
 * the page is itself a file, it would have worked. A bug that only half shows
 * is worse than an obvious one.
 *
 * `atelier://image/<ticket>/<name>` works on both sides, and only gives access
 * to a ticket's images folder — not to the disk.
 */
protocol.registerSchemesAsPrivileged([
  { scheme: 'atelier', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

app.whenReady().then(() => {
  protocol.handle('atelier', (request) => {
    const u = new URL(request.url)
    // atelier://image/<ticket>/<name>
    const segments = [u.hostname, ...u.pathname.split('/')]
      .flatMap((x) => x.split('/'))
      .filter((x) => x !== '')
      .map((x) => decodeURIComponent(x))
    // atelier://demo/<step>: a demo step's screenshot, read from the database.
    if (segments[0] === 'demo' && segments.length === 2) {
      const bytes = demos.screenshotOf(Number(segments[1]))
      if (!bytes) return new Response('', { status: 404 })
      return new Response(bytes as unknown as BodyInit, { headers: { 'content-type': 'image/png' } })
    }
    if (segments[0] !== 'image' || segments.length < 3) {
      console.log('[atelier] adresse d’image incomprise :', request.url)
      return new Response('', { status: 404 })
    }
    const [, ticket, ...rest] = segments
    // No traversal: a name that escapes the images folder is refused.
    const folder = join(draft.folderOf(ticket), 'images')
    const filePath = join(folder, rest.join('/'))
    if (!filePath.startsWith(`${folder}/`)) return new Response('', { status: 403 })
    try {
      // Read ourselves rather than relayed: `net.fetch` to a `file://` depends
      // on settings that change between Electron versions, and a relay that
      // fails silently renders an empty square without a word.
      const bytes = readFileSync(filePath)
      const ext = extname(filePath).toLowerCase()
      const type =
        ext === '.png'
          ? 'image/png'
          : ext === '.gif'
            ? 'image/gif'
            : ext === '.webp'
              ? 'image/webp'
              : ext === '.svg'
                ? 'image/svg+xml'
                : 'image/jpeg'
      return new Response(bytes as unknown as BodyInit, { headers: { 'content-type': type } })
    } catch (e) {
      console.log('[atelier] image illisible :', filePath, String(e))
      return new Response('', { status: 404 })
    }
  })

  electronApp.setAppUserModelId('jarvis')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  // The database lives in the app's data folder, not in the repo.
  process.env['ATELIER_BASE'] = join(app.getPath('userData'), 'atelier.db')
  // The studio's guardrails, the same for every project and every session.
  try {
    const plugin = pluginDir()
    const read = (f: string): string => {
      try {
        return readFileSync(join(plugin ?? '', f), 'utf8').replace(/^# .*\n+/, '')
      } catch {
        return ''
      }
    }
    if (plugin) setStudioGuardrails(read('guardrails.md'), read('architecture.md'))
  } catch {
    /* without the file, sessions keep the short rule */
  }
  draft.init(app.getPath('userData'))

  // The previous launch's questions and activity markers are necessarily
  // dead: their hooks were child processes of sessions that are gone. Keeping
  // them showed questions nobody was listening to.
  draft.sweepAsks()

  // The survey is read on demand: the truth is on disk, the database only
  // keeps its history.
  // What the user declared, reread from disk on every call.
  ipcMain.handle('projects:list', () =>
    declaredProjects()
      .map((d) => projectOf(d.path, d.slug))
      .filter((p) => p !== null),
  )

  // « Ajouter un projet » declares the folder; its setup session opens next.
  ipcMain.handle('projects:add', (_e, path: string) => {
    const slug = slugOf(path)
    declareProject(path, slug, basename(path))
    return projectOf(path, slug)
  })

  // ── The tunnel: bringing a project in, its repositories first (Theo, 2026-10-15) ──
  // Local first: the repos on this Mac, under the roots and beside the projects already here.
  let reposCache: { at: number; list: LocalRepo[] } | null = null
  ipcMain.handle('tunnel:repos', () => {
    if (!reposCache || Date.now() - reposCache.at > 60_000) {
      const beside = declaredProjects().map((d) => dirname(d.path))
      reposCache = { at: Date.now(), list: localRepos([...new Set([...roots(), ...beside])], [worktreesRoot()]) }
    }
    const declared = declaredProjects()
    const attached = new Map(declared.flatMap((d) => projectRepos(d.path).map((r) => [r, d.name] as const)))
    return reposCache.list.map((r) => ({ ...r, inJarvis: declared.find((d) => d.path === r.path)?.name ?? attached.get(r.path) ?? null }))
  })
  /** A chosen repo's stacks, as the project page would show them: the main ones, a few. */
  ipcMain.handle('tunnel:stacks', (_e, path: string) => [...new Set(scopes(path).flatMap((x) => x.stacks.map((h) => h.stack)))].slice(0, 4))
  /** « Un autre dossier… »: a repo, or the repos inside it, or a folder to make one. */
  ipcMain.handle('tunnel:pick', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[] }
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (r.canceled || !r.filePaths[0]) return null
    const path = r.filePaths[0]
    const isRepo = existsSync(join(path, '.git'))
    return { path, isRepo, inside: isRepo ? [] : reposIn(path) }
  })
  ipcMain.handle('tunnel:makeRepo', (_e, path: string) => {
    ensureRepo(path)
    reposCache = null
  })
  /** « Un dossier neuf »: under the first root, a repo with its first commit. */
  ipcMain.handle('tunnel:newFolder', (_e, name: string) => {
    try {
      const path = newRepo(roots()[0] ?? DEFAULT_ROOT, name)
      reposCache = null
      return { ok: true as const, path }
    } catch (err) {
      return { ok: false as const, reason: err instanceof Error ? err.message : String(err) }
    }
  })
  /** The project, made: its primary declared, its secondaries attached. */
  ipcMain.handle('tunnel:create', (_e, primary: string, secondaries: string[]) => {
    ensureRepo(primary)
    const slug = slugOf(primary)
    declareProject(primary, slug, basename(primary))
    setProjectRepos(primary, secondaries)
    reposCache = null
    return projectOf(primary, slug)
  })

  // ── The folder of a project to add ──────────────────────────────────────
  ipcMain.handle('setup:pickFolder', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[] }
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (r.canceled || !r.filePaths[0]) return null
    const path = r.filePaths[0]
    return pickedFolder(path, declaredProjects().some((d) => d.path === path))
  })
  ipcMain.handle('setup:initGit', (_e, path: string) => {
    initRepo(path)
    return pickedFolder(path, declaredProjects().some((d) => d.path === path))
  })

  ipcMain.handle('projects:remove', (_e, path: string) => {
    forgetProject(path)
  })

  ipcMain.handle('settings:roots', () => roots())
  ipcMain.handle('settings:setRoots', (_e, list: string[]) => {
    setSetting('roots', JSON.stringify(list.filter(Boolean)))
    return roots()
  })
  /** One of Jarvis's skills, whole: what the organigram opens on a click. */
  ipcMain.handle('settings:skillText', (_e, name: string) => {
    const dir = pluginDir()
    if (!dir || !/^[a-z][a-z-]*$/.test(name)) return null
    const file = join(dir, 'skills', name, 'SKILL.md')
    return existsSync(file) ? readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, '') : null
  })
  /** Jarvis's own skills in layers, from brain (Réglages › Skills): read from the skills, never kept by hand. */
  ipcMain.handle('settings:skillMap', () => {
    const dir = pluginDir()
    if (!dir) return null
    const root = join(dir, 'skills')
    const names = readdirSync(root).filter((n) => existsSync(join(root, n, 'SKILL.md')))
    const facts = names.map((name) => {
      const text = readFileSync(join(root, name, 'SKILL.md'), 'utf8')
      const description = /^description:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? ''
      const body = text.replace(/^---[\s\S]*?---/, '')
      return { name, description, refs: refsOf(body, names, name) }
    })
    return skillMap(facts)
  })
  // The language Jarvis speaks with the person (Réglages › Jarvis), French by default.
  ipcMain.handle('settings:language', () => setting('language', 'French'))
  ipcMain.handle('settings:setLanguage', (_e, v: string) => setSetting('language', v === 'English' ? 'English' : 'French'))
  ipcMain.handle('settings:worktrees', () => ({
    value: setting('worktrees', ''),
    effective: worktreesRoot(),
  }))
  // Each phase's agent (Réglages › Agents): its model and effort, given to the sessions launched next.
  ipcMain.handle('settings:phaseAgents', () => phaseAgents())
  ipcMain.handle('settings:setPhaseAgents', (_e, m: Partial<PhaseAgents>) => {
    setSetting('phaseAgents', JSON.stringify(phaseAgentsOf(JSON.stringify({ ...phaseAgents(), ...m }))))
    return phaseAgents()
  })
  ipcMain.handle('settings:sessionAgents', () => sessionAgents())
  ipcMain.handle('settings:setSessionAgents', (_e, m: Partial<SessionAgents>) => {
    setSetting('sessionAgents', JSON.stringify(sessionAgentsOf(JSON.stringify({ ...sessionAgents(), ...m }))))
    return sessionAgents()
  })
  /** The models the account offers, as Claude Code lists them. */
  ipcMain.handle('settings:models', () => chat.availableModels())
  ipcMain.handle('settings:setWorktrees', (_e, v: string) => {
    setSetting('worktrees', v.trim())
    return worktreesRoot()
  })

  // ── A ticket's draft, and the session writing it ──────────────────────
  const watchers = new Map<string, { close: () => void }>()

  // What the ticket's sessions read and write, as they do it (main/trail.ts): the whole trail at
  // opening, then each call as it lands, while the page is open.
  const trailWatchers = new Map<string, { close: () => void }>()
  ipcMain.handle('trail:open', (e, id: string) => {
    trailWatchers.get(id)?.close()
    const add = (events: TrailEvent[]): void => {
      if (!e.sender.isDestroyed()) e.sender.send('trail:add', id, events)
    }
    const w = watchTrail(draft.folderOf(id), add)
    // And the ticket's folder itself: a file rewritten by a script shows too.
    const files = watchWorktree(localTicket(id)?.worktree ?? '', draft.folderOf(id), add)
    trailWatchers.set(id, { close: () => (w?.close(), files?.close()) })
    return trailOf(draft.folderOf(id))
  })
  ipcMain.handle('trail:close', (_e, id: string) => {
    trailWatchers.get(id)?.close()
    trailWatchers.delete(id)
  })

  ipcMain.handle('draft:open', (e, id: string) => {
    draft.create(id)
    watchers.get(id)?.close()
    // The folder holds the ticket, the questions and the markers: a single
    // watch, and the screen receives everything that may have changed.
    const w = draft.watch(id, () => {
      // The window may be gone between two ticks of the watcher: on shutdown,
      // the timer still fires and Electron throws "Render frame was disposed".
      // We check rather than leave an error trace on every close.
      if (e.sender.isDestroyed()) return
      e.sender.send('draft:change', id, { asks: pendingAsksOf(id) })
    })
    if (w) watchers.set(id, w)
    return {
      path: draft.pathOf(id),
      asks: pendingAsksOf(id),
    }
  })

  /**
   * A ticket's content and its board state.
   *
   * It comes from the DATABASE: the agent writes it through the MCP server, not
   * by dropping files. The screen rereads it regularly — a database write
   * doesn't stir a folder watcher.
   */
  ipcMain.handle('ticket:content', (_e, id: string) => {
    const t = localTicket(id)
    return {
      // Cleaned up or not. It comes from the database and NOT from the screen:
      // the MCP server sets it when the cleanup calls phase_done.
      // Any other value an old ticket might carry counts as "ready".
      phase: (t?.phase === 'raw' ? 'raw' : 'ready') as TicketPhase,
      // The type can change along the way: the cleanup corrects it from the
      // request, and it can be changed by hand.
      type: (t?.type === 'bug' ? 'bug' : 'feature') as TicketType,
      // The board column, for the ticket's metadata.
      boardState: t ? ticketBoardStatus(t, new Set(sessions.alive())) : null,
      // The pages a session put on screen. They arrive through the same poll as
      // the ticket: a tab appears with nothing else to wire up.
      previews: previews(id),
      body: t?.body ?? '',
      // The plan the ticket session wrote, apart from the request (its own tab).
      plan: t?.plan ?? '',
      // Its PRs, one per repo it touches. Their state is reread from GitHub in the background, at most once a
      // minute.
      prs: prsOf(t),
      // In prod once a release took it — a merged PR is only in the branch tickets go to (dev for appwin).
      released: releases.shippedTickets().includes(id),
      // What its session left for the release (ticket_state).
      releaseNote: t?.release_note ?? '',
    }
  })

  const prsOf = (t: TicketRow | null): TicketPr[] => {
    if (!t) return []
    refreshPrState(t)
    return t.prs
  }

  // Answer a question asked by the agent: the hook is waiting for this file.
  ipcMain.handle('ask:reply', (_e, id: string, qid: string, answer: string) =>
    draft.replyAsk(id, qid, answer),
  )

  ipcMain.handle('draft:image', (_e, id: string, name: string, data: Uint8Array) =>
    draft.attachImage(id, name, data),
  )

  // Is there a conversation to resume, or must a new one be opened?
  ipcMain.handle('session:canResume', (_e, s: string) => transcript.transcriptExists(s))
  ipcMain.handle('draft:newId', () => draft.newId())
  ipcMain.handle('ticket:put', (_e, t: TicketInput) => putTicket(t))
  ipcMain.handle(
    'ticket:touch',
    async (_e, id: string, title: string) => {
      touchTicket(id, title)
      /* The branch takes the REAL title as soon as it exists.
         The worktree is born with the ticket, so before the cleanup has written
         anything: its branch carried the first line of the raw request —
         "feat/fait-ce-ticket-…". It is now born under an openly provisional
         name, and that prefix is what says, once and only once, that it still
         needs renaming. */
      const t = localTicket(id)
      if (!t?.branch.startsWith('ticket/') || title.trim() === '') return
      const branchName = repo.branchName(t.type, title, id)
      if (await repo.renameBranch(t.project, t.branch, branchName)) {
        setTicketWorktree(id, t.worktree, branchName)
      }
    },
  )
  // The list is reread every 1.5 s: that's where the state of PRs to ship and
  // their CI gets refreshed (at most once a minute per ticket), not only when
  // a ticket is opened.
  ipcMain.handle('ticket:list', () => {
    const l = localTickets()
    for (const t of l) refreshPrState(t)
    return l
  })
  /** What a ticket's worktree holds that isn't committed. */
  ipcMain.handle('ticket:dirty', async (_e, id: string) => {
    const t = localTicket(id)
    if (!t?.worktree) return { count: 0, files: [], branch: '', unique: false, elsewhere: [] }
    const [dirty, br] = await Promise.all([
      repo.dirtyFiles(t.worktree),
      repo.branchContainment(t.project, t.branch),
    ])
    return { ...dirty, branch: t.branch, ...br }
  })

  ipcMain.handle(
    'ticket:delete',
    async (_e, id: string, force = false, withWorktree = true, withBranch = false) => {
    // The draft folder goes too: without this, thirteen orphan folders pile up
    // for three tickets.
    watchers.get(id)?.close()
    watchers.delete(id)
    // Its sessions stop, in a terminal or in the chat.
    for (const key of new Set([...terminal.states().map((x) => x.id), ...sessions.alive()]))
      if (termTicket(key) === id) endSession(key)
    // And the worktree too. Since it's born WITH the ticket, a quickly jotted
    // idea would leave a copy of the repo behind. Git refuses if it holds
    // uncommitted work, and that's good: one folder too many beats lost work.
    const t = localTicket(id)
    if (t?.worktree && withWorktree) {
      const r = await repo.removeWorktree(t.project, t.worktree, force)
      // A worktree that refuses to go STOPS the deletion. Erasing the ticket
      // while leaving its folder behind loses the only link that could find it.
      if (!r.ok) return { ok: false, reason: r.reason }
      // The branch AFTER the worktree: git refuses to delete a branch that a
      // worktree still uses.
      if (withBranch && t.branch) await repo.removeBranch(t.project, t.branch)
    }
    draft.remove(id)
    deleteTicket(id)
    return { ok: true, reason: '' }
  },
  )

  // ── A repo's state, to check what the agent claims ───────────────────────
  ipcMain.handle('repo:branch', (_e, cwd: string) => repo.branchStats(cwd))
  ipcMain.handle('repo:branchDiff', (_e, cwd: string, range?: DiffRange, local?: boolean) => repo.branchDiff(cwd, range, local === true))
  ipcMain.handle('repo:fileDiff', (_e, cwd: string, filePath: string, from: 'branche' | 'travail', range?: DiffRange, whole?: boolean, local?: boolean) =>
    repo.fileDiff(cwd, filePath, from, range, whole === true, local === true),
  )

  /**
   * A ticket's worktree, created when first needed.
   *
   * Done here and not in the screen: it's a disk operation, it must survive the
   * window closing and be reportable if it fails.
   */
  type WorktreeResult = { ok: boolean; path?: string; branch?: string; reason?: string; graft?: unknown }

  /**
   * The preparation running for each ticket. Started ahead (the cleanup is over) or by
   * « Démarrer »: whoever comes second waits for the same one, never a second git worktree add
   * or npm ci in the same folder.
   */
  const preparing = new Map<string, Promise<WorktreeResult>>()

  /** A ticket's isolated folder. Idempotent: returns the existing one, or the one being prepared. */
  const ensureWorktree = (id: string): Promise<WorktreeResult> => {
    const running = preparing.get(id)
    if (running) return running
    const t = localTicket(id)
    if (!t) return Promise.resolve({ ok: false, reason: tr('main.ticketNotFound') })
    // A folder purged once its ticket shipped (main/purge.ts) is rebuilt from its branch.
    if (t.worktree && existsSync(t.worktree)) {
      // An existing worktree: its `.env` links brought up to date (a new one in the repo, an old copy).
      void repo.linkEnvs(t.project, t.worktree).catch(() => undefined)
      return Promise.resolve({ ok: true, path: t.worktree, branch: t.branch })
    }
    const p = prepareWorktree(id).finally(() => preparing.delete(id))
    preparing.set(id, p)
    return p
  }

  /** The worktree, the env files, the installs — each step reported in `preparations`. */
  const prepareWorktree = async (id: string): Promise<WorktreeResult> => {
    const t = localTicket(id)
    if (!t) return { ok: false, reason: tr('main.ticketNotFound') }
    let prep = newPreparation()
    const move = (i: number, state: Parameters<typeof setStep>[2]): void => {
      prep = setStep(prep, i, state)
      preparations.set(id, prep)
    }
    preparations.set(id, prep)

    /* Until the cleanup has written the real title, the name is OPENLY
       provisional. It already was in practice — it reused the first line of
       the raw request — but nothing said so, so nothing could fix it.
       "ticket/" is the mark that triggers the rename as soon as the title
       exists. */
    // A ticket rebuilding its purged folder keeps its branch.
    const branch = t.branch || (t.title.trim() === '' ? `ticket/${t.id}` : repo.branchName(t.type, t.title, t.id))
    const path = join(worktreesRoot(), folderSlug(t.slug), t.id)
    try {
      move(0, 'running')
      await repo.worktree(t.project, path, branch)
      move(0, 'done')
      // What git doesn't provide: the `.env` files, linked from the project's folder. Any other ignored
      // file a part needs, the session copies when it misses it, and remembers (decision 026).
      move(1, 'running')
      const graft = await repo.graft(t.project, path)
      move(1, graft.errors.length > 0 ? 'failed' : 'done')
      setTicketWorktree(id, path, branch)
      // Claude Code asks « do you trust this folder? » for a new folder, and a
      // step runs with nobody to answer. The project was added on purpose: its
      // worktree is trusted like it.
      trustFolder(path)
      // The dependencies, installed the way the repo says today (installs.ts: its lockfiles), so no
      // step starts on missing ones. A failure doesn't block: it's recorded, the session sees it.
      // One command at a time, so the screen can say which one runs.
      const install = installsOf(path)
      if (install.length > 0) {
        prep = withInstalls(prep, install)
        preparations.set(id, prep)
        const env = projectSecrets(localTicket(id)?.project ?? '')
        const logs: string[] = []
        let ok = true
        for (const [k, c] of install.entries()) {
          move(2 + k, 'running')
          const r = await runCommands(path, [c], undefined, env)
          move(2 + k, r.ok ? 'done' : 'failed')
          ok &&= r.ok
          logs.push(r.log)
        }
        recordVerdict({ ticket: id, step: 'install', verdict: ok ? 'passed' : 'failed', note: logs.join('\n\n') })
        // `install` may rewrite a lockfile: never let it reach a commit (guardrail).
        await repo.restoreTracked(path).catch(() => undefined)
      }
      return { ok: true, path, branch, graft }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) }
    } finally {
      preparations.set(id, finishPreparation(prep))
    }
  }

  /** A ticket's preparation, for the screen that waits on it; null if none ran since Jarvis started. */
  ipcMain.handle('ticket:preparation', (_e, id: string) => preparations.get(id) ?? null)

  /** Tickets whose worktree was prepared ahead once already: a failure isn't retried every tick. */
  const preparedAhead = new Set<string>()


  // ── A repo's MCP servers ──────────────────────────────────────────────────
  ipcMain.handle('mcp:read', (_e, repo: string) => mcp.read(repo))
  ipcMain.handle('mcp:preview', (_e, servers) => mcp.preview(servers))
  ipcMain.handle('mcp:write', (_e, repo: string, servers) => mcp.write(repo, servers))
  ipcMain.handle('mcp:context', (_e, repo: string): McpContext => {
    const d = declaredProjects().find((x) => x.path === repo)
    const p = d ? projectOf(d.path, d.slug) : null
    const scopes = p?.scopes ?? []
    return {
      stacks: [...new Set(scopes.flatMap((s) => s.stacks.map((h) => h.stack)))],
      dependencies: mcp.dependenciesOf(repo, scopes.map((s) => s.path)),
      committed: trackedByGit(repo, '.mcp.json'),
    }
  })
  ipcMain.handle('mcp:detect', (_e, repo: string, kind: 'supabase-ref') => mcp.detect(repo, kind))
  // Whether a variable reaches the project's sessions — its secrets, or the machine's environment.
  // Never its value.
  ipcMain.handle('mcp:envHas', (_e, names: string[], project = '') => {
    const own = projectSecrets(project)
    return Object.fromEntries(names.map((n) => [n, !!own[n] || !!process.env[n]]))
  })

  // ── The real terminal, with the full TUI ─────────────────────────────────
  /**
   * What sets a ticket's two sessions apart: their role, their kickoff, their
   * right to write in the repo, and the plugins they load. Everything else —
   * terminal, hooks, questions, resume — is the same machinery.
   *
   * The cleanup reads the request and writes the ticket through the MCP
   * server; the ticket session goes from the interview to code in the same
   * thread, so it writes and runs commands.
   */
  /** What a Jarvis session is given, whether it runs in a terminal or in the chat. */
  type JarvisLaunch = {
    job: JarvisJob
    /** its own folder: drafts, questions, MCP file */
    folderId: string
    cwd: string
    project: string
    projectName: string
    session: string
    resuming: boolean
    /** its first message; '' waits for the person */
    prompt: string
    /** a ticket's own design link */
    figmaLink?: string
  }

  /**
   * Jarvis, prepared (main/jarvis.ts): the one way a discussion, a ticket, a release and the setup
   * are set up, with the same rights and tools. What differs is passed in: where it works, what it
   * is attached to, and what it's told first.
   */

  const jarvisSpec = (d: JarvisLaunch): chat.ChatSpec => {
    // Its designs: Framelink for their accounts, and which server reads which file.
    const figma = figmaForSession(projectDesigns(d.project, d.figmaLink ?? ''))
    const hasFoundation = foundationOf(d.cwd).foundation !== null
    if (d.job.kind === 'ticket') mkdirSync(join(draft.folderOf(d.folderId), 'demo'), { recursive: true })
    return {
      cwd: d.cwd,
      session: d.session,
      resuming: d.resuming,
      role: [jarvisRole({ projectName: d.projectName, job: d.job, hasFoundation, language: setting('language', 'French') }), subProjectsRole(scopesOf(d.project)), reposRole(d.project, projectRepos(d.project)), figma.note]
        .filter(Boolean)
        .join('\n\n'),
      // The same rights for every job. AskUserQuestion: a hook diverts it to the screen.
      tools: JARVIS_TOOLS.split(','),
      model: sessionAgents()[d.job.kind].model,
      effort: sessionAgents()[d.job.kind].effort,
      // Its memory: the repo's, in the folder it works in (main/memory.ts).
      settingsPath: draft.settingsFile(d.folderId, true, d.job.kind, memory.memoryDirOf(d.cwd)),
      // The source of trust is the repo, not the machine: a project gets the servers it
      // declares, and ours. Measured on 2026-10-07: the system prompt drops from 31,131 to
      // 16,542 tokens, a turn from $0.22 to $0.04.
      mcpConfigPath: draft.mcpConfig(
        d.folderId,
        d.cwd,
        { phase: d.job.kind, session: d.session, server: mcpServerPath(), dbPath: process.env['ATELIER_BASE'] ?? '', project: d.project, worktrees: worktreesRoot() },
        figma.servers,
      ),
      // Our skills, loaded explicitly: the project's settings don't see them.
      plugin: pluginDir(),
      // One subagent type per phase, with the model and effort set in Réglages › Agents.
      agents: agentDefinitions(phaseAgents()),
      // Every session sees the project's other repositories, as a dev with both open.
      addDirs: [draft.folderOf(d.folderId), ...projectRepos(d.project)],
      // A card question must BLOCK the session until answered (SESSION_ENV). The Figma tokens
      // and the project's secrets go to this process's environment, and only there.
      env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(d.project) },
      mask: secretMask(d.project),
    }
  }

  /** Launch Jarvis in a terminal. */
  const launchJarvis = (
    key: string,
    d: JarvisLaunch & { cols?: number; rows?: number; onData: (text: string) => void; onExit: (code: number) => void },
  ): void => {
    const s = jarvisSpec(d)
    terminal.open(
      key,
      {
        cwd: s.cwd,
        command: 'claude',
        args: [
          // The id is imposed, not guessed: it opens `claude --resume` and names the transcript on disk.
          ...(s.resuming ? ['--resume', s.session] : ['--session-id', s.session]),
          // The role goes through the system prompt: it takes effect without showing as a message.
          '--append-system-prompt', s.role,
          '--allowedTools', s.tools.join(','),
          ...s.addDirs.flatMap((x) => ['--add-dir', x]),
          '--settings', s.settingsPath,
          '--model', s.model,
          ...(s.effort ? ['--effort', s.effort] : []),
          '--mcp-config', s.mcpConfigPath,
          '--strict-mcp-config',
          '--setting-sources', 'project',
          ...(s.plugin ? ['--plugin-dir', s.plugin] : []),
          '--agents', JSON.stringify(s.agents),
          '--dangerously-skip-permissions',
          /* The first message as an argument, LAST: `--allowedTools` is variadic and would
             swallow an argument after it. Claude Code receives it before drawing anything. */
          ...(d.prompt ? [draft.openingMessage(d.folderId, d.prompt)] : []),
        ],
        cols: d.cols ?? 120,
        rows: d.rows ?? 32,
        env: s.env,
        mask: s.mask,
      },
      d.onData,
      d.onExit,
    )
  }

  /**
   * Launch Jarvis in the chat (main/chat.ts): the same session, its messages streamed to the
   * screen. Its first message, if any, goes at once.
   */
  const chatJarvis = (key: string, d: JarvisLaunch & { onExit: () => void }): void => {
    chat.open(key, jarvisSpec(d), (r) => toAllWindows('chat:record', key, r), d.onExit)
    if (d.prompt) chat.send(key, d.prompt)
  }

  /** Whether a ticket's project has its foundation (`.jarvis/`), read in its worktree first. */
  const hasFoundationOf = (id: string): boolean => {
    const t = localTicket(id)
    return foundationOf(t?.worktree || t?.project || '').foundation !== null
  }

  const sessionProfileOf = (
    id: string,
    phase: SessionPhase,
    d: { type: TicketType },
  ): {
    role: string
    kickoff: string | null
    canWrite: boolean
    plugins: string[]
    tools: string
    model?: string
  } => {
    const plugin = pluginDir()
    if (phase === TICKET) {
      // The ticket session is Jarvis (launchJarvis): only its first message is decided here, the
      // one that opened it (start, resume, AI demo).
      const kickoff = stepExtras.get(termKey(id, TICKET)) ?? null
      stepExtras.delete(termKey(id, TICKET))
      return { role: '', kickoff, canWrite: true, plugins: [], tools: JARVIS_TOOLS }
    }
    return {
      role: cleanupRole(localTicket(id)?.type ?? d.type, hasFoundationOf(id)),
      kickoff: CLEANUP_KICKOFF,
      canWrite: false,
      plugins: plugin ? [plugin] : [],
      tools: 'Read,Grep,Glob,Write,Edit,Agent,Skill,AskUserQuestion',
    }
  }

  /**
   * The cleanups to close on their own once finished: those opened on a ticket
   * that was still raw. A cleanup reopened by hand on a ticket already ready
   * isn't in here — it was reopened to be read.
   */
  const closeWhenReady = new Set<string>()

  /** What the ticket session is told first when it's born, set by whoever opens it (start, AI demo, test result). */
  const stepExtras = new Map<string, string>()

  /**
   * Open a session. Named rather than anonymous because the atelier also calls
   * it itself: a new ticket's cleanup starts without anyone clicking, and the
   * ticket session starts from the button that launches it.
   */
  const openTerminal = async (
      send: Sender,
      key: string,
      d: {
        cwd: string
        slug: string
        type: TicketType
        cols: number
        rows: number
        session?: string
        /** the request typed by the human, sent as is at startup */
        request?: string
        /** a FRESH session, even if one of this kind already exists (a ticket session lost before its first word) */
        fresh?: boolean
      },
    ): Promise<{ session: string; kickoff: string; worktree: string; branch: string }> => {
      // The key carries the session; the ticket and the session derive from it,
      // and one never opens the other's terminal.
      const id = termTicket(key)
      const phase = termPhase(key)

      // A free terminal: the machine's shell, in the ticket's folder. No Claude
      // session — so no role, no database row, nothing to resume. It's a
      // terminal, not an agent.
      if (isShell(key)) {
        const cwd = localTicket(id)?.worktree || d.cwd
        terminal.open(
          key,
          {
            cwd,
            command: process.env['SHELL'] || '/bin/zsh',
            args: ['-l'],
            cols: d.cols,
            rows: d.rows,
          },
          (text) => send('term:onData', key, text),
          (code) => send('term:onExit', key, code),
        )
        return { session: '', kickoff: '', worktree: '', branch: '' }
      }

      // The role goes through the system prompt: it takes effect without showing
      // as a message. Checked interactively, the flag isn't limited to --print.
      const profile = sessionProfileOf(id, phase, d)
      const map = subProjectsRole(scopesOf(localTicket(id)?.project ?? ''))
      // Its designs: Framelink for their accounts, and which server reads which file.
      const figma = figmaForSession(projectDesigns(localTicket(id)?.project ?? '', localTicket(id)?.figma ?? ''))
      const role = [profile.role, map, figma.note].filter(Boolean).join('\n\n')

      // THIS session, and no other. No fallback on the ticket's `session`
      // column: it holds the LAST session, so resuming it would continue the
      // cleanup instead of the ticket session — with its original role, since a
      // recorded role doesn't change.
      // Already running: we don't respawn, and above all we don't retype the
      // kickoff. `terminal.open` kills the existing process before creating
      // another — reopening meant cutting off a working session.
      if (sessions.alive().includes(key)) {
        const existing = sessionFor(id, phase)
        const t = localTicket(id)
        return {
          session: existing?.id ?? '',
          kickoff: '',
          worktree: t?.worktree ?? '',
          branch: t?.branch ?? '',
        }
      }

      // THE WORKTREE IS BORN for the ticket session, not for the cleanup: making a
      // copy of the repo when the ticket is created made every quickly jotted
      // idea pay for a folder it would never open.
      // A worktree prepared ahead may still be installing: ensureWorktree waits for it.
      if (phase !== CLEANUP) await ensureWorktree(id)

      const own = d.fresh ? null : sessionFor(id, phase)
      const known = own?.id ?? null
      const session = known ?? randomUUID()

      // A RESUMED session restarts in the folder where it was recorded: Claude
      // stores them per working directory, and the cleanup starts before the
      // worktree exists. Resuming it elsewhere wouldn't find it. A fresh
      // session takes the worktree if it's there.
      const ticketCwd = own?.cwd || localTicket(id)?.worktree || d.cwd

      setTicketSession(id, session)
      openSession(session, id, phase, ticketCwd)
      if (phase === CLEANUP && localTicket(id)?.phase === 'raw') closeWhenReady.add(key)

      // Electron restarts, the pty dies with it — but the Claude session is on
      // disk. If its transcript exists, we RESUME it instead of opening a second
      // one beside it. The system prompt isn't replayed
      // (`systemPrompt.snapshot`), which suits us: it's the same role, recorded
      // at first launch.
      const resuming = known !== null && transcript.transcriptExists(known)

      // A fresh session opens with its kickoff ALREADY WRITTEN in the prompt.
      // It doesn't start on its own: you submit it, edit it, or type something
      // else. On resume, nothing: it already had its own.
      // A fresh session gets its kickoff; a RESUMED session that was waiting
      // for an answer gets what it needs to pick up the thread. Both are placed
      // in the prompt, not sent.
      // A request saved "for later" goes with the first session, and only that
      // one: takeRequest consumes it.
      const pendingRequest = resuming ? '' : takeRequest(id)
      const kickoff = resuming
        ? draft.takeResumeNote(id, session)
        : profile.kickoff

      // What it's told at startup: its kickoff, the pending request, or both.
      // One without the other gave either an agent receiving raw text without
      // knowing what to do with it, or a kickoff about nothing.
      // Joined to the person's request, the kickoff loses Jarvis's mark: the message carries their words.
      const initialPrompt =
        pendingRequest && kickoff ? `${unmarked(kickoff)}\n\n${pendingRequest}` : pendingRequest || kickoff || ''

      // What happens when it stops — killed, finished, or ctrl-C'd in the terminal.
      const onExit = (code: number): void => {
        draft.clearSecretsFile(id)
        // The session stopped — killed, finished, or ctrl-C'd in the
        // terminal. The database must know: a row left open on a dead process
        // suggests work in progress, and that's what made it look like the
        // atelier saw nothing.
        closeSession(session)
        // The activity marker and pending questions would outlive a session
        // killed mid-work. A question whose agent died is waiting for no one.
        draft.clearBusy(id, session)
        draft.clearAsks(id, session)
        send('term:onExit', key, code)
      }
      const onData = (text: string): void => send('term:onData', key, text)

      // The ticket session is Jarvis like any other (main/jarvis.ts): only its folder, its
      // ticket and its first message are its own.
      if (phase === TICKET) {
        const t = localTicket(id)
        const launch = {
          job: { kind: 'ticket' as const, number: t?.number ?? null },
          folderId: id,
          cwd: ticketCwd,
          project: t?.project ?? '',
          projectName: declaredProjects().find((x) => x.path === t?.project)?.name ?? '',
          session,
          resuming,
          prompt: initialPrompt,
          figmaLink: t?.figma ?? '',
        }
        // In the chat, unless the person moved it to the terminal.
        if (inTerminal.has(key)) launchJarvis(key, { ...launch, cols: d.cols, rows: d.rows, onData, onExit })
        else chatJarvis(key, { ...launch, onExit: () => onExit(0) })
      } else {
        // The cleanup: a few seconds of formatting, before the worktree exists. It reads the
        // request and writes the ticket through the atelier, and doesn't touch the repo.
        terminal.open(
          key,
          {
            cwd: ticketCwd,
            command: 'claude',
            args: [
              ...(resuming ? ['--resume', session] : ['--session-id', session]),
              '--append-system-prompt', role,
              // No Bash: the shell is the only tool that bypasses the write deny rule.
              '--allowedTools', profile.tools,
              '--add-dir', draft.folderOf(id),
              '--settings', draft.settingsFile(id, false),
              '--mcp-config',
              draft.mcpConfig(id, ticketCwd, { phase, session, server: mcpServerPath(), dbPath: process.env['ATELIER_BASE'] ?? '' }, figma.servers),
              '--strict-mcp-config',
              '--setting-sources', 'project',
              ...profile.plugins.flatMap((p) => ['--plugin-dir', p]),
              '--dangerously-skip-permissions',
              // Last: `--allowedTools` is variadic.
              ...(initialPrompt ? [draft.openingMessage(id, initialPrompt)] : []),
            ],
            cols: d.cols,
            rows: d.rows,
            env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(localTicket(id)?.project ?? '') },
            mask: secretMask(localTicket(id)?.project ?? ''),
          },
          onData,
          onExit,
        )
      }
      // The kickoff used to be handed back to the SCREEN, which typed it once
      // its terminal was attached. Written here, it went out before the TUI had
      // finished negotiating with the terminal — and landed under the input box
      // instead of in it. The screen knows when it's ready, and uses the same
      // channel as keystrokes.
      // Nothing left to type: the kickoff went with the command. We return an
      // empty string so the screen writes nothing over it — and the worktree,
      // which may have just been born here.
      const ticketAfter = localTicket(id)
      return {
        session,
        kickoff: '',
        worktree: ticketAfter?.worktree ?? '',
        branch: ticketAfter?.branch ?? '',
      }
  }
  ipcMain.handle('term:open', (e, key: string, d) => {
    // A release is never started from a terminal: "Mettre en prod" starts it.
    // The screen only reattaches to it.
    const releaseId = releaseIdFromKey(key)
    if (releaseId !== null) {
      const l = releases.release(releaseId)
      return { session: l?.session ?? '', kickoff: '', worktree: l?.worktree ?? '', branch: '' }
    }
    // Nor a discussion: its button starts it. The screen only reattaches.
    if (isProjectSessionKey(key)) return { session: projectSessions.get(key) ?? '', kickoff: '', worktree: '', branch: '' }
    return openTerminal(toScreen(e), key, d)
  })

  // Reattach to a session that kept going without a screen.
  ipcMain.handle('term:attach', (e, id: string) =>
    terminal.attach(
      id,
      (text) => e.sender.send('term:onData', id, text),
      (code) => e.sender.send('term:onExit', id, code),
    ),
  )
  ipcMain.handle('term:detach', (_e, id: string) => terminal.detach(id))
  ipcMain.handle('term:alive', () => sessions.alive())
  /**
   * Each terminal's real state: is its process alive, and is the SESSION it
   * shows answering right now?
   *
   * "Working" comes from Claude Code's hooks, not the terminal stream: the
   * stream also moves when you type, and when the TUI redraws. The marker is
   * set by `UserPromptSubmit` and removed by `Stop`.
   */
  ipcMain.handle('term:states', () => {
    const aliveKeys = new Set(sessions.alive())
    const busyByTicket = new Map<string, Set<string>>()
    return [...new Set([...aliveKeys, ...terminal.states().map((s) => s.id)])].map((key) => {
      const ticket = termTicket(key)
      if (!busyByTicket.has(ticket)) busyByTicket.set(ticket, busySessionsOf(ticket))
      const own = sessionFor(ticket, termPhase(key))
      return {
        id: key,
        alive: aliveKeys.has(key),
        busy: aliveKeys.has(key) && own !== null && busyByTicket.get(ticket)!.has(own.id),
      }
    })
  })

  ipcMain.on('term:write', (_e, id: string, text: string) => terminal.write(id, text))
  ipcMain.on('term:resize', (_e, id: string, c: number, l: number) =>
    terminal.resize(id, c, l),
  )
  ipcMain.handle('term:close', (_e, key: string) => {
    endSession(key)
  })
  // The tickets with a session waiting for an answer. A question blocks an
  // agent: it must be visible from anywhere, not only when its ticket's screen
  // is open.
  ipcMain.handle('tickets:waiting', () =>
    localTickets()
      .filter((t) => pendingAsksOf(t.id).length > 0)
      .map((t) => t.id),
  )

  /**
   * Close a finished cleanup on its own.
   *
   * It calls phase_done, then finishes its turn. We wait for its `Stop` hook to
   * remove the "busy" marker before closing it: cutting a session mid-turn is
   * what left its marker behind. Done here and not in the screen, because a
   * new ticket gets cleaned up with its screen closed.
   */
  setInterval(() => {
    const aliveKeys = new Set(sessions.alive())
    for (const key of closeWhenReady) {
      if (!aliveKeys.has(key)) {
        closeWhenReady.delete(key)
        continue
      }
      const id = termTicket(key)
      if ((localTicket(id)?.phase ?? 'raw') === 'raw') continue
      // Cleaned up: its worktree is prepared NOW, in the background, so « Démarrer » finds it
      // ready instead of a minute of git fetch and npm ci. After the cleanup, not before: the
      // branch takes the real title.
      if (!preparedAhead.has(id)) {
        preparedAhead.add(id)
        void ensureWorktree(id)
      }
      const s = sessionFor(id, CLEANUP)
      if (s && busySessionsOf(id).has(s.id)) continue
      closeWhenReady.delete(key)
      endSession(key)
    }
  }, 1500)

  /**
   * Start a ticket's cleanup WITHOUT A SCREEN.
   *
   * Usually the mounted terminal opens the session. But the cleanup doesn't
   * show its terminal: you watch the ticket fill up, not the console. Without
   * a screen, nobody opened the session.
   *
   * We don't block while waiting: the creation dialog closes right away, and
   * the ticket cleans itself up before the user's eyes.
   */
  ipcMain.handle('cleanup:start', async (e, id: string) => {
    const t = localTicket(id)
    if (!t) return
    await openTerminal(toScreen(e), termKey(id, CLEANUP), {
      cwd: t.worktree || t.project,
      slug: t.slug,
      type: t.type,
      // A reasonable starting size: the screen will correct it if it attaches.
      cols: 120,
      rows: 32,
    })
  })

  /**
   * Launch a ticket: its jarvis:ticket session (decision 023) starts, or resumes, and the
   * skill says where it is.
   */
  ipcMain.handle('ticket:start', async (_e, id: string) => {
    if (!localTicket(id)) return { ok: false, reason: tr('main.ticketNotFound') }
    return startSkillTicket(id)
  })

  // ── A project's own sessions: the discussion, the setup, the factory ────

  /** A live project session's Claude session, by terminal key. */
  const projectSessions = new Map<string, string>()

  /**
   * Open a project's discussion or setup, or hand back the one already
   * running. The discussion works in the project folder with full rights, and creates tickets when told; the
   * setup writes the foundation with you, in its own worktree on `jarvis/setup`.
   */
  /** A setup asked as a revision: the foundation exists, the AI rereads each piece against today's code. */
  const revisions = new Set<string>()

  const startProjectSession = async (
    project: string,
    kind: ProjectSessionKind,
    revision = false,
    /** the discussion's message, from the chat: its first words, or the next ones */
    message = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => {
    if (revision) revisions.add(project)
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    const key = PROJECT_SESSION_KEY(kind, p.slug)
    if (sessions.alive().includes(key)) {
      if (message.trim()) sessions.send(key, message)
      return { ok: true, reason: '', key }
    }
    // A second call while the first is still preparing (the screen mounts twice
    // in development) waits for it instead of creating the worktree again.
    const pending = startingSessions.get(key)
    if (pending) return pending
    const start = openProjectSession(p, project, kind, key, message)
    startingSessions.set(key, start)
    return start.finally(() => startingSessions.delete(key))
  }

  const startingSessions = new Map<string, Promise<{ ok: boolean; reason: string; key: string }>>()

  const openProjectSession = async (
    p: { slug: string; name: string },
    project: string,
    kind: ProjectSessionKind,
    key: string,
    message = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => {
    const folderId = PROJECT_SESSION_FOLDER_ID(kind, p.slug)
    draft.create(folderId)
    let cwd = project
    try {
      if (kind === 'setup') {
        cwd = join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup')
        await repo.setupWorktree(project, cwd, SETUP_BRANCH)
        clearProjectSketch(project)
      }
      // A project just added was never opened in Claude Code: without this it
      // would stop on "do you trust this folder?", out of sight of the chat.
      trustFolder(cwd)
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e), key: '' }
    }
    // A discussion is a conversation that outlives Jarvis: it resumes where it
    // was until « Nouvelle discussion ». The setup starts fresh each time, and so
    // does the factory's site manager: a fresh context for each wake is its design.
    const saved = kind === 'discussion' ? savedConversation(folderId) : ''
    const resuming = saved !== '' && transcript.transcriptExists(saved)
    const session = resuming ? saved : randomUUID()
    projectSessions.set(key, session)
    if (kind === 'discussion') {
      writeFileSync(conversationFile(folderId), session)
      // A resumed one may predate the history: recorded too (once).
      recordDiscussion(session, project)
    }
    // Each of the site manager's sessions counts in what the factory cost.
    if (kind === 'factory') recordFactorySession(session, project)
    const kickoff =
      kind === 'setup' && revisions.delete(project)
        ? revisionKickoff(foundationOf(project).foundation?.version ?? 1, FOUNDATION_VERSION)
        : message.trim() || jarvisKickoff({ kind }, p.name)
    const ended = (): void => {
      // A terminal ends after a short while: by then another session may hold the key.
      if (projectSessions.get(key) === session) projectSessions.delete(key)
      draft.clearAsks(folderId, session)
      draft.clearSecretsFile(folderId)
    }
    const launch = { job: { kind }, folderId, cwd, project, projectName: p.name, session, resuming, prompt: kickoff }
    try {
      // A project's sessions are chats, unless the person moved one to the terminal.
      if (!inTerminal.has(key)) chatJarvis(key, { ...launch, onExit: ended })
      else
        launchJarvis(key, {
          ...launch,
          onData: (text) => toAllWindows('term:onData', key, text),
          onExit: (code) => {
            ended()
            toAllWindows('term:onExit', key, code)
          },
        })
      return { ok: true, reason: '', key }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e), key: '' }
    }
  }

  ipcMain.handle('projectSession:start', (_e, project: string, kind: ProjectSessionKind, revision = false, message = '') =>
    startProjectSession(project, kind, revision, message),
  )

  /** « Nouvelle discussion »: the running one stops, the next message starts a fresh one. */
  ipcMain.handle('discussion:new', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    sessions.close(PROJECT_SESSION_KEY('discussion', p.slug))
    rmSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), { force: true })
  })

  /**
   * The discussions' history, every project: each conversation, its title
   * (Claude Code's own, or the first words), when it last moved, and what it
   * does right now — works, or asks you something. One that nobody spoke in is
   * left out.
   */
  /** What a project's discussion does right now: only its open one can work, or wait on a question it left. */
  const discussionState = (slug: string, session: string, live = new Set(sessions.alive())): DiscussionState => {
    const key = PROJECT_SESSION_KEY('discussion', slug)
    if (!live.has(key) || projectSessions.get(key) !== session) return ''
    if (pendingAsksOf(PROJECT_SESSION_FOLDER_ID('discussion', slug)).length > 0) return 'asks'
    return chat.isOpen(key) && chat.isBusy(key) ? 'working' : ''
  }
  /** A project's missions for its grid, each with what its brain does right now. */
  ipcMain.handle('mission:list', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return []
    digestDiscussion(project)
    const live = new Set(sessions.alive())
    for (const m of missionsOf(project)) closeOrphans(m, live)
    return missionsOf(project).map((m) => ({ ...m, tickets: ticketsOfMission(m.id), runs: runsOfMission(m.id), state: discussionState(p.slug, m.session, live) }))
  })
  ipcMain.handle('discussion:list', () => {
    const live = new Set(sessions.alive())
    const out: { session: string; project: string; title: string; updated_at: string; state: DiscussionState }[] = []
    for (const r of discussionsAll()) {
      const p = declaredProjects().find((x) => x.path === r.project)
      if (!p) continue
      // A mission is in its grid, not here: one place each.
      if (missionOfSession(r.session)) continue
      const path = transcript.transcriptPath(r.session)
      if (!path) continue
      let title = ''
      let updated = r.created_at
      try {
        title = discussionTitle(readFileSync(path, 'utf8').split('\n'))
        updated = statSync(path).mtime.toISOString()
      } catch {
        /* being written: next read */
      }
      if (!title) continue
      // Only the project's open discussion can be at work: its session alive, a turn under way or a subagent in
      // the background; a question it left waits on you.
      const state = discussionState(p.slug, r.session, live)
      out.push({ session: r.session, project: r.project, title, updated_at: updated, state })
    }
    return out.sort((x, y) => y.updated_at.localeCompare(x.updated_at))
  })

  /**
   * Delete a discussion: it leaves Jarvis's history, and stops if it is the one running. Its
   * transcript stays in Claude Code's own folder: Jarvis only forgets it.
   */
  ipcMain.handle('discussion:delete', (_e, project: string, session: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (p) {
      const key = PROJECT_SESSION_KEY('discussion', p.slug)
      if (projectSessions.get(key) === session) {
        sessions.close(key)
        rmSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), { force: true })
      }
    }
    forgetDiscussion(session)
  })

  /** Open a past discussion: the project's running one stops, this one resumes in its terminal. */
  ipcMain.handle('discussion:open', async (_e, project: string, session: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    const key = PROJECT_SESSION_KEY('discussion', p.slug)
    if (projectSessions.get(key) === session && sessions.alive().includes(key)) return { ok: true, reason: '', key }
    sessions.close(key)
    writeFileSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), session)
    return startProjectSession(project, 'discussion')
  })
  /** One piece of a project's foundation, as text, for its tab: from the repo, or the setup's branch. */
  ipcMain.handle('foundation:file', (_e, project: string, file: string) => {
    if (!/^(\.jarvis\/[a-z-]+\.(md|yaml)|AGENTS\.md)$/.test(file)) return null
    const f = join(docsDirOf(project), file)
    return existsSync(f) ? readFileSync(f, 'utf8') : null
  })

  /** What the setup changed, to apply from its screen: a preview, then the person's click (main/repo.ts). */
  const setupDirOf = (project: string): string => {
    const p = declaredProjects().find((x) => x.path === project)
    return p ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : ''
  }
  ipcMain.handle('setup:applyPreview', (_e, project: string) =>
    existsSync(setupDirOf(project))
      ? repo.applyPreview(setupDirOf(project), sketchOf(projectSketch(project)).apply.base)
      : { commits: 0, folders: [], dirty: false, base: '', remote: false },
  )
  ipcMain.handle('setup:apply', (_e, project: string) =>
    existsSync(setupDirOf(project))
      ? repo.applyBranch(setupDirOf(project), project, SETUP_BRANCH, tr('main.setupPrTitle'), sketchOf(projectSketch(project)).apply.base)
      : { ok: false, reason: tr('main.unknownProject'), url: '' },
  )

  /** A project session: its key, its folder, and whether it runs. */
  ipcMain.handle('projectSession:read', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return null
    const key = PROJECT_SESSION_KEY(kind, p.slug)
    return {
      key,
      folder: PROJECT_SESSION_FOLDER_ID(kind, p.slug),
      session: projectSessions.get(key) ?? '',
      alive: sessions.alive().includes(key),
      cwd: kind === 'setup' ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : project,
      /** where it runs: the chat, or the terminal */
      mode: chat.isOpen(key) ? ('chat' as const) : ('terminal' as const),
    }
  })

  // ── The chat (main/chat.ts) ──────────────────────────────────────────────

  /** A chat's conversation so far, from its transcript, and whether a turn runs. */
  ipcMain.handle('chat:read', (_e, key: string, project: string, closed = '') => {
    // A closed session (a finished release) is still read: its conversation stays on disk.
    const session = chat.sessionOf(key) || String(closed)
    return { records: session ? chat.history(session, secretMask(project)) : [], busy: chat.isBusy(key) }
  })
  ipcMain.handle('chat:send', (_e, key: string, text: string, images: { mediaType: string; data: string }[] = []) =>
    chat.send(key, String(text ?? ''), images),
  )
  ipcMain.handle('chat:stop', (_e, key: string) => chat.interrupt(key))
  ipcMain.handle('chat:stopTask', (_e, key: string, taskId: string) => chat.stopTask(key, taskId))
  /** The Claude session behind a chat, for what it consumed (empty before its first message). */
  ipcMain.handle('chat:session', (_e, key: string, closed = '') => chat.sessionOf(key) || String(closed))
  /** What a subagent of this chat did, from its own transcript: shown in its card as it goes. */
  ipcMain.handle('chat:agent', (_e, key: string, callId: string, project: string) => {
    const session = chat.sessionOf(key)
    return session ? chat.agentHistory(session, callId, secretMask(project)) : []
  })
  /**
   * Where a session runs, or will: the chat for a ticket's session and a discussion, unless the
   * person moved it to the terminal; the terminal for the others.
   */
  ipcMain.handle('session:mode', (_e, key: string): 'chat' | 'terminal' => {
    if (chat.isOpen(key)) return 'chat'
    if (terminal.alive().includes(key) || inTerminal.has(key)) return 'terminal'
    return termPhase(key) === TICKET || isProjectSessionKey(key) ? 'chat' : 'terminal'
  })
  /** Move a ticket's session between the chat and the terminal: it stops; the screen reopens it there. */
  ipcMain.handle('session:setMode', (_e, key: string, mode: 'chat' | 'terminal') => {
    if (mode === 'terminal') inTerminal.add(key)
    else inTerminal.delete(key)
    endSession(key)
  })
  /** Move a discussion between the chat and the terminal: the same conversation goes on. */
  ipcMain.handle('discussion:mode', (_e, project: string, mode: 'chat' | 'terminal') => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    const key = PROJECT_SESSION_KEY('discussion', p.slug)
    if (mode === 'terminal') inTerminal.add(key)
    else inTerminal.delete(key)
    sessions.close(key)
    return startProjectSession(project, 'discussion')
  })

  /**
   * The setup screen (« Mise en place, pièce par pièce »): what it shows, read
   * from the setup's worktree, its transcript and Jarvis's proof of the commands.
   */
  const setupSessionOf = (project: string): { key: string; folder: string; session: string; alive: boolean; cwd: string } | null => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return null
    const key = PROJECT_SESSION_KEY('setup', p.slug)
    return {
      key,
      folder: draft.folderOf(PROJECT_SESSION_FOLDER_ID('setup', p.slug)),
      session: projectSessions.get(key) ?? '',
      alive: sessions.alive().includes(key),
      cwd: join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup'),
    }
  }
  /**
   * The setup's sketch, as its session declared it, with the proof of each chapter it says is done:
   * its piece committed in the setup's folder (shared/setupChapters.ts).
   */
  /** The mission a discussion's session carries, as its brain declared it (mission_write); null for a plain discussion. */
  /** A mission whose brain no longer runs: its agents still marked running stopped with it — their end will never come. */
  const closeOrphans = (m: { project: string; session: string }, live = new Set(sessions.alive())): void => {
    const p = declaredProjects().find((x) => x.path === m.project)
    if (!p) return
    const key = PROJECT_SESSION_KEY('discussion', p.slug)
    if (!(live.has(key) && projectSessions.get(key) === m.session)) stopOrphanRuns(m.session, new Date().toISOString())
  }
  /** What the discussion's hooks dropped (an agent started or ended): digested before a mission is read. */
  const digestDiscussion = (project: string): void => {
    const p = declaredProjects().find((x) => x.path === project)
    if (p) trailOf(draft.folderOf(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)))
  }
  /** Where a mission works, for its header: the folder's branch and how many files wait uncommitted. */
  /** A ticket's own file in the mission's folder (its plan, its test scenario), written by its step's agent (skills/step). */
  // A file of the mission's folder as it is now, for its live view: nothing outside that folder, nothing too big to show.
  ipcMain.handle('mission:read', (_e, cwd: string, file: string) => {
    if (!cwd || !file) return null
    const root = resolvePath(cwd)
    const full = resolvePath(root, file)
    if (!full.startsWith(`${root}/`)) return { text: '', outside: true }
    try {
      if (statSync(full).size > 512 * 1024) return { text: '', big: true }
      return { text: readFileSync(full, 'utf8') }
    } catch {
      return { text: '', gone: true }
    }
  })
  ipcMain.handle('mission:where', async (_e, cwd: string) => {
    const s = cwd ? await repo.state(cwd) : null
    return s ? { branch: s.branch, uncommitted: s.changes.length, ahead: s.ahead } : null
  })
  ipcMain.handle('mission:ofSession', (_e, session: string) => {
    const m = session ? missionOfSession(session) : null
    if (m) {
      digestDiscussion(m.project)
      closeOrphans(m)
    }
    return m ? { ...m, tickets: ticketsOfMission(m.id), runs: runsOfMission(m.id) } : null
  })
  ipcMain.handle('setupView:sketch', async (_e, project: string) => {
    const s = sketchOf(projectSketch(project))
    const dir = setupDirOf(project)
    const done = s.chapters.filter((c) => c.state === 'done' && proofOf(c.name))
    if (!dir || !existsSync(dir) || done.length === 0) return s
    const found = await repo.committed(dir, done.map((c) => proofOf(c.name)!))
    return { ...s, proven: Object.fromEntries(done.map((c) => [c.name, found[proofOf(c.name)!] === true])) }
  })
  /** The setup's folder as an IDE shows it, from the disk: every file, its git mark, its time. */
  ipcMain.handle('setupView:files', async (_e, project: string) => {
    const dir = setupDirOf(project)
    return dir && existsSync(dir) ? repo.folderFiles(dir) : []
  })
  /** Any folder of a project as an IDE shows it (the Fichiers tool): every file, its git mark, its time. */
  ipcMain.handle('repo:files', async (_e, cwd: string) => (cwd && existsSync(cwd) ? repo.folderFiles(cwd, 20000) : []))
  ipcMain.handle('setupView:say', (_e, project: string, text: string) => {
    const s = setupSessionOf(project)
    if (s?.alive && text.trim()) sessions.send(s.key, text.trim())
  })
  ipcMain.handle('projectSession:stop', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (p) sessions.close(PROJECT_SESSION_KEY(kind, p.slug))
  })

  /**
   * A project's decisions (ADRs, `docs/adr/`) and its glossary, for its page:
   * from the repo, or from the setup's worktree before its PR is merged.
   */
  const docsDirOf = (project: string): string => {
    const p = declaredProjects().find((x) => x.path === project)
    const setupDir = p ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : ''
    return !existsSync(join(project, '.jarvis')) && setupDir && existsSync(join(setupDir, '.jarvis')) ? setupDir : project
  }
  /**
   * A project's memory (main/memory.ts): what its sessions learnt, to read, correct, remove — as in
   * the person's folder, or the setup's worktree before its PR is merged. A correction is committed
   * alone, there: the memory is shared through git.
   */
  const memoryHome = (project: string): string => memory.memoryDirOf(docsDirOf(project))
  const commitMemory = (project: string, file: string, message: string): Promise<boolean> =>
    repo.commitOnly(docsDirOf(project), [`.jarvis/memory/${file}`, '.jarvis/memory/MEMORY.md'], message)
  ipcMain.handle('memory:list', (_e, project: string) => memory.readMemories(memoryHome(project)))
  ipcMain.handle('memory:write', async (_e, project: string, file: string, text: string) => {
    const ok = memory.writeMemory(memoryHome(project), file, text)
    // The person's own correction: not news to tell them.
    memorySeen.set(memoryHome(project), memory.memoryStamps(memoryHome(project)))
    if (ok) await commitMemory(project, file, `docs(jarvis): mémoire corrigée — ${file.replace(/\.md$/, '')}`)
    return ok
  })

  /**
   * A remark a session keeps, told wherever the person is (Theo, 2026-10-14): every few seconds,
   * the memory of each folder a project's sessions work in (the person's, each worktree) is
   * compared with what was seen; a new or changed remark shows as a notification in Jarvis. The
   * first look only records: what was there before isn't news.
   */
  const memorySeen = new Map<string, Map<string, number>>()
  const foldersOf = (p: { path: string; slug: string }): string[] => {
    const root = join(worktreesRoot(), folderSlug(p.slug))
    const worktrees = existsSync(root) ? readdirSync(root).map((x) => join(root, x)) : []
    return [p.path, ...worktrees]
  }
  setInterval(() => {
    for (const p of declaredProjects()) {
      for (const folder of foldersOf(p)) {
        const dir = memory.memoryDirOf(folder)
        const now = memory.memoryStamps(dir)
        const before = memorySeen.get(dir)
        memorySeen.set(dir, now)
        if (!before) continue
        for (const file of memory.changedSince(before, now)) {
          const m = memory.readMemories(dir).find((x) => x.file === file)
          if (m) toAllWindows('memory:written', { project: p.path, projectName: p.name, file, text: m.description || m.name })
        }
      }
    }
  }, 4000)
  ipcMain.handle('memory:remove', async (_e, project: string, file: string) => {
    const ok = memory.removeMemory(memoryHome(project), file)
    memorySeen.set(memoryHome(project), memory.memoryStamps(memoryHome(project)))
    if (ok) await commitMemory(project, file, `docs(jarvis): mémoire retirée — ${file.replace(/\.md$/, '')}`)
    return ok
  })

  ipcMain.handle('decisions:list', (_e, project: string) => {
    const dir = docsDirOf(project)
    for (const sub of ['docs/adr', 'docs/decisions']) {
      const d = join(dir, sub)
      if (!existsSync(d)) continue
      return readdirSync(d)
        .filter((f) => /^\d+.*\.md$/.test(f))
        .sort()
        .map((file) => {
          const body = readFileSync(join(d, file), 'utf8')
          const title = /^#\s+(.+)$/m.exec(body)?.[1]?.replace(/^\d+\s*[·.:-]\s*/, '').trim() ?? file
          const status = /^(?:\*\*)?(?:status|statut)(?:\*\*)?\s*:\s*(.+)$/im.exec(body)?.[1]?.trim()
            ?? /^\*\*([^*]+)\.\*\*/m.exec(body)?.[1]?.trim() ?? ''
          return { file: `${sub}/${file}`, number: Number(/^(\d+)/.exec(file)?.[1] ?? 0), title, status, body }
        })
    }
    return []
  })
  ipcMain.handle('glossary:read', (_e, project: string) => {
    const dir = docsDirOf(project)
    for (const f of ['.jarvis/glossary.md', 'GLOSSARY.md', 'CONTEXT.md'])
      if (existsSync(join(dir, f))) return { file: f, text: readFileSync(join(dir, f), 'utf8') }
    return null
  })

  /**
   * A project's foundation, for its page: from the repo, or — before the
   * setup's PR is merged — from the setup's worktree.
   */
  ipcMain.handle('foundation:read', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    const setupDir = p ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : ''
    for (const [source, dir] of [['repo', project], ['setup', setupDir]] as const) {
      if (!dir || !existsSync(join(dir, '.jarvis'))) continue
      const { foundation, error } = foundationOf(dir)
      const texts = ['guardrails.md', 'product.md', 'glossary.md', 'architecture.md', 'sign-in.md', 'release.md'].filter((f) =>
        existsSync(join(dir, '.jarvis', f)),
      )
      return { source, foundation, error, texts, agents: existsSync(join(dir, 'AGENTS.md')) }
    }
    return { source: null, foundation: null, error: '', texts: [], agents: existsSync(join(project, 'AGENTS.md')) }
  })

  // ── The ticket session (decision 023) ───────────────────────────────────

  /**
   * A session folder's `secrets.env`: the ONE secret it just asked for, for a
   * command to source before the next session has it in its environment.
   * Outside the repo, owner only, unreadable by the session's Read tool, and
   * deleted when the session ends.
   */
  const writeSecretsFile = (folder: string, project: string, name: string): void => {
    try {
      const value = projectSecrets(project)[name]
      if (value === undefined) return
      const quote = (v: string): string => `'${v.replace(/'/g, `'\\''`)}'`
      const file = join(draft.folderOf(folder), 'secrets.env')
      writeFileSync(file, `${name}=${quote(value)}\n`, { mode: 0o600 })
    } catch (e) {
      console.log('[atelier] secrets.env :', e instanceof Error ? e.message : String(e))
    }
  }

  /**
   * Say something to a ticket's session (decision 021), from the main
   * process, screen open or not: typed into it if it's alive; otherwise it
   * resumes (`--resume`) with the message as its first word, or is born on it.
   */
  const tellTicketSession = async (id: string, message: string): Promise<void> => {
    const t = localTicket(id)
    if (!t) return
    const key = termKey(id, TICKET)
    if (sessions.alive().includes(key)) {
      sessions.send(key, message)
      return
    }
    const s = sessionFor(id, TICKET)
    if (s && transcript.transcriptExists(s.id)) draft.setResumeNote(id, s.id, message)
    else stepExtras.set(key, message)
    await openTerminal(toAllWindows, key, {
      cwd: t.worktree || t.project,
      slug: t.slug,
      type: t.type,
      cols: 120,
      rows: 32,
      // A ticket session without a transcript (born and lost before its first
      // word) starts over; one with a transcript resumes.
      fresh: !(s && transcript.transcriptExists(s.id)),
    })
  }

  /**
   * Start or resume a ticket the session carries with jarvis:ticket (decision 023): its worktree,
   * then one message; the skill does the rest. A live session is left alone.
   */
  const startSkillTicket = async (id: string): Promise<{ ok: boolean; reason: string }> => {
    const first = localTicket(id)?.driver !== 'skill'
    // Cut from a bigger task, it ships after others: not before their PR is merged.
    const t = localTicket(id)
    const blockers = t ? waitingOn(t, localTickets()) : []
    if (blockers.length) {
      const name = declaredProjects().find((p) => p.path === t?.project)?.name ?? ''
      return { ok: false, reason: tr('main.waitsOn', { tickets: blockers.map((b) => shortId(name, b.number)).join(', ') }) }
    }
    // The board and the header react at the click, even if the worktree takes a minute.
    const before = localTicket(id)
    const waits = preparing.has(id) || !before?.worktree
    if (first && waits) setLife(id, 'working', tr('main.skill.preparing'))
    startingTickets.add(id)
    try {
      const w = await ensureWorktree(id)
      if (!w.ok || !w.path) {
        if (first && waits) setLife(id, before?.life_state ?? '', before?.life_note ?? '')
        return { ok: false, reason: w.reason ?? tr('main.worktreeNotCreated') }
      }
      if (first) {
        setDriver(id, 'skill')
        setLife(id, 'working', tr('main.skill.started'))
      }
      if (!sessions.alive().includes(termKey(id, TICKET)))
        await tellTicketSession(id, first ? skillMessages.kickoff : skillMessages.resume)
      return { ok: true, reason: '' }
    } finally {
      startingTickets.delete(id)
    }
  }

  /**
   * « … et lance-le » from a discussion (`ticket_create start:true`): the ticket starts on its
   * own, carried by its session. The request is marked handled first: a later pass never starts
   * it twice. A ticket created by a discussion has no folder yet: its session needs one.
   */
  const startRequested = async (): Promise<void> => {
    for (const r of pendingScreenRequests('start')) {
      markVerdictHandled(r.id)
      if (!localTicket(r.ticket)) continue
      if (!existsSync(draft.folderOf(r.ticket))) draft.create(r.ticket)
      // Sent back by the factory's site manager (`ticket_start` with a message): its session hears why.
      let message = ''
      try {
        message = String(JSON.parse(r.note)?.message ?? '')
      } catch {
        /* a plain start */
      }
      if (message) {
        setLife(r.ticket, 'working', tr('main.skill.sentBack'))
        await tellTicketSession(r.ticket, fromJarvis(`The factory's site manager sends this ticket back: ${message}`))
        continue
      }
      await startSkillTicket(r.ticket)
    }
  }

  // A discussion asked to start a ticket, or to open its project's setup screen.
  setInterval(() => {
    startRequested().catch((e) => console.log('[atelier] démarrage demandé :', e instanceof Error ? e.message : String(e)))
    for (const r of pendingScreenRequests('open-setup')) {
      markVerdictHandled(r.id)
      toAllWindows('setup:open', r.note)
    }
    // A session asks for a device (its `device` tool): Jarvis starts it, as for the Simulateur button,
    // answers with its address, and — outside a ticket — shows it in the tool area of its screen.
    for (const r of pendingScreenRequests('device')) {
      markVerdictHandled(r.id)
      let q: { platform?: string; name?: string; project?: string; session?: string; ticket?: boolean } = {}
      try {
        q = JSON.parse(r.note)
      } catch {
        /* the defaults */
      }
      void startDevice(q.platform === 'android' ? 'android' : 'ios', q.name ?? '').then((d) => {
        answerRequest(r.id, JSON.stringify(d))
        if (d.ok && !q.ticket) toAllWindows('screen:open', { what: 'device', url: d.url, device: d.device, project: q.project, session: q.session })
      })
    }
    // A discussion puts tickets in production (release_start): as the board's « Mettre en prod ».
    for (const r of pendingScreenRequests('release-start')) {
      markVerdictHandled(r.id)
      let q: { project?: string; tickets?: string[] } = {}
      try {
        q = JSON.parse(r.note)
      } catch {
        /* refused below */
      }
      void startRelease(q.project ?? '', q.tickets ?? []).then((d) => answerRequest(r.id, JSON.stringify(d)))
    }
    // A session puts something in front of the person (screen_open, preview outside a ticket).
    for (const r of pendingScreenRequests('open-screen')) {
      markVerdictHandled(r.id)
      try {
        toAllWindows('screen:open', JSON.parse(r.note))
      } catch {
        /* a malformed request opens nothing */
      }
    }
    // A session tells the person, wherever they are (notify): a click brings Jarvis back on it.
    for (const r of pendingScreenRequests('notify')) {
      markVerdictHandled(r.id)
      try {
        const n = JSON.parse(r.note) as { title: string; body: string; ticket: string; project: string }
        if (!Notification.isSupported()) continue
        const note = new Notification({ title: n.title, body: n.body })
        note.on('click', () => {
          const w = BrowserWindow.getAllWindows()[0]
          if (w) {
            if (w.isMinimized()) w.restore()
            w.focus()
          }
          if (n.ticket) toAllWindows('screen:open', { what: 'ticket', ticket: n.ticket })
        })
        note.show()
      } catch {
        /* a malformed request tells nothing */
      }
    }
  }, 1000)

  // ── The factory (main/factory.ts) ────────────────────────────────────────

  /**
   * What a session cost, as the API would bill it, read again at most every 20 s: the wake loop and
   * the Usine page both add up every session of a factory, and a transcript can be long.
   */
  const costCache = new Map<string, { at: number; cost: number }>()
  const sessionCost = (session: string): number => {
    const c = costCache.get(session)
    if (c && Date.now() - c.at < 20_000) return c.cost
    const cost = transcript.contextUsage(session)?.cost ?? 0
    costCache.set(session, { at: Date.now(), cost })
    return cost
  }
  /** What a project's factory cost so far: its tickets' sessions and its site manager's. */
  const factoryCostOf = (project: string): number =>
    factoryCost(
      [...factoryTickets(project).flatMap((t) => [t.session, ...sessionsOf(t.id).map((x) => x.id)]), ...factorySessions(project)],
      sessionCost,
    )

  /** Wake the site manager with a message: into its turn if it works, else in a fresh session. */
  const wakeFactory = async (project: string, text: string): Promise<{ ok: boolean; reason: string; key: string }> => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    const key = PROJECT_SESSION_KEY('factory', p.slug)
    const alive = sessions.alive().includes(key)
    // In the terminal, a message joins whatever it does.
    if (wakeAction(alive, chat.isOpen(key) ? chat.isBusy(key) : alive) === 'restart') sessions.close(key)
    return startProjectSession(project, 'factory', false, text ? fromJarvis(text) : '')
  }

  const notifyPerson = (title: string, body: string): void => {
    if (!Notification.isSupported()) return
    const note = new Notification({ title, body })
    note.on('click', () => {
      const w = BrowserWindow.getAllWindows()[0]
      if (w) {
        if (w.isMinimized()) w.restore()
        w.focus()
      }
    })
    note.show()
  }

  /**
   * Every running factory: paused once it spent its budget; else its site manager is woken, in
   * one message, when its tickets moved or the person answered one of its kept questions
   * (main/factory.ts). Each move and each answer is told once.
   */
  const factoryTick = async (): Promise<void> => {
    const live = new Set(sessions.alive())
    for (const f of factoryProjects()) {
      if (f.factory !== 'on') continue
      if (overBudget(factoryCostOf(f.path), f.factory_budget)) {
        setFactory(f.path, 'paused', 'budget')
        notifyPerson(tr('factory.notifyBudgetTitle', { name: f.name }), tr('factory.notifyBudgetBody', { budget: f.factory_budget }))
        continue
      }
      const moves = movesOf(
        factoryTickets(f.path).map((t) => {
          // Mid-turn, not merely open: a chat whose turn ended on an error stays open, and idle.
          const alive = chat.isOpen(termKey(t.id, TICKET)) ? chat.isBusy(termKey(t.id, TICKET)) : live.has(termKey(t.id, TICKET))
          // Its files are read only for a ticket that might have gone silent.
          const session = t.life_state === 'working' && !alive ? sessionFor(t.id, TICKET)?.id : undefined
          return {
            id: t.id,
            number: t.number,
            title: t.title,
            life_state: t.life_state ?? '',
            life_note: t.life_note ?? '',
            life_at: t.life_at ?? null,
            origin_seen: t.origin_seen ?? '',
            alive,
            active_at: session ? transcript.lastActivity(session) : 0,
          }
        }),
        Date.now(),
      )
      const folder = PROJECT_SESSION_FOLDER_ID('factory', f.slug)
      const kept = draft.answeredKeptAsks(folder)
      if (moves.length > 0 || kept.length > 0) {
        for (const m of moves) markFactorySeen(m.id, m.at)
        for (const a of kept) draft.dropAsk(folder, a.qid)
        stalls.delete(f.path)
        lastWake.set(f.path, Date.now())
        await wakeFactory(f.path, wakeMessage(moves, kept.flatMap((a) => answersOf(a.questions, a.answer))))
        continue
      }
      // Nothing moved: no ticket works and the site manager sleeps. It is woken once or twice; then
      // the factory pauses, rather than wake it every quarter of an hour for nothing.
      const tickets = factoryTickets(f.path)
      const key = PROJECT_SESSION_KEY('factory', f.slug)
      const managerBusy = chat.isOpen(key) ? chat.isBusy(key) : live.has(key)
      const lastEvent = Math.max(lastWake.get(f.path) ?? 0, ...tickets.map((t) => Date.parse(t.life_at ?? '') || 0))
      if (!stalled(tickets.map((t) => t.life_state ?? ''), managerBusy, lastEvent, Date.now())) continue
      const n = (stalls.get(f.path) ?? 0) + 1
      if (n > STALL_WAKES) {
        stalls.delete(f.path)
        setFactory(f.path, 'paused', 'stalled')
        notifyPerson(tr('factory.notifyStalledTitle', { name: f.name }), tr('factory.notifyStalledBody'))
        continue
      }
      stalls.set(f.path, n)
      lastWake.set(f.path, Date.now())
      await wakeFactory(f.path, STALL_MESSAGE)
    }
  }
  /** Per project: when its site manager was last woken, and how many stall wakes in a row. */
  const lastWake = new Map<string, number>()
  const stalls = new Map<string, number>()
  // Apart from the screen's loop, slower, and never twice at once: a wake can take a while.
  let ticking = false
  setInterval(() => {
    if (ticking) return
    ticking = true
    factoryTick()
      .catch((e) => console.log('[atelier] usine :', e instanceof Error ? e.message : String(e)))
      .finally(() => {
        ticking = false
      })
  }, 5000)

  /**
   * The Usine page: every project, whether it can enter the factory (its foundation), and for one
   * in it, its state, what it cost against its budget, the site manager's map (`.jarvis/factory.md`,
   * written by the skill) and the tickets it wrote.
   */
  ipcMain.handle('factory:list', () => {
    const live = new Set(sessions.alive())
    return factoryProjects().map((f) => {
      const map = join(f.path, '.jarvis', 'factory.md')
      const key = PROJECT_SESSION_KEY('factory', f.slug)
      return {
        path: f.path,
        name: f.name,
        state: f.factory,
        reason: f.factory_reason,
        budget: f.factory_budget,
        cost: factoryCostOf(f.path),
        canStart: foundationOf(f.path).foundation !== null,
        map: existsSync(map) ? readFileSync(map, 'utf8') : '',
        key,
        folder: PROJECT_SESSION_FOLDER_ID('factory', f.slug),
        // The running one, else the last: its conversation stays readable while it sleeps.
        session: projectSessions.get(key) ?? factorySessions(f.path).at(-1) ?? '',
        alive: live.has(key),
        busy: chat.isOpen(key) ? chat.isBusy(key) : live.has(key),
        tickets: factoryTickets(f.path),
        // What it asked the person without waiting: on top of its block, as everywhere.
        asks: draft.pendingAsks(PROJECT_SESSION_FOLDER_ID('factory', f.slug)).filter((a) => a.later),
      }
    })
  })
  /** « Lancer l'usine »: the site manager starts fresh, on its skill. */
  ipcMain.handle('factory:start', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    setFactory(project, 'on')
    sessions.close(PROJECT_SESSION_KEY('factory', p.slug))
    return startProjectSession(project, 'factory')
  })
  /** Pause: no more wakes, and the site manager stops; the tickets at work go on. */
  ipcMain.handle('factory:pause', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    setFactory(project, 'paused')
    sessions.close(PROJECT_SESSION_KEY('factory', p.slug))
  })
  ipcMain.handle('factory:resume', (_e, project: string) => {
    setFactory(project, 'on')
    return wakeFactory(project, RESUME_MESSAGE)
  })
  ipcMain.handle('factory:stop', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    setFactory(project, '')
    sessions.close(PROJECT_SESSION_KEY('factory', p.slug))
  })
  ipcMain.handle('factory:budget', (_e, project: string, usd: number) => {
    if (Number.isFinite(usd) && usd >= 0) setFactoryBudget(project, usd)
  })

  // ── Updating Jarvis.app (« version locale ») ────────────────────────────

  const updateState: update.UpdateState = {
    phase: 'idle',
    current: { version: app.getVersion(), tag: '', commit: '', origin: '', builtFrom: '', builtAt: '' },
    latest: null,
    checkedAt: null,
    log: [],
    error: '',
    built: null,
    dev: !app.isPackaged,
  }
  const publishUpdate = (): void => toAllWindows('update:state', updateState)
  void update.buildInfo().then((b) => {
    updateState.current = b
    publishUpdate()
  })
  const checkUpdate = async (): Promise<update.UpdateState> => {
    if (updateState.phase === 'building') return updateState
    updateState.phase = 'checking'
    updateState.error = ''
    publishUpdate()
    try {
      const b = await update.buildInfo()
      updateState.current = b
      updateState.latest = b.origin ? await update.latestVersion(b.origin) : null
      updateState.checkedAt = new Date().toISOString()
      updateState.phase = updateState.built ? 'ready' : 'idle'
    } catch (e) {
      updateState.phase = 'failed'
      updateState.error = e instanceof Error ? e.message : String(e)
    }
    publishUpdate()
    return updateState
  }
  // Installed, it looks at startup, then every six hours; from the repo, on demand.
  if (app.isPackaged) {
    setTimeout(() => void checkUpdate(), 10_000)
    setInterval(() => void checkUpdate(), 6 * 3600_000)
  }
  ipcMain.handle('update:state', () => updateState)
  ipcMain.handle('update:check', () => checkUpdate())
  /** Build the newest version in Jarvis's own clone; the screen follows its log. */
  ipcMain.handle('update:build', () => {
    const version = updateState.latest
    if (!version || updateState.phase === 'building') return updateState
    updateState.phase = 'building'
    updateState.log = []
    updateState.error = ''
    updateState.built = null
    publishUpdate()
    let last = 0
    void update
      .buildVersion(version, updateState.current.origin, (line) => {
        updateState.log = [...updateState.log.slice(-199), line]
        if (Date.now() - last > 500) {
          last = Date.now()
          publishUpdate()
        }
      })
      .then((built) => {
        updateState.built = built
        updateState.phase = 'ready'
      })
      .catch((e) => {
        updateState.phase = 'failed'
        updateState.error = e instanceof Error ? e.message : String(e)
      })
      .finally(publishUpdate)
    return updateState
  })
  /** Swap the app in Applications and reopen it. */
  ipcMain.handle('update:install', () => {
    if (updateState.built) update.install(updateState.built)
  })

  // ── Secrets (« Les secrets d'un projet ») ───────────────────────────────

  // A value seen in clear in a session's transcript: Claude Code keeps it on
  // disk, so the only remedy is a new value. Every 30 s, what the transcripts
  // of each project with secrets gained is read; a value found marks its
  // secret "to change" on the Secrets tab, and windows are told.
  const scanLeaks = makeScanner()
  setInterval(() => {
    for (const d of declaredProjects()) {
      if (Object.keys(projectSecrets(d.path)).length === 0) continue
      const files = transcriptsUnder([d.path, join(worktreesRoot(), folderSlug(d.slug))])
      scanLeaks(files, (session, text) => {
        try {
          const found = secrets.recordLeaks(electronCipher, d.path, session, text)
          if (found.length) toAllWindows('secrets:leak', d.path, found)
        } catch (e) {
          console.log('[atelier] secrets :', e instanceof Error ? e.message : String(e))
        }
      })
    }
  }, 30_000)
  ipcMain.handle('secrets:list', (_e, project: string) => secrets.secretsOf(project))
  ipcMain.handle('secrets:set', (_e, scope: secrets.SecretScope, project: string, name: string, value: string) =>
    secrets.setSecret(electronCipher, scope, project, String(name ?? '').trim(), String(value ?? '')),
  )
  ipcMain.handle('secrets:remove', (_e, scope: secrets.SecretScope, project: string, name: string) => secrets.removeSecret(scope, project, name))
  ipcMain.handle('secrets:link', (_e, project: string, name: string, on: boolean) => secrets.linkStudioSecret(project, name, on))
  ipcMain.handle('secrets:requests', () => secrets.pendingRequests())
  /**
   * Answer a session's request. Stored: the value goes to the project's store,
   * and to `secrets.env` in the session's own folder (see writeSecretsFile).
   */
  ipcMain.handle('secrets:answer', (_e, id: number, value: string | null) => {
    const r = secrets.pendingRequests().find((x) => x.id === id)
    const out = secrets.answerRequest(electronCipher, id, value)
    if (out.ok && r && value !== null) writeSecretsFile(r.folder, r.project, r.name)
    return out
  })

  // ── The demo (decision 015) ─────────────────────────────────────────────

  /**
   * The AI demo whose ticket session died before it reported every step: it
   * says so, rather than run forever. An atelier restart lands here too: the
   * session died with the previous one.
   */
  const closeDeadDemo = (): void => {
    const d = demos.runningDemo()
    if (!d || sessions.alive().includes(termKey(d.ticket, TICKET))) return
    // A mission's ticket has no session of its own: its demo plays in a subagent of the brain, alive while a run is.
    if (openRunOfTicketMission(d.ticket)) return
    if (Date.now() - Date.parse(d.started_at ?? '') < 15_000) return
    demos.closeDemo(d.id, 'blocked', tr('main.demo.stoppedEarly'))
  }

  // ── The working folders that can go (main/purge.ts) ──────────────────────

  /** The ticket folders in main, with no session on them, still on disk. */
  const purgeableNow = (): Purgeable[] =>
    purgeableTickets(localTickets(), {
      shipped: new Set(releases.shippedTickets()),
      busy: new Set(sessions.alive().map(termTicket)),
      exists: existsSync,
    })

  /**
   * Remove folders, and say what was freed. Git refuses a folder holding uncommitted work: it stays,
   * counted as not freed — a folder too many beats lost work.
   */
  const purgeFolders = async (list: Purgeable[]): Promise<{ count: number; bytes: number; kept: number }> => {
    let count = 0
    let bytes = 0
    for (const x of list) {
      const size = await sizeOf(x.path)
      const r = await repo.removeWorktree(x.project, x.path)
      if (r.ok && !existsSync(x.path)) {
        count++
        bytes += size
      }
    }
    return { count, bytes, kept: list.length - count }
  }

  /**
   * Folders that could go, told as a warning (Theo, 2026-10-14): a minute after starting, then every
   * six hours, if there are any — those of tickets merged by hand, or shipped before folders went
   * by themselves. The person frees them with one click.
   */
  const offerPurge = async (): Promise<void> => {
    const list = purgeableNow()
    if (list.length === 0) return
    let bytes = 0
    for (const x of list) bytes += await sizeOf(x.path)
    // Under a few hundred megabytes, it isn't worth a warning.
    if (bytes >= 200 * 1024 ** 2) toAllWindows('purge:offer', { count: list.length, bytes })
  }
  setTimeout(() => void offerPurge(), 60_000)
  setInterval(() => void offerPurge(), 6 * 3600_000)
  ipcMain.handle('purge:run', () => purgeFolders(purgeableNow()))
  // The Simulateur button: Jarvis starts the device itself, and stops it when it quits.
  ipcMain.handle('device:start', (_e, platform: 'ios' | 'android') => startDevice(platform === 'android' ? 'android' : 'ios'))

  // ── The release (decisions in .scratch/livraison) ───────────────────────

  /**
   * Tidy up a release whose session stopped: a release still "running" didn't
   * finish, it failed along the way; its questions and activity marker concern
   * no one anymore; its folder is removed.
   */
  const closeOutRelease = (id: number, reasonIfRunning: string): void => {
    const l = releases.release(id)
    if (!l) return
    if (l.state === 'running') releases.finishRelease(id, 'failed', reasonIfRunning)
    draft.clearBusy(RELEASE_FOLDER_ID(id), l.session)
    draft.clearAsks(RELEASE_FOLDER_ID(id), l.session)
    if (l.worktree) void repo.removeWorktree(l.project, l.worktree, true).catch(() => {})
    // Shipped, its tickets are in main: their folders go (Theo, 2026-10-14).
    if (releases.release(id)?.state === 'done') void purgeFolders(purgeableNow().filter((x) => releases.ticketsOfRelease(id).includes(x.id)))
  }

  /**
   * Start a release: a database row, a detached folder on the up-to-date main
   * branch, and a FRESH session that follows the release method and the
   * project's `.jarvis/release.md`. One at a time per project; the project's folder is
   * never touched.
   */
  /** Releases the person came back to: their session stays open until they close it. */
  const resumedReleases = new Set<number>()

  /**
   * A release's session in its terminal: started, or resumed with its whole conversation (the
   * person comes back to a release, a build that failed after it finished).
   */
  const openReleaseSession = (id: number, p: { name: string; path: string }, folder: string, session: string, resume: boolean): void => {
    const project = p.path
    const releaseFolderId = RELEASE_FOLDER_ID(id)
    const key = RELEASE_TERMINAL_KEY(id)
    const launch = {
      job: { kind: 'release', id } as const,
      folderId: releaseFolderId,
      cwd: folder,
      project,
      projectName: p.name,
      session,
      resuming: resume,
      // A resumed one waits for the person.
      prompt: resume ? '' : jarvisKickoff({ kind: 'release', id }, p.name),
    }
    const ended = (code: number): void => {
      resumedReleases.delete(id)
      draft.clearSecretsFile(releaseFolderId)
      // Cut by Jarvis closing: the release goes on at the next launch, its view resumes it.
      if (quitting) return
      closeOutRelease(id, tr('main.release.sessionEnded'))
      toAllWindows('term:onExit', key, code)
    }
    // In the chat, like a ticket's session, unless the person moved it to the terminal.
    if (inTerminal.has(key)) launchJarvis(key, { ...launch, onData: (text) => toAllWindows('term:onData', key, text), onExit: ended })
    else chatJarvis(key, { ...launch, onExit: () => ended(0) })
  }

  const startRelease = async (
    project: string,
    tickets: string[],
  ): Promise<{ ok: boolean; reason: string; id?: number }> => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject') }
    const c = releases.createRelease(project, tickets)
    if (!c.ok) return c
    const id = c.id
    const releaseFolderId = RELEASE_FOLDER_ID(id)
    try {
      const folder = join(worktreesRoot(), folderSlug(p.slug), releaseFolderId)
      await repo.releaseWorktree(project, folder)
      // Its `.env` files, linked like a ticket's: a deploy reads them, and Firebase sends the
      // Functions' .env as their production config — deployed without it, production loses it.
      const env = await repo.linkEnvs(project, folder)
      if (env.errors.length > 0) throw new Error(env.errors.join('\n'))
      // A fresh folder: Claude Code would stop on "do you trust this folder?".
      trustFolder(folder)
      draft.create(releaseFolderId)
      const session = randomUUID()
      releases.setReleaseSession(id, session, folder)
      openReleaseSession(id, p, folder, session, false)
      return { ok: true, reason: '', id }
    } catch (e) {
      const reason = tr('main.release.notStarted', { error: e instanceof Error ? e.message : String(e) })
      closeOutRelease(id, reason)
      return { ok: false, reason }
    }
  }

  ipcMain.handle('release:start', (_e, project: string, tickets: string[]) => startRelease(project, tickets))

  /** The releases, the latest first (every project's, or one's), for the Livraisons page. */
  ipcMain.handle('release:list', (_e, project = '') =>
    releases.releasesOf(project).map((l) => ({
      ...l,
      name: releaseName(l.created_at),
      tickets: releases.ticketsOfRelease(l.id),
      alive: sessions.alive().includes(RELEASE_TERMINAL_KEY(l.id)),
      progress: progressOf(l.progress),
    })),
  )

  /**
   * Come back to a release: its folder made again at the same place (the conversation is filed
   * under it), its .env linked, and its session resumed with everything it said and did.
   */
  ipcMain.handle('release:resume', async (_e, id: number) => {
    const l = releases.release(id)
    if (!l || !l.session) return { ok: false, reason: tr('main.release.cantResume') }
    if (sessions.alive().includes(RELEASE_TERMINAL_KEY(id))) return { ok: true, reason: '' }
    const p = declaredProjects().find((x) => x.path === l.project)
    if (!p) return { ok: false, reason: tr('main.unknownProject') }
    try {
      const folder = l.worktree || join(worktreesRoot(), folderSlug(p.slug), RELEASE_FOLDER_ID(id))
      if (!existsSync(folder)) await repo.releaseWorktree(l.project, folder)
      const env = await repo.linkEnvs(l.project, folder)
      if (env.errors.length > 0) throw new Error(env.errors.join('\n'))
      trustFolder(folder)
      draft.create(RELEASE_FOLDER_ID(id))
      resumedReleases.add(id)
      openReleaseSession(id, p, folder, l.session, true)
      return { ok: true, reason: '' }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  })

  /** Stop a release: it's marked failed, its session cut, its folder removed. */
  ipcMain.handle('release:stop', (_e, id: number) => {
    releases.finishRelease(id, 'failed', tr('main.release.stoppedByYou'))
    sessions.close(RELEASE_TERMINAL_KEY(id))
    closeOutRelease(id, tr('main.release.stoppedByYou'))
  })

  /** What the Tickets page needs to know: running releases, and tickets already shipped. */
  ipcMain.handle('release:status', () => ({
    running: releases.runningReleases().map((l) => ({
      ...l,
      name: releaseName(l.created_at),
      tickets: releases.ticketsOfRelease(l.id),
      waitingOnYou: pendingAsksOf(RELEASE_FOLDER_ID(l.id)).length > 0,
    })),
    shipped: releases.shippedTickets(),
  }))

  /**
   * What a release brings to main, for its Modifs: its PR's two commits, read in the project's
   * folder (its own is gone once it's done). Its PR is the one the session declared, or else the
   * one of its branch, `release/<date>`.
   */
  ipcMain.handle('release:diffRange', async (_e, id: number): Promise<{ cwd: string; range: DiffRange } | null> => {
    const l = releases.release(id)
    if (!l) return null
    const p = progressOf(l.progress)
    const pr = p.pr?.number ?? (await repo.prOfBranch(l.project, p.branch || `release/${l.created_at.slice(0, 10)}`))
    if (!pr) return null
    const range = await repo.prRange(l.project, pr)
    return range ? { cwd: l.project, range } : null
  })

  /** A release, for its view. */
  ipcMain.handle('release:read', (_e, id: number) => {
    const l = releases.release(id)
    if (!l) return null
    return {
      ...l,
      name: releaseName(l.created_at),
      tickets: releases.ticketsOfRelease(id),
      alive: sessions.alive().includes(RELEASE_TERMINAL_KEY(id)),
      progress: progressOf(l.progress),
    }
  })

  // A finished release (via `release_finish`) is tidied up once the agent has
  // finished its turn: its session is no longer needed, nor its folder. A
  // release "running" at startup lost its session with the previous atelier: it
  // stays running, cut off, and its view resumes it — a restart of Jarvis isn't a
  // failed release (Theo, 2026-10-19). Only what that session left goes: its busy
  // mark, its questions (their call died with it; resumed, it asks again).
  for (const l of releases.runningReleases())
    if (!sessions.alive().includes(RELEASE_TERMINAL_KEY(l.id))) {
      draft.clearBusy(RELEASE_FOLDER_ID(l.id), l.session)
      draft.clearAsks(RELEASE_FOLDER_ID(l.id), l.session)
    }
  setInterval(() => {
    for (const key of sessions.alive()) {
      const id = releaseIdFromKey(key)
      if (id === null) continue
      const l = releases.release(id)
      if (!l || l.state === 'running' || resumedReleases.has(id)) continue
      if (draft.busySessions(RELEASE_FOLDER_ID(id)).length > 0) continue
      sessions.close(key)
      closeOutRelease(id, '')
      toAllWindows('term:onExit', key, 0)
    }
  }, 1500)

  setInterval(() => {
    closeDeadDemo()
    // A value a session created (secret_set): encrypted now, its plain copy already deleted.
    for (const x of takePendingSecrets()) {
      secrets.setSecret(electronCipher, x.scope, x.project, x.name, x.value)
      if (x.scope === 'studio') secrets.linkStudioSecret(x.project, x.name, true)
    }
  }, 1500)

  /** A ticket's demo, all attempts. */
  ipcMain.handle('demo:read', (_e, ticket: string) => {
    const l = demos.demosOf(ticket)
    return {
      skill: localTicket(ticket)?.driver === 'skill',
      attempts: l
        .map((d) => {
          const steps = demos.demoStepsOf(d.id)
          const ds = stepDurations(d.planned_at, steps)
          return {
            ...d,
            steps: steps.map((e, i) => ({ ...e, duration: ds[i] })),
          }
        })
        .reverse(),
    }
  })

  /** The test plan waiting for the person, on a ticket the session carries. */
  const toTestOf = (ticket: string): DemoRow | null => {
    const latest = demos.demosOf(ticket).at(-1)
    return latest?.state === 'toTest' ? latest : null
  }

  /** « Lancer la démo IA »: the plan goes to a fresh demo subagent of the ticket session. */
  ipcMain.handle('ticket:demoAi', async (_e, ticket: string) => {
    const t = localTicket(ticket)
    const d = toTestOf(ticket)
    if (t?.driver !== 'skill' || !d) return { ok: false, reason: tr('main.demo.notToTest') }
    if (demos.runningDemo()) return { ok: false, reason: tr('main.demo.anotherRunning') }
    demos.resetSteps(d.id)
    demos.startDemo(d.id, sessionFor(ticket, TICKET)?.id ?? '')
    setLife(ticket, 'working', tr('main.skill.demoRunning'))
    const dir = join(draft.folderOf(ticket), 'demo')
    mkdirSync(dir, { recursive: true })
    await tellTicketSession(ticket, skillMessages.demoAi(d.attempt, dir))
    return { ok: true, reason: '' }
  })

  /** The person ticks a step by hand: works, or doesn't with what they saw. */
  ipcMain.handle('demo:mark', (_e, ticket: string, stepId: number, status: 'ok' | 'failed' | 'todo', note: string) => {
    const d = toTestOf(ticket)
    if (!d || !demos.demoStepsOf(d.id).some((e) => e.id === stepId)) return { ok: false, reason: tr('main.demo.notToTest') }
    demos.markStep(stepId, status, String(note ?? ''))
    return { ok: true, reason: '' }
  })

  /** « Envoyer le résultat »: every step ticked, the attempt closes and the session reads it. */
  ipcMain.handle('ticket:testResult', async (_e, ticket: string) => {
    const d = toTestOf(ticket)
    if (!d) return { ok: false, reason: tr('main.demo.notToTest') }
    const steps = demos.demoStepsOf(d.id)
    if (steps.some((e) => e.status === 'todo')) return { ok: false, reason: tr('main.demo.stepsLeft') }
    demos.closeDemo(d.id, demoOutcome(steps) ?? 'failed')
    setLife(ticket, 'working', tr('main.skill.readingTest'))
    await tellTicketSession(ticket, testResultMessage(d.attempt, steps))
    return { ok: true, reason: '' }
  })

  /**
   * « Valider »: the AI demo passed and the ticket is to test — the person accepts it as played, without
   * ticking its steps again by hand (Theo, 2026-10-19); its session reads it and makes it ready.
   */
  ipcMain.handle('ticket:approveDemo', async (_e, ticket: string) => {
    const t = localTicket(ticket)
    const latest = demos.demosOf(ticket).at(-1)
    if (t?.driver !== 'skill' || t.life_state !== 'to_test' || latest?.state !== 'passed') return { ok: false, reason: tr('main.demo.notToTest') }
    setLife(ticket, 'working', tr('main.skill.readingTest'))
    await tellTicketSession(ticket, approvalMessage(latest.attempt))
    return { ok: true, reason: '' }
  })

  // ── The PR (decision 015) ───────────────────────────────────────────────

  /** "BAS-1": the prefix comes from the project's name, as on screen. */
  const displayIdOf = (t: TicketRow): string => {
    const p = declaredProjects().find((x) => x.path === t.project)
    return shortId(p?.name ?? t.project.split('/').pop() ?? '', t.number)
  }

  /**
   * A preview of a ticket's PR: title, body, branch, base and lesson, built
   * from what the atelier already has — the request, the hand-off the ticket
   * session wrote at the end of the ticket, its choices, the demo, `git log`.
   * Nothing is sent.
   */
  ipcMain.handle('pr:preview', async (_e, id: string) => {
    const t = localTicket(id)
    if (!t) return { ok: false as const, reason: tr('main.ticketNotFound') }
    if (!t.worktree) return { ok: false as const, reason: tr('main.noWorktree') }
    const cwd = t.worktree
    const repoState = await repo.state(cwd)
    const currentBranch = repoState?.branch || t.branch
    const base = await repo.defaultBranch(cwd)
    const diff = await repo.branchDiff(cwd)
    const commits = (diff?.commits ?? []).map((c) => ({ short: c.short, subject: c.subject }))
    const convention = detectConvention(await repo.baseSubjects(cwd))

    // The hand-off and the `Choice:` lines live in the ticket: its body, then its plan.
    const mask = secretMask(t.project)
    const written = redact([t.body, t.plan ?? ''].join('\n\n'), mask)
    const summary = handoffOf(written)
    const passedDemo = demos.demosOf(t.id).filter((d) => d.state === 'passed').at(-1)
    const steps = passedDemo
      ? demos.demoStepsOf(passedDemo.id).map((e) => ({ n: e.n, action: e.action, expected: e.expected, note: e.note }))
      : []
    const ident = displayIdOf(t)
    return {
      ok: true as const,
      title: prTitle({
        title: t.title,
        type: t.type === 'bug' ? 'bug' : 'feature',
        convention,
        branchCommits: commits.map((c) => c.subject),
      }),
      body: prBody({
        ident,
        request: t.body,
        summary,
        tests: extractTests([summary ?? '']),
        steps,
        rulings: extractRulings(written),
        commits,
      }),
      branch: currentBranch,
      base,
      commits: commits.length,
      // What's lying around uncommitted won't go into the PR: say so.
      uncommitted: (repoState?.changes ?? []).length,
      lesson: extractLesson(summary ?? ''),
      ident,
    }
  })

  /**
   * "Ouvrir la PR": the checked lesson goes into a commit first, then the
   * branch is pushed and the PR created. A PR that already existed is found.
   */
  ipcMain.handle(
    'pr:open',
    async (_e, id: string, d: { title: string; body: string; lesson: string | null }) => {
      const t = localTicket(id)
      if (!t?.worktree) return { ok: false as const, error: tr('main.noWorktree'), lesson: false }
      const repoState = await repo.state(t.worktree)
      const branch = repoState?.branch || t.branch
      if (!branch || branch === 'HEAD')
        return { ok: false as const, error: tr('main.noBranch'), lesson: false }
      const r = await openPr({
        cwd: t.worktree,
        branch,
        base: await repo.defaultBranch(t.worktree),
        title: d.title.trim(),
        body: d.body,
        lesson: d.lesson,
        ident: displayIdOf(t),
      })
      if (r.ok) {
        addTicketPr(t.id, { number: r.number, url: r.url, state: r.state, own: true })
        prStateReadAt.set(r.url, Date.now())
      }
      return r
    },
  )

  /**
   * A ticket's PRs' state and CI are reread from GitHub, but not on every poll: at most once a minute per PR,
   * in the background. A merged PR no longer changes. `gh` finds the PR by its link, whatever its repo.
   */
  const prStateReadAt = new Map<string, number>()
  const refreshPrState = (t: TicketRow): void => {
    for (const p of t.prs) {
      if (p.state === 'MERGED') continue
      const lastRead = prStateReadAt.get(p.url) ?? 0
      if (Date.now() - lastRead < 60_000) continue
      prStateReadAt.set(p.url, Date.now())
      void readPr(t.worktree || t.project, p.url).then((r) => {
        if (r && (r.state !== p.state || r.ci !== p.ci)) setPrState(p.url, r.state, r.ci)
      })
    }
  }

  ipcMain.handle('project:icon', (_e, project: string) => projectIcons.projectIcon(project))
  ipcMain.handle('project:setIcon', (_e, project: string, bytes: Uint8Array, type: string) => {
    try {
      projectIcons.setProjectIcon(project, bytes, type)
      return { ok: true, reason: '' }
    } catch (e) {
      return { ok: false, reason: (e as Error).message }
    }
  })
  ipcMain.handle('project:removeIcon', (_e, project: string) => projectIcons.removeProjectIcon(project))
  // A project's Figma files, and a ticket's Figma screen: the Figma tab opens
  // on it, and the agent reads it with the ticket.
  ipcMain.handle('figma:project', (_e, project: string) => figmaFiles(project))
  ipcMain.handle('figma:add', (_e, project: string, name: string, link: string, account?: number | null) =>
    addFigmaFile(project, name, link, account ?? null),
  )
  ipcMain.handle('figma:remove', (_e, id: number) => removeFigmaFile(id))
  ipcMain.handle('figma:ticket', (_e, id: string, link: string) => setTicketFigma(id, link))
  ipcMain.handle('figma:fileAccount', (_e, id: number, account: number | null) => setFigmaFileAccount(id, account))

  // Figma accounts (Réglages › Comptes › Figma). The token comes in once, is
  // encrypted at once, and never goes back out: the screen gets who it
  // belongs to and until when.
  const figmaSlugOf = (id: number): string | null => figmaAccounts().find((a) => a.id === id)?.slug ?? null
  ipcMain.handle('figma:accounts', () => figmaAccounts())
  ipcMain.handle('figma:accountAdd', (_e, name: string) => addFigmaAccount(String(name ?? '')))
  ipcMain.handle('figma:accountRemove', async (_e, id: number) => {
    const slug = figmaSlugOf(id)
    if (slug) await signOut(slug).catch(() => {})
    return removeFigmaAccount(id)
  })
  ipcMain.handle('figma:tokenAdd', async (_e, id: number, token: string, days: number) => {
    const r = await addToken(id, String(token ?? ''), Number(days) || 90, { cipher: electronCipher, fetch: nodeFetch })
    return r.ok ? { ok: true, reason: '' } : { ok: false, reason: r.reason }
  })
  ipcMain.handle('figma:tokenCheck', (_e, id: number) => checkToken(id, { cipher: electronCipher, fetch: nodeFetch }))
  ipcMain.handle('figma:tokenRemove', (_e, id: number) => removeToken(id))
  ipcMain.handle('figma:display', (_e, id: number) => {
    const slug = figmaSlugOf(id)
    return slug ? displayState(slug) : 'unknown'
  })
  ipcMain.handle('figma:signIn', (e, id: number) => {
    const slug = figmaSlugOf(id)
    return slug ? signIn(slug, BrowserWindow.fromWebContents(e.sender) ?? undefined) : 'unknown'
  })
  ipcMain.handle('figma:signOut', async (_e, id: number) => {
    const slug = figmaSlugOf(id)
    if (slug) await signOut(slug)
  })
  // The screen Theo looks at in a ticket's Figma tab: figma_current gives it to the agent.
  ipcMain.handle('figma:looking', (_e, ticket: string, url: string, account: number | null) => {
    const key = fileKeyOf(url)
    if (!ticket || !key) return
    setFigmaView(ticket, { link: url, fileKey: key, nodeId: nodeIdOf(url), account })
  })

  /**
   * The board: each ticket's board state and progress. Read from facts on
   * every call — the database, live terminals, hook markers —
   * and never stored.
   */
  /**
   * The board at a glance, for the rail: the tickets not shipped yet by what they ask of you — a
   * ticket whose PR is open (or merged by hand) waits to ship, as the board's « À livrer ».
   */
  ipcMain.handle('tickets:summary', (): Record<string, BoardSummary> => {
    const aliveKeys = new Set(sessions.alive())
    const shipped = new Set(releases.shippedTickets())
    // Going to prod: « Livraisons » says it, they no longer wait to ship (Theo, 2026-10-21: « deux tickets verts alors qu'ils sont en release »).
    const shipping = new Set(releases.runningReleases().flatMap((l) => releases.ticketsOfRelease(l.id)))
    // Per project: the rail shows the chosen one's beside « Tickets », the others' in the switcher.
    const out: Record<string, BoardSummary> = {}
    for (const t of localTickets()) {
      if (shipped.has(t.id) || shipping.has(t.id)) continue
      const s = (out[t.project] ??= { waitingOnYou: 0, interrupted: 0, inProgress: 0, toReview: 0, toShip: 0 })
      if (t.prs.some((p) => p.own) && prsState(t.prs) !== 'CLOSED') {
        s.toShip++
        continue
      }
      const b = ticketBoardStatus(t, aliveKeys)
      if (b.state === 'waitingOnYou') s.waitingOnYou++
      else if (b.interrupted) s.interrupted++
      else if (b.state === 'inProgress') s.inProgress++
      else if (b.state === 'toReview') s.toReview++
    }
    return out
  })
  /**
   * The home page (shared/home.ts): every project's work in one read — tickets with their weight,
   * releases, what waits on you, discussions, the last fortnight's activity.
   */
  /**
   * The footer (Theo, 2026-10-14, after Orca): the Claude plan's windows, the sessions at work, and
   * the memory Jarvis and its sessions hold — itself and every process it started.
   */
  /**
   * Every open session, for the footer's list (Theo, 2026-10-15: « un aperçu des sessions en cours,
   * avec la possibilité de cliquer sur l'une d'elles »): what it is, where it leads, whether it works
   * right now — an open session may only be waiting for the person.
   */
  const openSessions = (): import('../shared/types.js').FooterSession[] =>
    sessions.alive().flatMap((key): import('../shared/types.js').FooterSession[] => {
      const busy = chat.isOpen(key)
        ? chat.isBusy(key)
        : (() => {
            const own = sessionFor(termTicket(key), termPhase(key))
            return own !== null && busySessionsOf(termTicket(key)).has(own.id)
          })()
      const release = releaseIdFromKey(key)
      if (release !== null) {
        const l = releases.release(release)
        return l ? [{ key, kind: 'release', target: String(release), project: l.project, label: releaseName(l.created_at), busy }] : []
      }
      for (const p of declaredProjects()) {
        if (key === PROJECT_SESSION_KEY('setup', p.slug)) return [{ key, kind: 'setup', target: p.path, project: p.path, label: tr('footer.setupOf', { name: p.name }), busy }]
        if (key === PROJECT_SESSION_KEY('discussion', p.slug))
          return [{ key, kind: 'discussion', target: projectSessions.get(key) ?? '', project: p.path, label: tr('footer.discussionOf', { name: p.name }), busy }]
        if (key === PROJECT_SESSION_KEY('factory', p.slug)) return [{ key, kind: 'factory', target: p.path, project: p.path, label: tr('footer.factoryOf', { name: p.name }), busy }]
      }
      const t = localTicket(termTicket(key))
      if (!t) return []
      const name = declaredProjects().find((p) => p.path === t.project)?.name ?? ''
      return [{ key, kind: 'ticket', target: t.id, project: t.project, label: `${shortId(name, t.number ?? 0)} · ${t.title.trim()}`, busy }]
    })

  /**
   * The small being's life (shared/creature.ts): born the first time Jarvis counts, it ages one minute
   * for each minute a Jarvis window is in front — time spent with Jarvis, not time it stays open.
   */
  const creatureLife = (): CreatureLife => {
    try {
      const l = JSON.parse(setting('creature', '')) as Partial<CreatureLife>
      if (l.born) return { born: l.born, minutes: Number(l.minutes) || 0 }
    } catch {
      /* none yet */
    }
    const l = { born: new Date().toISOString(), minutes: 0 }
    setSetting('creature', JSON.stringify(l))
    return l
  }
  setInterval(() => {
    if (!BrowserWindow.getAllWindows().some((w) => w.isFocused())) return
    const l = creatureLife()
    setSetting('creature', JSON.stringify({ ...l, minutes: l.minutes + 1 }))
  }, 60_000)
  ipcMain.handle('creature:read', () => creatureLife())

  // The Claude accounts, picked from the footer (main/claudeAccounts.ts): each with its plan's windows.
  let loginEnded: boolean | null = null
  ipcMain.handle('claude:accounts', async () => {
    const list = await accounts.listAccounts()
    const withPlans = await Promise.all(list.map(async (a) => ({ ...a, windows: a.loggedIn ? await planUsage(a.slug) : [] })))
    return { accounts: withPlans, login: { link: accounts.loginLink(), ended: loginEnded } }
  })
  ipcMain.handle('claude:use', (_e, slug: string) => accounts.useAccount(slug))
  ipcMain.handle('claude:add', () => {
    loginEnded = null
    accounts.addAccount((ok) => (loginEnded = ok))
  })
  ipcMain.handle('claude:code', (_e, code: string) => accounts.loginCode(code))
  ipcMain.handle('claude:cancel', () => accounts.cancelLogin())
  ipcMain.handle('claude:remove', (_e, slug: string) => accounts.removeAccount(slug))
  ipcMain.handle('spotify:state', () => spotifyState())
  ipcMain.handle('spotify:command', (_e, c: 'playpause' | 'next' | 'previous') => spotifyCommand(c))
  ipcMain.handle('spotify:installed', () => spotifyInstalled())
  ipcMain.handle('spotify:open', () => spotifyOpen())

  ipcMain.handle('footer:read', async () => {
    const open = openSessions()
    const working = open.filter((s) => s.busy).length
    let rss = 0
    try {
      const rows = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss='], { encoding: 'utf8' })
        .split('\n')
        .map((l) => l.trim().split(/\s+/).map(Number))
        .filter((r) => r.length === 3 && !r.some(Number.isNaN))
      const kids = new Map<number, number[]>()
      for (const [pid, ppid] of rows) kids.set(ppid, [...(kids.get(ppid) ?? []), pid])
      const size = new Map(rows.map(([pid, , kb]) => [pid, kb]))
      const walk = (pid: number): void => {
        rss += (size.get(pid) ?? 0) * 1024
        for (const k of kids.get(pid) ?? []) walk(k)
      }
      walk(process.pid)
    } catch {
      /* no ps: no figure */
    }
    // Which Jarvis this is: its version, and the commit it was built from when known (a dev build: none).
    const c = updateState.current
    return { plan: await planUsage(), sessions: working, open, memoryBytes: rss, version: c.version, commit: c.commit.slice(0, 7) }
  })

  ipcMain.handle('home:read', (): HomeData => {
    const aliveKeys = new Set(sessions.alive())
    const shipped = new Set(releases.shippedTickets())
    const projects = declaredProjects()
    const nameOf = (path: string): string => projects.find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path
    const allReleases = releases.releasesOf('')
    const usageTotal = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
    const sessionsRead: string[] = []
    const tickets: HomeTicket[] = localTickets().map((t) => {
      const s = sessionFor(t.id, TICKET)
      if (s) sessionsRead.push(s.id)
      const b = ticketBoardStatus(t, aliveKeys)
      const use = s ? transcript.consumption(s.id) : null
      const ctx = s ? transcript.contextUsage(s.id) : null
      const shippedBy = allReleases
        .filter((l) => l.state === 'done' && l.ended_at && releases.ticketsOfRelease(l.id).includes(t.id))
        .map((l) => l.ended_at as string)
        .sort()
      return {
        id: t.id,
        number: t.number,
        title: t.title,
        type: t.type,
        project: t.project,
        projectName: nameOf(t.project),
        board: b.state,
        interrupted: !!b.interrupted,
        demo: b.demo?.state ?? null,
        prState: prsState(t.prs),
        shipped: shipped.has(t.id),
        shippedAt: shippedBy[0] ?? null,
        createdAt: t.created_at,
        lifeNote: t.life_note ?? '',
        alive: aliveKeys.has(termKey(t.id, TICKET)),
        subagents: b.subagents,
        tokens: use?.total ?? 0,
        subagentTokens: use ? usageTotal(use.subagents) : 0,
        cost: ctx?.cost ?? 0,
      }
    })
    const waiting: HomeData['waiting'] = []
    for (const t of tickets) {
      const ask = pendingAsksOf(t.id)[0]
      if (ask) waiting.push({ kind: 'question', where: 'ticket', id: t.id, label: t.title, project: t.projectName, detail: ask.questions[0]?.question ?? '' })
      // A demo is yours once the session says the ticket is to test: a scenario written while it
      // still works (a review that sent it back) isn't waiting on you yet.
      else if (t.demo === 'toTest' && t.board === 'toReview' && !t.shipped) waiting.push({ kind: 'demo', where: 'ticket', id: t.id, label: t.title, project: t.projectName, detail: '' })
    }
    for (const l of allReleases) {
      if (l.session) sessionsRead.push(l.session)
      const ask = l.state === 'running' ? pendingAsksOf(RELEASE_FOLDER_ID(l.id))[0] : undefined
      if (ask) waiting.push({ kind: 'question', where: 'release', id: String(l.id), label: releaseName(l.created_at), project: nameOf(l.project), detail: ask.questions[0]?.question ?? '' })
    }
    // The site manager's kept questions: it went on without the answer, the factory waits on it.
    for (const f of factoryProjects()) {
      if (f.factory === '') continue
      for (const ask of draft.pendingAsks(PROJECT_SESSION_FOLDER_ID('factory', f.slug)).filter((a) => a.later))
        waiting.push({ kind: 'question', where: 'factory', id: f.path, label: tr('home.factoryQuestion'), project: f.name, detail: ask.questions[0]?.question ?? '' })
    }
    const discussions: HomeData['discussions'] = []
    for (const r of discussionsAll()) {
      const p = projects.find((x) => x.path === r.project)
      const path = transcript.transcriptPath(r.session)
      if (!p || !path) continue
      sessionsRead.push(r.session)
      let title = ''
      let updated = r.created_at
      try {
        title = discussionTitle(readFileSync(path, 'utf8').split('\n'))
        updated = statSync(path).mtime.toISOString()
      } catch {
        /* unreadable: its first date */
      }
      discussions.push({ session: r.session, project: p.path, projectName: p.name, title, updatedAt: updated, alive: aliveKeys.has(PROJECT_SESSION_KEY('discussion', p.slug)) })
    }
    discussions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    const since = new Date(Date.now() - 14 * 24 * 3600_000)
    since.setHours(0, 0, 0, 0)
    const activity = activityOfFiles(
      sessionsRead.map((x) => transcript.transcriptPath(x)).filter((x): x is string => !!x),
      since,
    )
    return {
      tickets,
      releases: allReleases.map((l) => ({
        id: l.id,
        project: l.project,
        projectName: nameOf(l.project),
        name: releaseName(l.created_at),
        state: l.state,
        createdAt: l.created_at,
        endedAt: l.ended_at,
        tickets: releases.ticketsOfRelease(l.id).length,
        stage: progressOf(l.progress).stage,
      })),
      waiting,
      discussions: discussions.slice(0, 8),
      activity,
    }
  })

  ipcMain.handle('tickets:board', () => {
    const aliveKeys = new Set(sessions.alive())
    const allTickets = localTickets()
    for (const t of allTickets) refreshPrState(t)
    return Object.fromEntries(allTickets.map((t) => [t.id, ticketBoardStatus(t, aliveKeys)]))
  })

  /**
   * What a ticket's two sessions receive BEFORE they start.
   *
   * This is the only place it can be read: the role goes in the system prompt,
   * so it's shown nowhere, and the kickoff goes as a command argument. We spent
   * a day guessing what the sessions really read.
   */
  ipcMain.handle('prompts:preview', (_e, type: TicketType) => {
    const ticketSession = {
      name: tr('main.sessions.ticket'),
      role: jarvisRole({ projectName: '…', job: { kind: 'ticket', number: null }, hasFoundation: true }),
      kickoff: skillMessages.kickoff,
      tools: JARVIS_TOOLS.split(',').join(', '),
      canWrite: true,
    }
    return [
      {
        name: tr('main.sessions.cleanup'),
        role: cleanupRole(type, true),
        kickoff: CLEANUP_KICKOFF,
        tools: 'Read, Grep, Glob, Write, Edit, Agent, Skill, AskUserQuestion',
        canWrite: false,
      },
      ticketSession,
    ]
  })

  /**
   * The thread of a ticket's session (the ticket session, or the cleanup): who
   * is working, and on what. It comes from its transcript and its subagents' —
   * from Claude Code — read from where we left off. `from` is the number of
   * events already received. The `stages` title the readable view's chapters.
   */
  ipcMain.handle('thread:read', (_e, ticket: string, from = 0, phase: SessionPhase = TICKET) => {
    const t = localTicket(ticket)
    const s = t ? sessionFor(ticket, phase) : null
    // A ticket carried by jarvis:ticket: its step skills and its named subagents title the phases.
    const stages =
      t?.driver === 'skill'
        ? { plan: 'Plan', implement: 'Code', review: 'Relecture', 'foundation-update': 'Relecture', demo: 'Démo' }
        : {}
    if (!t || !s) return { generation: '', total: 0, events: [], stages }
    // A session that doesn't run: its subagents marked at work died with it.
    if (!sessions.running(termKey(ticket, phase))) thread.endOrphans(s.id, threadSettingsOf(t))
    return { ...redactDeep(thread.readThread(s.id, from, threadSettingsOf(t)), secretMask(t.project)), stages }
  })

  /** Jarvis's skills and what each is for, read once from the plugin: the spell bar's catalogue. */
  let skillCatalogue: { name: string; description: string }[] | null = null
  const skillsOfPlugin = (): { name: string; description: string }[] => {
    if (skillCatalogue) return skillCatalogue
    const dir = join(pluginDir() ?? '', 'skills')
    try {
      skillCatalogue = readdirSync(dir)
        .filter((n) => existsSync(join(dir, n, 'SKILL.md')))
        .map((name) => {
          const head = readFileSync(join(dir, name, 'SKILL.md'), 'utf8').split('\n---')[0]
          return { name, description: /^description:\s*(.+)$/m.exec(head)?.[1]?.trim() ?? '' }
        })
    } catch {
      skillCatalogue = []
    }
    return skillCatalogue
  }

  /**
   * The top of a ticket session's readable view: what the session says of itself (ticket_state),
   * what it cast (skills, Jarvis tools, commands, subagents) and the skills it could cast.
   */
  ipcMain.handle('ticket:spells', async (_e, ticket: string) => {
    const t = localTicket(ticket)
    const s = sessionFor(ticket, TICKET)
    return {
      session: s?.id ?? '',
      life: t?.driver === 'skill' ? { state: t.life_state ?? '', note: t.life_note ?? '', at: t.life_at ?? null } : null,
      used: s ? transcript.spells(s.id) : {},
      skills: skillsOfPlugin(),
      /** the main session's window over time, which the tokens gauge splits by phase */
      fill: s ? transcript.contextTimeline(s.id) : [],
    }
  })

  /** What fills a session's window: the baseline, the conversation, the free space. */
  ipcMain.handle('session:context', (_e, session: string) =>
    session ? transcript.contextUsage(session) : null,
  )
  ipcMain.handle('session:usage', (_e, session: string) =>
    session ? transcript.consumption(session) : null,
  )

  ipcMain.handle('session:forget', (_e, ticket: string, phase: SessionPhase) => {
    endSession(termKey(ticket, phase))
    forgetSession(ticket, phase)
  })
  /**
   * The ticket, written BY HAND.
   *
   * The agent writes it through the MCP server, which enforces its shape. Here
   * it's the human: nothing is imposed, it's their document. A spelling fix, a
   * detail added afterwards, a reworded criterion — there's no reason to have
   * an agent do it.
   */
  ipcMain.handle('ticket:write', (_e, id: string, body: string) => {
    const l = body.split('\n')[0] ?? ''
    writeBody(id, body, l.startsWith('# ') ? l.slice(2).trim() : (localTicket(id)?.title ?? ''))
  })

  ipcMain.handle('ticket:type', (_e, id: string, type: TicketType) => {
    if (type === 'bug' || type === 'feature') setTicketType(id, type)
  })

  ipcMain.handle('ticket:request', (_e, id: string, request: string) => setRequest(id, request))
  ipcMain.handle('ticket:get', (_e, id: string) => localTicket(id))
  ipcMain.handle('ticket:sessions', (_e, ticket: string) => sessionsOf(ticket))
  ipcMain.handle('ticket:session-for', (_e, ticket: string, phase: SessionPhase) =>
    sessionFor(ticket, phase),
  )

  ipcMain.handle('github:state', () => ghState())
  ipcMain.handle('github:owners', () => repo.githubOwners())
  ipcMain.handle('setup:publish', (_e, project: string, owner: string, name: string, visibility: 'private' | 'public') =>
    existsSync(setupDirOf(project))
      ? repo.publishProject(setupDirOf(project), project, SETUP_BRANCH, owner, name, visibility)
      : { ok: false, reason: tr('main.unknownProject'), url: '' },
  )
  ipcMain.handle('github:scopes', () => SCOPES)
  ipcMain.handle('github:login', (_e, token: string) => loginWithToken(token))
  ipcMain.handle('github:repoLinks', (_e, slugs: string[]) => repoLinks(slugs))

  ipcMain.handle('open:editors', () => editors())
  ipcMain.on('open:revealInFinder', (_e, path: string) => reveal(path))
  ipcMain.on('open:with', (_e, path: string, app: string) => openWith(path, app))
  ipcMain.on('open:atLine', (_e, file: string, line: number, app: string) =>
    openAtLine(file, line, app),
  )
  // The default editor: its id, empty until one is chosen (the first one
  // found then wins).
  ipcMain.handle('open:defaultEditor', () => setting('editor', ''))
  ipcMain.handle('open:setDefaultEditor', (_e, id: string) => setSetting('editor', id))
  ipcMain.on('open:copyToClipboard', (_e, text: string) => copy(text))

  ipcMain.handle('inventory:survey', () => {
    const inv = survey(roots())
    const { before, after } = record(inv)
    return { ...inv, exposedBefore: before, exposedAfter: after }
  })

  // A capture the person takes is offered to the conversation they're in (main/screenshots.ts).
  const stopFiles = watchScreenshots((s) => toAllWindows('screenshot:new', s))
  // And an image copied, on the Mac or on the iPhone (main/clipboardImages.ts).
  const stopClipboard = watchClipboardImages((s) => toAllWindows('screenshot:new', s))
  stopScreenshots = () => {
    stopFiles()
    stopClipboard()
  }

  // A ticket session cut by the last quit while it worked goes on by itself (Theo, 2026-10-20: APP-3
  // waited 2 h 19 on « Reprendre » after a reinstall). Once: the list is emptied as it's read.
  const cut = ((): string[] => {
    try {
      const l = JSON.parse(setting('resumeAfterRestart', '[]')) as unknown
      return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  })()
  setSetting('resumeAfterRestart', '[]')
  setTimeout(() => {
    for (const id of cut)
      if (localTicket(id)?.life_state === 'working')
        void tellTicketSession(id, 'Jarvis restarted while you were working and cut your session: pick up where you left off.')
  }, 3000)

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

/** Stops following the captures (its Spotlight query, the clipboard's script): on quit. */
let stopScreenshots = (): void => {}
/** Jarvis is closing: a session that ends now was cut by it, not finished — its release stays running. */
let quitting = false

// A session left behind would keep consuming the quota.
app.on('before-quit', () => {
  quitting = true
  // The ticket sessions cut while they worked: they go on by themselves at the next launch.
  setSetting(
    'resumeAfterRestart',
    JSON.stringify(sessions.alive().filter((k) => termPhase(k) === TICKET && sessions.running(k) && localTicket(termTicket(k))?.life_state === 'working').map(termTicket)),
  )
  stopScreenshots()
  stopDevices()
  // Close the rows BEFORE killing the terminals: `close` cuts the exit
  // callback, so nobody would do it afterwards. A session left open in the
  // database on a dead process would suggest, on the next launch, work in
  // progress — exactly what we just fixed on the display side.
  for (const key of sessions.alive()) {
    const ticket = termTicket(key)
    const s = sessionFor(ticket, termPhase(key))
    if (!s) continue
    closeSession(s.id)
    // This session's questions die with it: their hook is a child process, it
    // goes too. Leaving them would mean answering into the void.
    draft.clearAsks(ticket, s.id, true)
    draft.clearBusy(ticket, s.id)
  }
  terminal.closeAll()
  // The chats' Claude Code processes go with Jarvis; their conversations stay on disk.
  for (const key of chat.keys()) chat.close(key)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
