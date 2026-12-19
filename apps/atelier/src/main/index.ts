import { execFileSync } from 'node:child_process'
import { spotifyCommand, spotifyOpen, spotifyState } from './spotify.js'
import { app, shell, BrowserWindow, clipboard, dialog, ipcMain, protocol, Notification, net, type WebContents } from 'electron'
import { join, extname, basename, dirname } from 'node:path'
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, statSync, appendFileSync, mkdirSync } from 'node:fs'
import { trustFolder } from './trust.js'
import { dropFromGallery, galleryImage, galleryOf, keepInGallery, missionFolders } from './gallery.js'
import * as todos from './todos.js'
import type { TodoItem } from '../shared/todos.mjs'
import { pictureAt, pictureName } from './picture.js'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { survey, trackedByGit } from './inventory.js'
import type { McpContext, McpServer } from '../shared/mcp.js'
import { t as tr } from '../shared/i18n/index.js'
import { missionTicketTag } from '../shared/missionNumber.js'
import { MAX_GALLERY_BYTES } from '../shared/gallery.mjs'
import { asksOf, asksUser } from '../shared/asks.js'
import {
  record, declaredProjects, missionWorktrees, projectSketch, setProjectSketch, projectRepos, setProjectRepos, declareProject, forgetProject, setting, setSetting, openRunOfTicketMission,
  localTickets,
  localTicket,
  setPrState,
  sessionFor,
  recordDiscussion, discussionsAll, setDiscussionTitle, markVerdictHandled, pendingScreenRequests, answerRequest,
} from './db.js'
import type { Ask, RunRow, TicketRow } from '../shared/entities.js'
import { termTicket, TICKET } from '../shared/entities.js'
import { browserServer, startJarvisBrowser } from './jarvisBrowser.js'
import { designResponse, fileStamp, readCanvas, readDesignIndex, readDiagram, sheetFile, writeDiagram } from './designCanvas.js'
import { SHEET_VERSION } from './tokenSheet.js'
import { snapshot, snapshotResponse } from './designSnapshot.js'
import { initDesignExport, saveTo } from './designExport.js'
import { frameUrl, type CanvasFrame } from '../shared/canvas.js'
import { jarvisRole, jarvisKickoff, revisionKickoff, setupResumeKickoff, restartKickoff, reposRole, JARVIS_TOOLS, type JarvisJob } from './jarvis.js'
import { FOUNDATION_VERSION } from '../shared/foundationVersion.js'
import * as chat from './chat.js'
import * as away from './away.js'
import { planReading, planUsage, refreshPlan } from './planUsage.js'
import { trailOf, watchTrail, watchWorktree } from './trail.js'
import type { TrailEvent } from '../shared/trail.js'
import type { ElicitAction, ElicitValues } from '../shared/elicitation.js'
import { sessionAgentsOf, type Effort, type SessionAgents } from '../shared/models.js'
import { appearanceOf, mergeAppearance, type Appearance } from '../shared/appearance.js'
import { foundationOf } from './foundation.js'
import * as secrets from './secrets.js'
import {
  DISCUSSION_FOLDER_ID,
  DISCUSSION_KEY,
  PROJECT_SESSION_FOLDER_ID,
  PROJECT_SESSION_KEY,
  type DiscussionState,
  SETUP_BRANCH,
  type ProjectSessionKind,
} from '../shared/discussion.js'
import * as demos from './demo.js'
import { sketchOf } from '../shared/sketch.js'
import type { ApplyEvent } from '../shared/applySteps.js'
import { parseFlow, type Workflows } from '../shared/flow.js'
import { checkDone } from '../shared/flowPaths.mjs'
import { ensureRepo, localRepos, reposIn, type LocalRepo } from './localRepos.js'
import {
  stepDurations,
} from '../shared/demo.js'
import { commitStat, prCard, readPr } from './pr.js'
import { keepPage, pageLook } from './pageLook.js'
import { randomUUID } from 'node:crypto'
import { homedir, tmpdir } from 'node:os'
import { APP_NAME, dataFolder, worktreesFolder } from './dataFolder.js'
import {
  figmaAccounts, addFigmaAccount, removeFigmaAccount,
  missionOfSession,
  deleteMission,
  deleteDiscussion,
  favoritesAll,
  setFavorite,
  missionOfTicket,
  shippedTickets,
  missionsOf,
  releasesOfMission,
  gatesOfMission,
  lastShipmentOf,
  deliveryOf,
  ticketsOfMission,
  runsOfMission,
  runningMissions,
  stopOrphanRuns,
  stopAllOpenRuns,
  repairHandBacks,
  telegramTopics,
  saveTelegramTopic,
  dropTelegramTopic,
  clearTelegramTopics,
  shipmentsWaitingPerson,
} from './db.js'
import { addToken, checkToken, decrypted as decryptedFigmaToken, removeToken, sessionFigma, figmaNote, fileAccess } from './figmaAccounts.js'
import { figmaThumbResponse, readFigmaView, type FigmaFetch } from './designFigma.js'
import { addProjectFigmaFile, chooseFigmaAccount, migrateAllFigmaLinks, projectFigmaFiles, removeProjectFigmaFile } from './figmaLinks.js'
import * as telegram from './telegram.js'
import { wroteInstead } from '../shared/reply.js'
import { electronCipher, nodeFetch, figmaPopups, displayState, signIn, signOut } from './figmaDisplay.js'
import { simPanesClosed } from './simPanes.js'
import { figmaChoices } from '../shared/figma.js'
import { awaitingShipments, releaseCells, type MissionReleases } from '../shared/releases.js'

/**
 * What a session gets of Figma: one Framelink per account concerned that has
 * an MCP access (in its MCP file, the token as `${VAR}`), the tokens in the
 * `claude` process environment only, and the note saying which server reads
 * which file.
 */
function figmaForSession(
  files: { name: string; link: string; account: number | null }[],
): { servers: Record<string, unknown>; env: Record<string, string>; note: string } {
  // The accounts of the project's designs; none yet (a project being set up, whose links come in the conversation):
  // every account with a token, so a link given can be read (Theo, 2026-11-03: a setup asked for a token in secret).
  const known = files.flatMap((f) => (f.account == null ? [] : [f.account]))
  const wanted = known.length > 0 ? known : figmaAccounts().filter((a) => a.token && a.token.state !== 'redo').map((a) => a.id)
  if (wanted.length === 0 && files.length === 0) return { servers: {}, env: {}, note: '' }
  const s = sessionFigma(wanted, electronCipher)
  const note = figmaNote(files, s.slugs)
  return { servers: s.servers, env: s.env, note }
}

/** A project's designs, for a session: its files and the ticket's screen, each with its account. */
const projectDesigns = (project: string): { name: string; link: string; account: number | null }[] =>
  project ? figmaChoices('', projectFigmaFiles(project), figmaAccounts()) : []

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
/** Git's state told when it changes, for every screen (gitWatch.ts). */
const gitWatcher = gitWatch()

const worktreesRoot = (): string => {
  const raw = setting('worktrees', '').trim() || worktreesFolder(homedir(), !app.isPackaged)
  return raw.startsWith('~') ? join(homedir(), raw.slice(1)) : raw
}
import {
  read, DEFAULT_ROOT, scopes, slugOf,
} from './projects.js'
import { subProjectsRole } from '../shared/setup.js'
import type { DiffRange, Project, Scope } from '../shared/types.js'
import * as projectIcons from './projectIcon.js'
import { editors, reveal, openWith, openAtLine, copy } from './opener.js'
import { ghState, repoLinks, loginWithToken, SCOPES } from './github.js'
import { cancelGhLogin, ghLoginView, startGhLogin } from './githubLogin.js'
import type { GhLoginView } from '../shared/githubLogin.js'
import { checkTools } from './tools.js'
import { ONBOARDED } from '../shared/onboarding.js'
import * as draft from './draft.js'
import { insideRoot, listWorktrees, removeWorktree } from './worktrees.js'
import { pictureFileResponse, pdfFileResponse, projectFileResponse, questionVisuals } from './questionVisuals.js'
import { MAX_VISUALS } from '../shared/questionVisuals.js'
import { deletable, type WorktreeUse } from '../shared/worktrees.js'
import { startKeptDelivery } from './keptAnswers.js'
import * as mcp from './mcp.js'
import * as repo from './repo.js'
import { mainSync, updateMain } from './mainSync.js'
import * as transcript from './transcript.js'
import { sentinelTick, SILENT_MS, type SentinelMemory } from './sentinel.js'
import { agentLastSeen } from './handBack.js'
import { fromJarvis } from '../shared/chat.js'
import * as memory from './memory.js'
import { watchScreenshots } from './screenshots.js'
import { purgeableMissions, purgeableTickets, sizeOf, type Purgeable } from './purge.js'
import { activityOfFiles, tokensOfFiles } from './home.js'
import type { BoardState, HomeData, HomeMission, HomeTicket } from '../shared/home.js'
import { watchClipboardImages } from './clipboardImages.js'
import { maskable } from '../shared/redact.js'
import { makeScanner, transcriptsUnder } from './leaks.js'
import { checkDiscussionTitle, discussionTitle } from '../shared/discussionTitle.mjs'
import { setStudioGuardrails } from '../shared/demo.js'
import { pluginDir, mcpServerPath, jarvisMap } from './plugin.js'
import { adoptLoginPath } from './shellPath.js'
import * as update from './update.js'
import type { McpHealth } from '../shared/mcpHealth.js'
import { probeServer } from './mcpProbe.js'
import { runMcpTool } from './mcpTools.js'
import { signIns } from './mcpSignIn.js'
import { mcpLoginOf } from './claudeOauth.js'
import { loginInBrowser } from './mcpLoginWindow.js'
import * as accounts from './claudeAccounts.js'
import { checkLogin, lostAccount, markFound, onLoginChange } from './claudeLogin.js'
import { startDevice, stopDevices } from './devices.js'
import { buildGallery, captureEntries, galleryStatus, initDesignGallery, openEntry } from './designGallery.js'
import { startIphone, stopIphone } from './iphone.js'
import { shoot, shotDevices } from './deviceShots.js'
import { stopIphoneScreen } from './iphoneShot.js'
import type { ShotDevice } from '../shared/deviceShot.js'
import { gitWatch } from './gitWatch.js'
import { storeApp } from './storeApp.js'
import { cancelClone, cloneRepo, defaultDestination, githubRepos, placeState, remoteSlug } from './githubRepos.js'
import { homeRoot } from '../shared/githubRepos.js'
import { catalogueAnalysis, catalogueApps } from './catalogue.js'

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
/** Each live session's `secrets.env`, every secret of its project, kept current (main/secrets.ts). */
const secretsFiles = secrets.liveSecretsFiles(electronCipher, draft.secretsFileOf)
/** Where a project's discussion keeps the id of its conversation, to resume it after a restart. */
const conversationFile = (folderId: string): string => join(draft.folderOf(folderId), 'conversation')
const savedConversation = (folderId: string): string => {
  try {
    return readFileSync(conversationFile(folderId), 'utf8').trim()
  } catch {
    return ''
  }
}

/** A discussion's title from its transcript — Claude Code's own, or its first words —, read as the file grows
 *  (transcript.ts, `foldLines`); the one it was given (its row's `title`) comes before. */
const discussionTitleOf = (path: string): string => {
  try {
    const s = transcript.foldLines('title', path, () => ({ title: '', first: '' }), (s, line) => {
      if (line.includes('"ai-title"')) s.title = discussionTitle([line]) || s.title
      else if (!s.first && line.includes('"user"')) s.first = discussionTitle([line])
    })
    return s.title || s.first
  } catch {
    return ''
  }
}

/** What must never come back to the screen from a project's sessions: its secrets' values, and its `.env` values. */
const secretMask = (project: string): string[] =>
  project ? maskable([...Object.values(projectSecrets(project)), ...secrets.envFileValues(project)]) : []


/** Where a session's messages go: every window, each screen taking what concerns it. */
type Sender = (channel: string, ...args: unknown[]) => void

const toAllWindows: Sender = (channel, ...args) => {
  for (const w of BrowserWindow.getAllWindows())
    if (!w.webContents.isDestroyed()) w.webContents.send(channel, ...args)
}

/** A session folder's questions that are waiting for the person (main/draft.ts). */
const pendingAsksOf = (folder: string): Ask[] => draft.pendingAsks(folder)

/** A Jarvis session runs in the chat (main/chat.ts). */
const sessions = {
  alive: (): string[] => chat.keys(),
  send: (key: string, text: string): void => {
    if (chat.isOpen(key)) chat.send(key, text)
  },
  close: (key: string): void => chat.close(key),
  /** Its process runs: a chat is open as soon as its screen is, but runs from its first message. */
  running: (key: string): boolean => chat.isRunning(key),
}

/** The model and effort of each session Jarvis launches (Réglages › Agents). */
const sessionAgents = (): SessionAgents => sessionAgentsOf(setting('sessionAgents', ''))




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

  // A test instance started behind the owner's back (ATELIER_BACKGROUND) shows without taking the focus: each restart
  // of its dev build would otherwise pull it in front of whatever the owner is doing. Once: a page of the browser panel
  // says it's ready too, at every load, and each `show()` brought Jarvis in front of the app the person was typing in
  // while a session browsed (Theo, 2026-12-11: « pendant que Jarvis utilise le navigateur, ça défocus les inputs de
  // tout mon ordi »).
  mainWindow.once('ready-to-show', () => (process.env.ATELIER_BACKGROUND ? mainWindow.showInactive() : mainWindow.show()))
  // The whole screen's size, as a browser's (2026-10-22: the type was a bit small overall):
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
// session alive in one that you look for in the other. A second launch hands
// over to the one already running.
// A debugging port: the one asked (`ATELIER_CDP`: scripts/capture screenshots the atelier and clicks in it), or a
// free one, on this Mac only. Sessions drive Jarvis's browser through it, by a relay that shows them only the browser's
// pages (main/browserRelay.ts).
app.commandLine.appendSwitch('remote-debugging-port', process.env.ATELIER_CDP ?? '0')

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
  // The simulator alone in its panel: serve-sim's side panes closed until asked for (main/simPanes.ts).
  simPanesClosed(app.getPath('userData'))
  // A session's Playwright drives the browser panel, in front of the person (main/jarvisBrowser.ts).
  void startJarvisBrowser((url, who) => toAllWindows('screen:open', { what: 'url', url: url || 'about:blank', project: who.project, session: who.session }))
  protocol.handle('atelier', (request) => {
    const u = new URL(request.url)
    // atelier://design/<slug>/<path>, design-sheet/<slug>, design-snapshot/<key>: the design canvas (main/designCanvas.ts).
    if (u.hostname === 'design' || u.hostname === 'design-sheet') return designResponse(u)
    // atelier://project-file/<slug>/<path>: an image of a project, a question's picture (main/questionVisuals.ts).
    if (u.hostname === 'project-file') return projectFileResponse(u)
    // atelier://picture/?path=<path>: a picture on the Mac written in a message (main/questionVisuals.ts).
    if (u.hostname === 'picture') return pictureFileResponse(u, [...declaredProjects().map((p) => p.path), worktreesRoot(), app.getPath('userData'), tmpdir(), '/tmp'], MAX_GALLERY_BYTES)
    // atelier://pdf/?path=<path>: a PDF joined to a message, read in its window (main/questionVisuals.ts).
    if (u.hostname === 'pdf') return pdfFileResponse(u, 200 * 1024 * 1024)
    if (u.hostname === 'design-snapshot') return snapshotResponse(app.getPath('userData'), u.pathname.replace(/^\//, ''))
    // atelier://figma-thumb/<name>: a frame of the design that lives in Figma (main/designFigma.ts).
    if (u.hostname === 'figma-thumb') return figmaThumbResponse(app.getPath('userData'), u.pathname.replace(/^\//, ''))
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
    // atelier://gallery/<item>: a picture kept in a mission's gallery, read from the database.
    if (segments[0] === 'gallery' && segments.length === 2) {
      const kept = galleryImage(segments[1])
      if (!kept) return new Response('', { status: 404 })
      return new Response(kept.bytes as unknown as BodyInit, { headers: { 'content-type': kept.type } })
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
  // Can Jarvis reach Claude, on the account its settings pick? Down from the start when it is logged out (main/claudeLogin.ts).
  void checkLogin()
  // Its base known: no agent outlives Jarvis, whatever was still marked running stopped with it.
  stopAllOpenRuns(new Date().toISOString())
  // The Figma links Jarvis kept in its base go to their project's jarvis.yaml, once (main/figmaLinks.ts).
  migrateAllFigmaLinks()
  // The hand-backs the events lost, read again from the agents' transcripts (two weeks back: the rest is history).
  repairHandBacks(new Date(Date.now() - 14 * 86_400_000).toISOString())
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
    if (plugin) setStudioGuardrails(read('skills/step/guardrails.md'), read('architecture.md'))
  } catch {
    /* without the file, sessions keep the short rule */
  }
  draft.init(app.getPath('userData'))

  // The previous launch's questions and activity markers are necessarily
  // dead: their hooks were child processes of sessions that are gone. Keeping
  // them showed questions nobody was listening to.
  draft.sweepAsks()
  // The same for the secrets asked: the sessions that waited for them are gone.
  secrets.dropOrphanRequests()
  // The values sessions create (secret_set) come sealed with this run's key (main/secrets.ts sealedInbox).
  const sealedSecrets = secrets.sealedInbox()

  // The survey is read on demand: the truth is on disk, the database only
  // keeps its history.
  // What the user declared, reread from disk on every call.
  ipcMain.handle('projects:list', () =>
    declaredProjects()
      .map((d) => projectOf(d.path, d.slug))
      .filter((p) => p !== null),
  )

  // ── The tunnel: bringing a project in, its repositories first (Theo, 2026-10-15) ──
  // Local first: the repos on this Mac, under the roots and beside the projects already here.
  let reposCache: { at: number; list: LocalRepo[] } | null = null
  /** This Mac's repos, each with the project it is already in (its name), or null. */
  const localList = (): (LocalRepo & { inJarvis: string | null })[] => {
    if (!reposCache || Date.now() - reposCache.at > 60_000) {
      const beside = declaredProjects().map((d) => dirname(d.path))
      reposCache = { at: Date.now(), list: localRepos([...new Set([...roots(), ...beside])], [worktreesRoot()]) }
    }
    const declared = declaredProjects()
    const attached = new Map(declared.flatMap((d) => projectRepos(d.path).map((r) => [r, d.name] as const)))
    return reposCache.list.map((r) => ({ ...r, inJarvis: declared.find((d) => d.path === r.path)?.name ?? attached.get(r.path) ?? null }))
  }
  ipcMain.handle('tunnel:repos', () => localList())
  /**
   * The person's GitHub repos and their organisations' (Theo, 2026-11-18: import from GitHub too), each with its
   * clone on this Mac when there is one (its origin), and the project that clone is already in.
   */
  ipcMain.handle('tunnel:github', async (_e, fresh: boolean) => {
    const list = await githubRepos(fresh)
    const here = new Map<string, { path: string; inJarvis: string | null }>()
    for (const r of localList()) {
      const slug = remoteSlug(r.path)
      if (slug && !here.has(slug)) here.set(slug, { path: r.path, inJarvis: r.inJarvis })
    }
    return { ...list, repos: list.repos.map((r) => ({ ...r, local: here.get(r.slug.toLowerCase())?.path ?? null, inJarvis: here.get(r.slug.toLowerCase())?.inJarvis ?? null })) }
  })
  /** Where a GitHub repo is cloned by default, under the folders Jarvis looks in. */
  ipcMain.handle('tunnel:cloneTarget', async (_e, slug: string) => defaultDestination(roots(), (await githubRepos()).login, slug))
  /** Where a folder stands for a new project or a clone: free, empty, or taken. */
  /** A folder as the page writes it (`~/Sites/x`), whole. */
  const expandHome = (p: string): string => (p === '~' || p.startsWith('~/') ? join(homedir(), p.slice(1)) : p)
  ipcMain.handle('tunnel:place', (_e, path: string) => placeState(expandHome(path.trim())))
  /** The folder a new project's folder goes in by default. */
  ipcMain.handle('tunnel:newRoot', () => homeRoot(roots(), homedir()))
  /** The clone, in the background, its progress sent to the window that asked. */
  ipcMain.handle('tunnel:clone', async (e, slug: string, dest: string) => {
    const r = await cloneRepo(slug, expandHome(dest.trim()), (p) => !e.sender.isDestroyed() && e.sender.send('tunnel:cloneProgress', p))
    if (r.ok) reposCache = null
    return r
  })
  ipcMain.handle('tunnel:cancelClone', () => cancelClone())
  /** A chosen repo's stacks, as the project page would show them: the main ones, a few. */
  ipcMain.handle('tunnel:stacks', (_e, path: string) => [...new Set(scopes(path).flatMap((x) => x.stacks.map((h) => h.stack)))].slice(0, 4))
  /** "Another folder…": a repo, or the repos inside it, or a folder to make one. */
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
    // A new project's folder, named in the page, is made here.
    if (!existsSync(path)) mkdirSync(path, { recursive: true })
    ensureRepo(path)
    reposCache = null
  })
  /**
   * "Create a project": an empty folder picked on the Mac (2026-10-26: typing a folder in felt odd, importing an
   * empty folder fits better), made from the Mac's own dialog when it doesn't exist yet. Empty: nothing
   * in it but the Finder's `.DS_Store`, or a bare `.git` just made.
   */
  ipcMain.handle('tunnel:pickEmpty', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[], defaultPath: roots()[0] ?? DEFAULT_ROOT, buttonLabel: 'Choisir' }
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (r.canceled || !r.filePaths[0]) return null
    const path = r.filePaths[0]
    let rest: string[] = []
    try {
      rest = readdirSync(path).filter((n) => n !== '.DS_Store' && n !== '.git')
    } catch {
      rest = ['?']
    }
    return { path, empty: rest.length === 0 }
  })
  /**
   * Whether a repo was already set up for Jarvis (2026-10-26: detect a past setup by its
   * .jarvis): its `.jarvis/` folder and the pieces in it, by name — the installer offers to add it as it is, to make
   * a pass again, or to cancel.
   */
  ipcMain.handle('tunnel:prepared', (_e, path: string) => {
    const dir = join(path, '.jarvis')
    if (!existsSync(dir)) return { prepared: false, pieces: [] as string[] }
    let pieces: string[] = []
    try {
      pieces = readdirSync(dir, { withFileTypes: true })
        .filter((d) => d.isDirectory() || d.name.endsWith('.md'))
        .map((d) => (d.isDirectory() ? `${d.name}/` : d.name))
        .sort()
    } catch {
      /* unreadable: prepared, its pieces unknown */
    }
    return { prepared: true, pieces }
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
  /** 'Remake an app': an App Store app by its id, its name and icon read here, not in the window. */
  ipcMain.handle('tunnel:storeApp', (_e, id: string) => storeApp(id))

  ipcMain.handle('projects:remove', (_e, path: string) => {
    forgetProject(path)
  })

  ipcMain.handle('settings:roots', () => roots())
  ipcMain.handle('settings:setRoots', (_e, list: string[]) => {
    setSetting('roots', JSON.stringify(list.filter(Boolean)))
    reposCache = null
    return roots()
  })
  // The welcome (shared/onboarding.ts): the tools a session needs, and whether it was gone through.
  ipcMain.handle('onboarding:tools', () => checkTools())
  ipcMain.handle('onboarding:state', () => setting(ONBOARDED, '') !== '')
  ipcMain.handle('onboarding:finish', () => setSetting(ONBOARDED, new Date().toISOString()))
  /** One of Jarvis's skills, whole: what the organigram opens on a click. */
  ipcMain.handle('settings:skillText', (_e, name: string) => {
    const dir = pluginDir()
    if (!dir || !/^[a-z][a-z-]*$/.test(name)) return null
    const file = join(dir, 'skills', name, 'SKILL.md')
    return existsSync(file) ? readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, '') : null
  })
  /** A file beside a skill, by its path under skills/ (a guide a question offers to read): a Markdown file only. */
  ipcMain.handle('settings:skillFile', (_e, path: string) => {
    const dir = pluginDir()
    if (!dir || !/^[a-z][a-z-]*\/(?:[a-z0-9-]+\/)*[a-z0-9.-]+\.md$/.test(path)) return null
    const file = join(dir, 'skills', path)
    return existsSync(file) ? readFileSync(file, 'utf8') : null
  })
  /** Jarvis's workflows (Réglages › Skills): every skill's flow.yaml as a tree of steps, its agents and its skills, read from their files. */
  ipcMain.handle('settings:workflows', (): Workflows | null => {
    const dir = pluginDir()
    if (!dir) return null
    const root = join(dir, 'skills')
    const names = readdirSync(root).filter((n) => existsSync(join(root, n, 'SKILL.md')))
    const front = (text: string, key: string): string | undefined => new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(text.match(/^---[\s\S]*?---/)?.[0] ?? '')?.[1]?.trim()
    const skills = names.map((name) => ({ name, description: front(readFileSync(join(root, name, 'SKILL.md'), 'utf8'), 'description') ?? '' }))
    const agentDir = join(dir, 'agents')
    const agents = (existsSync(agentDir) ? readdirSync(agentDir).filter((f) => f.endsWith('.md')) : []).map((f) => {
      const text = readFileSync(join(agentDir, f), 'utf8')
      const list = front(text, 'skills')?.replace(/^\[|\]$/g, '')
      return {
        name: f.slice(0, -3),
        description: front(text, 'description') ?? '',
        model: front(text, 'model'),
        skills: list ? list.split(',').map((x) => x.trim()).filter(Boolean) : [],
        text: text.replace(/^---[\s\S]*?---\s*/, ''),
      }
    })
    const flow = (skill: string): string | null => {
      const file = join(root, skill, 'flow.yaml')
      return /^[a-z][a-z-]*$/.test(skill) && existsSync(file) ? readFileSync(file, 'utf8') : null
    }
    // A workflow can be drawn before its skill is written: every folder with a flow.yaml counts.
    const flows = readdirSync(root).flatMap((n) => {
      const text = flow(n)
      return text ? [parseFlow(text, flow)] : []
    })
    return { flows, agents, skills }
  })
  // The language Jarvis speaks with the person (Réglages › Jarvis), French by default.
  ipcMain.handle('settings:language', () => setting('language', 'French'))
  ipcMain.handle('settings:setLanguage', (_e, v: string) => setSetting('language', v === 'English' ? 'English' : 'French'))
  // Jarvis's worktrees, each with what holds it (Réglages › Dossiers): a mission by its folder, a setup under way by its
  // project's `jarvis-setup`, else nothing — a leftover.
  const worktreeUse = (): ((path: string, project: string, folder: string) => WorktreeUse) => {
    const missions = missionWorktrees()
    const setups = declaredProjects().filter((d) => !!sketchOf(projectSketch(d.path)).step).map((d) => folderSlug(d.slug))
    return (path, project, folder) => {
      const m = missions.find((x) => x.folder === path)
      if (m) return { kind: 'mission', number: m.number, title: m.title, status: m.status, project: m.project }
      if (folder === 'jarvis-setup' && setups.includes(project)) return { kind: 'setup', project }
      return { kind: 'none' }
    }
  }
  ipcMain.handle('worktrees:list', async () => {
    const owners = declaredProjects().map((d) => ({ folder: folderSlug(d.slug), path: d.path, name: d.name }))
    return (await listWorktrees(worktreesRoot(), worktreeUse())).map((w) => {
      const o = owners.find((x) => x.folder === w.project)
      return o ? { ...w, owner: { path: o.path, name: o.name } } : w
    })
  })
  // Only what the list lets one delete: a live mission's goes with its mission, a setup's with its setup.
  ipcMain.handle('worktrees:remove', async (_e, path: string) => {
    const facts = (await listWorktrees(worktreesRoot(), worktreeUse())).find((w) => w.path === path)
    return facts && deletable(facts) ? removeWorktree(worktreesRoot(), path) : false
  })
  ipcMain.handle('settings:worktrees', () => ({
    value: setting('worktrees', ''),
    effective: worktreesRoot(),
  }))
  // The theme and the density (Réglages › Apparence): read synchronously by the preload, so the screen paints in them
  // from its first frame.
  ipcMain.on('settings:appearanceNow', (e) => (e.returnValue = appearanceOf(setting('appearance', ''))))
  ipcMain.handle('settings:setAppearance', (_e, change: Partial<Appearance>) => {
    const next = mergeAppearance(appearanceOf(setting('appearance', '')), change)
    setSetting('appearance', JSON.stringify(next))
    return next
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


  // Answer a question asked by the agent: the hook is waiting for this file.
  ipcMain.handle('ask:reply', (_e, id: string, qid: string, answer: string) =>
    draft.replyAsk(id, qid, answer),
  )
  // Close it unanswered: the badge goes, the session stops waiting on it.
  ipcMain.handle('ask:dismiss', (_e, id: string, qid: string) => draft.dismissAsk(id, qid))

  // The list is reread every 1.5 s: that's where the state of PRs to ship and
  // their CI gets refreshed (at most once a minute per ticket), not only when
  // a ticket is opened.
  ipcMain.handle('ticket:list', () => {
    const l = localTickets()
    for (const t of l) refreshPrState(t)
    return l
  })


  // ── A repo's state, to check what the agent claims ───────────────────────
  /**
   * A screen showing a folder's git facts is told when they move (gitWatch.ts), instead of asking on a timer: one
   * watcher per folder whatever the screens, each screen's interest counted, let go with the window.
   */
  const interest = new Map<string, { n: number; off: () => void }>()
  ipcMain.handle('git:watch', (e, cwd: string) => {
    if (!cwd) return
    const key = `${e.sender.id}\n${cwd}`
    const had = interest.get(key)
    if (had) return void had.n++
    const sender = e.sender
    const off = gitWatcher.subscribe(cwd, () => sender.isDestroyed() || sender.send('git:changed', cwd))
    interest.set(key, { n: 1, off })
    sender.once('destroyed', () => {
      interest.get(key)?.off()
      interest.delete(key)
    })
  })
  /** The Git tool: every project's working folders — its own, then its worktrees, Jarvis's or not —, each read on its own. */
  ipcMain.handle('git:folders', async () =>
    Promise.all(declaredProjects().map(async (p) => ({ project: p.path, name: p.name, folders: existsSync(join(p.path, '.git')) ? await repo.worktreesOf(p.path) : [] }))),
  )
  ipcMain.handle('git:state', (_e, cwd: string) => (cwd ? repo.state(cwd) : null))
  ipcMain.handle('git:files', (_e, cwd: string) => (cwd && existsSync(cwd) ? repo.folderFiles(cwd) : []))
  /** An ignored folder of the tree, opened: what it holds, one level (repo.folderChildren). */
  ipcMain.handle('git:folderChildren', (_e, cwd: string, dir: string) => (cwd && existsSync(cwd) && typeof dir === 'string' ? repo.folderChildren(cwd, dir) : { files: [], more: 0 }))
  ipcMain.handle('git:unwatch', (e, cwd: string) => {
    const key = `${e.sender.id}\n${cwd}`
    const had = interest.get(key)
    if (!had || --had.n > 0) return
    had.off()
    interest.delete(key)
  })
  ipcMain.handle('repo:branchDiff', (_e, cwd: string, range?: DiffRange, local?: boolean) => repo.branchDiff(cwd, range, local === true))
  ipcMain.handle('repo:fileDiff', (_e, cwd: string, filePath: string, from: 'branch' | 'worktree' | { since: string }, range?: DiffRange, whole?: boolean, local?: boolean) =>
    repo.fileDiff(cwd, filePath, from, range, whole === true, local === true),
  )
  /** A file as it is on the disk, never outside its folder (repo.fileContent). */
  ipcMain.handle('repo:fileContent', (_e, cwd: string, filePath: string) =>
    typeof cwd === 'string' && cwd && typeof filePath === 'string' && filePath ? repo.fileContent(cwd, filePath) : { kind: 'refused' },
  )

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
  // Whether each server really works for the project's sessions (main/mcpProbe.ts): tried as a session would, with
  // the project's secrets — a local one started in the project's folder; an answer kept 15 minutes (Paperclip's
  // freshness), tried again at once when `force`d.
  const mcpTried = new Map<string, { at: number; health: Promise<McpHealth> }>()
  const checkedServer = (project: string, name: string, s: McpServer, force: boolean): Promise<McpHealth> => {
    const key = `${project}\u0000${name}\u0000${JSON.stringify(s)}`
    const had = mcpTried.get(key)
    if (force || !had || Date.now() - had.at > 15 * 60_000)
      mcpTried.set(key, { at: Date.now(), health: probeServer(s, { ...process.env, ...projectSecrets(project) }, project && existsSync(project) ? project : homedir(), new Date(), (url) => mcpLoginOf(accounts.accountEnv().CLAUDE_CONFIG_DIR, name, url)) })
    return mcpTried.get(key)!.health
  }
  const healthOfAll = async (project: string, servers: Record<string, McpServer>, force: boolean): Promise<Record<string, McpHealth>> =>
    Object.fromEntries(await Promise.all(Object.entries(servers).map(async ([name, s]) => [name, await checkedServer(project, name, s, force)] as const)))
  // Signing into a server that logs in by the browser, from Jarvis (main/mcpSignIn.ts): a button on the MCP pages and
  // in a conversation's alert, or a session's `mcp_login` card. Signed in, its old state is forgotten and read again.
  const logins = signIns({
    dataDir: app.getPath('userData'),
    secretsOf: projectSecrets,
    open: loginInBrowser,
    show: (url) => void shell.openExternal(url),
    changed: (name) => {
      for (const k of mcpTried.keys()) if (k.split('\u0000')[1] === name) mcpTried.delete(k)
      toAllWindows('mcp:changed')
    },
  })
  ipcMain.handle('mcp:login', (_e, project: string, name: string, chatKey = '') => logins.signIn(project, name, chatKey))
  ipcMain.handle('mcp:loginAsks', () => logins.asks())
  ipcMain.handle('mcp:loginAnswer', async (_e, id: number, go: boolean) => {
    // Under way: every card says so, wherever it is drawn.
    if (go) setTimeout(() => toAllWindows('mcp:loginAsks'), 50)
    const r = await logins.answer(id, go)
    for (const x of r?.ids ?? []) answerRequest(x, JSON.stringify(r!.out))
    toAllWindows('mcp:loginAsks')
    return r?.out ?? null
  })
  ipcMain.handle('mcp:loginReopen', (_e, id: number) => logins.reopen(id))
  ipcMain.handle('mcp:loginStop', (_e, id: number) => {
    logins.stop(id)
  })
  // A session's MCP servers in trouble, as Claude tells it (main/chat.ts): read by its conversation, told as they change.
  chat.onMcpAlerts((key) => toAllWindows('mcp:alerts', key))
  ipcMain.handle('mcp:alerts', (_e, key: string) => chat.mcpAlertsOf(key))
  ipcMain.handle('mcp:health', (_e, repo: string, force = false) => healthOfAll(repo, mcp.read(repo).servers, force))
  // Jarvis's list for every project (main/mcp.ts globalFile): its servers, those a project turned off, and their state
  // — tried with a project's secrets, or with those given to every project when no project is named (the settings).
  ipcMain.handle('mcp:globals', (_e, project = '') => ({ file: mcp.globalFile(app.getPath('userData')), servers: mcp.readGlobal(app.getPath('userData')).servers, off: project ? mcp.offIn(project) : [] }))
  ipcMain.handle('mcp:globalHealth', (_e, project = '', force = false) => healthOfAll(project, mcp.readGlobal(app.getPath('userData')).servers, force))
  ipcMain.handle('mcp:setOff', (_e, project: string, name: string, off: boolean) => mcp.setOffIn(project, name, off))
  ipcMain.handle('mcp:addGlobal', (_e, id: string) => {
    const name = mcp.addGlobalFromCatalogue(app.getPath('userData'), String(id ?? ''))
    if (name) toAllWindows('mcp:changed')
    return name
  })
  ipcMain.handle('mcp:removeGlobal', (_e, name: string) => {
    const all = mcp.readGlobal(app.getPath('userData')).servers
    mcp.writeGlobal(app.getPath('userData'), Object.fromEntries(Object.entries(all).filter(([n]) => n !== name)))
    toAllWindows('mcp:changed')
  })
  /**
   * A session's `mcp_*` tool (src/mcp/server.mjs), done here (main/mcpTools.ts): the files written, the server tried
   * with the project's secrets, and the calling session given the change live when it runs in this Jarvis.
   */
  const answerMcpTool = async (note: string): Promise<{ text: string; isError: boolean }> => {
    let q: { op?: string; args?: Record<string, unknown>; project?: string; session?: string; folder?: string } = {}
    try {
      q = JSON.parse(note)
    } catch {
      return { text: 'Malformed request.', isError: true }
    }
    const project = q.project ?? ''
    const key = chat.keyOfSession(q.session ?? '')
    let started: Record<string, unknown> = {}
    try {
      started = key ? chat.mcpServersNow(key) : (JSON.parse(readFileSync(join(draft.folderOf(q.folder ?? ''), 'mcp.json'), 'utf8')).mcpServers ?? {})
    } catch {
      /* no file: only the jarvis server is Jarvis's */
    }
    const out = await runMcpTool(String(q.op ?? ''), q.args ?? {}, {
      project,
      dataDir: app.getPath('userData'),
      started,
      env: () => ({ ...process.env, ...projectSecrets(project) }),
      check: (name, s, force) => checkedServer(project, name, s, force),
      applyLive: key ? (servers) => chat.setMcpServers(key, servers) : null,
    })
    if (q.op !== 'mcp_list' && q.op !== 'mcp_check') toAllWindows('mcp:changed')
    return out
  }
  // Whether a variable reaches the project's sessions — its secrets, or the machine's environment.
  // Never its value.
  ipcMain.handle('mcp:envHas', (_e, names: string[], project = '') => {
    const own = projectSecrets(project)
    return Object.fromEntries(names.map((n) => [n, !!own[n] || !!process.env[n]]))
  })

  // ── A Jarvis session ─────────────────────────────────────────────────────
  /** What a Jarvis session is given. */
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
  }

  /**
   * Jarvis, prepared (main/jarvis.ts): the one way a discussion, a ticket and the setup
   * are set up, with the same rights and tools. What differs is passed in: where it works, what it
   * is attached to, and what it's told first.
   */

  const jarvisSpec = (d: JarvisLaunch): chat.ChatSpec => {
    // Its designs: Framelink for their accounts, and which server reads which file.
    const figma = figmaForSession(projectDesigns(d.project))
    const hasFoundation = foundationOf(d.cwd).foundation !== null
    return {
      cwd: d.cwd,
      session: d.session,
      resuming: d.resuming,
      role: [jarvisRole({ projectName: d.projectName, job: d.job, hasFoundation, language: setting('language', 'French'), map: jarvisMap() ?? undefined }), subProjectsRole(scopesOf(d.project)), reposRole(d.project, projectRepos(d.project)), figma.note]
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
        {
          phase: d.job.kind, session: d.session, server: mcpServerPath(), dbPath: process.env['ATELIER_BASE'] ?? '', project: d.project, worktrees: worktreesRoot(),
          // Jarvis's list for every project, minus those this project turned off (main/mcp.ts).
          globals: mcp.readGlobal(app.getPath('userData')).servers, off: mcp.offIn(d.project),
        },
        { ...figma.servers, ...browserServer(d.folderId, { project: d.project, session: d.session }) },
      ),
      // Our skills, loaded explicitly: the project's settings don't see them.
      plugin: pluginDir(),
      // Every session sees the project's other repositories, as a dev with both open.
      addDirs: [draft.folderOf(d.folderId), ...projectRepos(d.project)],
      // A card question must BLOCK the session until answered (SESSION_ENV). The Figma tokens
      // and the project's secrets go to this process's environment, and only there.
      env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(d.project) },
      mask: secretMask(d.project),
    }
  }

  /**
   * Launch Jarvis in the chat (main/chat.ts): the same session, its messages streamed to the
   * screen. Its first message, if any, goes at once.
   */
  const chatJarvis = (key: string, d: JarvisLaunch & { onExit: () => void }): void => {
    chat.open(
      key,
      jarvisSpec(d),
      (r) => {
        toAllWindows('chat:record', key, r)
        // A discussion or a mission's brain: its topic on the phone too (main/telegram.ts).
        if (key.endsWith(':discussion')) phone.onRecord(key, r)
      },
      d.onExit,
    )
    if (d.prompt) chat.send(key, d.prompt)
  }

  // ── A project's own sessions: the discussion, the setup ─────────────────

  /** A live project session's Claude session, by its key. */
  const projectSessions = new Map<string, string>()
  /** The discussion on screen for a project: the one "New discussion" replaces, the others going on. */
  const onScreenDiscussion = (slug: string): string => savedConversation(PROJECT_SESSION_FOLDER_ID('discussion', slug))
  const showDiscussion = (slug: string, session: string): void => {
    const folder = PROJECT_SESSION_FOLDER_ID('discussion', slug)
    draft.create(folder)
    writeFileSync(conversationFile(folder), session)
  }

  /**
   * Open a project's discussion or setup, or hand back the one already
   * running. The discussion works in the project folder with full rights, and creates tickets when told; the
   * setup writes the foundation with you, in its own worktree on `jarvis/setup`.
   */
  /** A setup asked as a revision: the foundation exists, the AI rereads each piece against today's code. */
  const revisions = new Set<string>()
  /** A setup whose session stopped mid-way: the step it had declared, where the next one takes over. */
  const resumeAt = new Map<string, { flow: string; step: string }>()

  const startProjectSession = async (
    project: string,
    kind: ProjectSessionKind,
    revision = false,
    /** the discussion's message, from the chat: its first words, or the next ones */
    message = '',
    /** a discussion named by its session (the phone writing to it), not the one on screen */
    own = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => {
    if (revision) revisions.add(project)
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    // A discussion: the one on screen for this project, its own key; the setup: one per project.
    const onScreen = kind === 'discussion' ? own || onScreenDiscussion(p.slug) : ''
    const key = kind === 'discussion' ? (onScreen ? DISCUSSION_KEY(p.slug, onScreen) : '') : PROJECT_SESSION_KEY(kind, p.slug)
    if (key && sessions.alive().includes(key)) {
      if (message.trim()) sessions.send(key, message)
      return { ok: true, reason: '', key }
    }
    // A second call while the first is still preparing (the screen mounts twice
    // in development) waits for it instead of creating the worktree again.
    const starting = `${kind}:${p.slug}${own ? `:${own}` : ''}`
    const pending = startingSessions.get(starting)
    if (pending) return pending
    const start = openProjectSession(p, project, kind, message, own)
    startingSessions.set(starting, start)
    return start.finally(() => startingSessions.delete(starting))
  }

  const startingSessions = new Map<string, Promise<{ ok: boolean; reason: string; key: string }>>()

  const openProjectSession = async (
    p: { slug: string; name: string },
    project: string,
    kind: ProjectSessionKind,
    message = '',
    own = '',
  ): Promise<{ ok: boolean; reason: string; key: string }> => {
    // A discussion is a conversation that outlives Jarvis: the one on screen resumes where it was until
    // "New discussion" — or the one named (`own`). A setup under way too, as a mission does (Theo, 2026-11-03: « si je
    // redémarre Jarvis, c'est censé faire un resume ») — a revision starts fresh.
    const setupFolder = PROJECT_SESSION_FOLDER_ID('setup', p.slug)
    const underway = kind === 'setup' && !revisions.has(project) && !!sketchOf(projectSketch(project)).step
    const saved = kind === 'discussion' ? own || onScreenDiscussion(p.slug) : underway ? savedConversation(setupFolder) : ''
    const resuming = saved !== '' && transcript.transcriptExists(saved)
    const session = own || (resuming ? saved : randomUUID())
    // Each discussion its own folder and key, so the others go on; the setup, the project's.
    const folderId = kind === 'discussion' ? DISCUSSION_FOLDER_ID(p.slug, session) : PROJECT_SESSION_FOLDER_ID(kind, p.slug)
    const key = kind === 'discussion' ? DISCUSSION_KEY(p.slug, session) : PROJECT_SESSION_KEY(kind, p.slug)
    draft.create(folderId)
    // A request an earlier session of this folder left open can't be received any more.
    secrets.dropOrphanRequests(folderId, session)
    let cwd = project
    try {
      if (kind === 'setup') {
        cwd = join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup')
        await repo.setupWorktree(project, cwd, SETUP_BRANCH)
        // Where the setup stands. A setup that was under way resumes at the step it had declared (its pieces are
        // committed on its branch). Else — a revision included — it starts on the foundation's workflow, so the screen
        // draws its phases from the first instant; the session passes what doesn't apply (no code to read, nothing to build).
        const was = sketchOf(projectSketch(project))
        if (!revisions.has(project) && was.flow && was.step) { if (!resuming) resumeAt.set(project, was) }
        else setProjectSketch(project, JSON.stringify({ flow: 'foundation' }))
        // Its conversation kept, to be resumed after a restart.
        writeFileSync(conversationFile(setupFolder), session)
      }
      // A project just added was never opened in Claude Code: without this it
      // would stop on "do you trust this folder?", out of sight of the chat.
      trustFolder(cwd)
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e), key: '' }
    }
    projectSessions.set(key, session)
    if (kind === 'discussion') {
      // Named from elsewhere, it doesn't take the screen's place.
      if (!own) showDiscussion(p.slug, session)
      // A resumed one may predate the history: recorded too (once).
      recordDiscussion(session, project)
    }
    const resumed = kind === 'setup' ? resumeAt.get(project) : undefined
    resumeAt.delete(project)
    // Any conversation Jarvis quit under in the middle of its work — a discussion, a mission's brain, a setup — hears it
    // when it resumes, and goes on: its question asked again, its cut command checked.
    const cut = resuming && !message.trim() && transcript.cutMidTurn(session)
    const kickoff =
      kind === 'setup' && revisions.delete(project)
        ? revisionKickoff(foundationOf(project).foundation?.version ?? 1, FOUNDATION_VERSION)
        : cut
          ? restartKickoff()
          : resumed
            ? setupResumeKickoff(resumed.flow, resumed.step)
          : message.trim() || jarvisKickoff({ kind })
    // Its environment is fixed from now on: the secrets given later reach it through this file.
    const closeSecretsFile = secretsFiles.open(folderId, project)
    const ended = (): void => {
      // A session ends after a short while: by then another one may hold the key.
      if (projectSessions.get(key) === session) projectSessions.delete(key)
      draft.clearAsks(folderId, session)
      closeSecretsFile()
    }
    const launch = { job: { kind }, folderId, cwd, project, projectName: p.name, session, resuming, prompt: kickoff }
    try {
      chatJarvis(key, { ...launch, onExit: ended })
      return { ok: true, reason: '', key }
    } catch (e) {
      closeSecretsFile()
      return { ok: false, reason: e instanceof Error ? e.message : String(e), key: '' }
    }
  }

  ipcMain.handle('projectSession:start', (_e, project: string, kind: ProjectSessionKind, revision = false, message = '') =>
    startProjectSession(project, kind, revision, message),
  )

  /** "New discussion": the next one starts fresh; the one on screen until now goes on, a mission's brain included. */
  ipcMain.handle('discussion:new', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    rmSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), { force: true })
  })

  /**
   * The discussions' history, every project: each conversation, its title
   * (Claude Code's own, or the first words), when it last moved, and what it
   * does right now — works, or asks you something. One that nobody spoke in is
   * left out.
   */
  /** What a discussion does right now, each its own: at work, waiting on a question it left, or nothing. */
  const discussionState = (slug: string, session: string, live = new Set(sessions.alive())): DiscussionState => {
    const key = DISCUSSION_KEY(slug, session)
    if (!live.has(key) || projectSessions.get(key) !== session) return ''
    if (pendingAsksOf(DISCUSSION_FOLDER_ID(slug, session)).length > 0) return 'asks'
    return chat.isOpen(key) && chat.isBusy(key) ? 'working' : ''
  }
  /** An agent at work and silent for a quarter of an hour or more carries how long: the journal says it in amber. */
  const withSilence = (session: string, runs: RunRow[]): RunRow[] => {
    const now = Date.now()
    return runs.map((r) => {
      if (r.ended_at) return r
      const quiet = now - (agentLastSeen(session, r.id) ?? Date.parse(r.started_at))
      return quiet >= SILENT_MS ? { ...r, silent_for: quiet } : r
    })
  }
  /** A project's missions for its grid, each with what its brain does right now. */
  ipcMain.handle('mission:list', (_e, project: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return []
    digestDiscussion(project)
    const live = new Set(sessions.alive())
    for (const m of missionsOf(project)) closeOrphans(m, live)
    return missionsOf(project).map((m) => ({ ...m, tickets: withFreshPrs(ticketsOfMission(m.id)), runs: withSilence(m.session, runsOfMission(m.id)), gates: gatesOfMission(m.id), state: discussionState(p.slug, m.session, live) }))
  })
  ipcMain.handle('discussion:list', () => {
    const live = new Set(sessions.alive())
    const out: { session: string; project: string; title: string; created_at: string; updated_at: string; state: DiscussionState; excerpt: string }[] = []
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
        // Kept while its transcript stays the same: the home asks every four seconds.
        title = r.title || discussionTitleOf(path)
        updated = statSync(path).mtime.toISOString()
      } catch {
        /* being written: next read */
      }
      if (!title) continue
      // Each discussion its own state: its session alive, a turn under way or a subagent in the background; a
      // question it left waits on you.
      const state = discussionState(p.slug, r.session, live)
      // Its last words under its title, read again only when its transcript moved; its project's secrets masked.
      const excerpt = transcript.lastWords(r.session, () => secretMask(r.project))
      out.push({ session: r.session, project: r.project, title, created_at: r.created_at, updated_at: updated, state, excerpt })
    }
    return out.sort((x, y) => y.updated_at.localeCompare(x.updated_at))
  })

  /** Open a discussion: on screen; still running, as it is — else it resumes. The others go on. */
  ipcMain.handle('discussion:open', async (_e, project: string, session: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    showDiscussion(p.slug, session)
    return startProjectSession(project, 'discussion')
  })
  /** One piece of a project's foundation, as text, for its tab: from the repo, or the setup's branch. */
  ipcMain.handle('foundation:file', (_e, project: string, file: string) => {
    if (!/^(\.jarvis\/[a-z-]+\.(md|yaml)|\.jarvis\/design\/[a-z0-9-]+\.md|AGENTS\.md)$/.test(file)) return null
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
  /** Each step of applying, told to the screen that asked as it goes (shared/applySteps.ts). */
  const stepsTo = (sender: WebContents, project: string) => (step: ApplyEvent): void => {
    if (!sender.isDestroyed()) sender.send('setup:step', project, step)
  }
  ipcMain.handle('setup:apply', (e, project: string) =>
    existsSync(setupDirOf(project))
      ? repo.applyBranch(setupDirOf(project), project, SETUP_BRANCH, tr('main.setupPrTitle'), sketchOf(projectSketch(project)).apply.base, stepsTo(e.sender, project))
      : { ok: false, reason: tr('main.unknownProject'), url: '' },
  )

  /**
   * A project's default branch against its remote, and bringing it up to date on the person's click (main/mainSync.ts;
   * Theo, 2026-11-18: the setup's PR merged on GitHub, his `main` behind, Jarvis still said « à appliquer »). Its
   * setup's branch says whether the PR is merged; the base, the one the setup declared, else the remote's.
   */
  const syncOpts = (project: string): { base?: string; setupBranch: string } => ({ base: sketchOf(projectSketch(project)).apply.base || undefined, setupBranch: SETUP_BRANCH })
  ipcMain.handle('main:sync', (_e, project: string, force = false) => mainSync(project, { ...syncOpts(project), force }))
  ipcMain.handle('main:update', (_e, project: string) => updateMain(project, syncOpts(project)))

  /**
   * What the conversation's result cards read (shared/prCard.ts): a PR as GitHub has it now, a commit's count of lines,
   * a page's icon and capture once Jarvis's browser has shown it — all reading only.
   */
  ipcMain.handle('card:pr', (_e, url: string, force = false) => prCard(url, force))
  ipcMain.handle('card:commit', (_e, cwd: string, sha: string) => commitStat(cwd, sha))
  ipcMain.handle('card:page', (_e, url: string) => pageLook(url))
  ipcMain.on('card:keepPage', (_e, id: number, url: string, icon: string) => void keepPage(id, url, icon))

  /**
   * One discussion by its own session, whatever is on screen (Theo, 2026-10-23: the desktop, a window per mission):
   * its key, its folder, whether it runs.
   */
  ipcMain.handle('discussion:read', (_e, project: string, session: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p || !session) return null
    const key = DISCUSSION_KEY(p.slug, session)
    return {
      key,
      folder: DISCUSSION_FOLDER_ID(p.slug, session),
      session: projectSessions.get(key) ?? '',
      alive: sessions.alive().includes(key),
      cwd: project,
    }
  })

  /** A project session: its key, its folder, and whether it runs. */
  ipcMain.handle('projectSession:read', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return null
    // A discussion: the one on screen, by its own key and folder.
    const onScreen = kind === 'discussion' ? onScreenDiscussion(p.slug) : ''
    const key = kind === 'discussion' ? (onScreen ? DISCUSSION_KEY(p.slug, onScreen) : '') : PROJECT_SESSION_KEY(kind, p.slug)
    return {
      key,
      folder: kind === 'discussion' ? (onScreen ? DISCUSSION_FOLDER_ID(p.slug, onScreen) : '') : PROJECT_SESSION_FOLDER_ID(kind, p.slug),
      session: projectSessions.get(key) ?? '',
      alive: sessions.alive().includes(key),
      cwd: kind === 'setup' ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : project,
    }
  })

  // ── The chat (main/chat.ts) ──────────────────────────────────────────────

  /** A chat's conversation so far, from its transcript, and whether a turn runs. */
  ipcMain.handle('chat:read', (_e, key: string, project: string, closed = '') => {
    // A closed session (a finished release) is still read: its conversation stays on disk.
    const session = chat.sessionOf(key) || String(closed)
    // With the transcript, what git counted at each turn's end (the base keeps it: a `jarvis` record `turn`).
    // And what was sent while it works and not read yet: the transcript has nothing of it until it's read.
    return { records: session ? [...chat.history(session, secretMask(project)), ...chat.turnRecords(session), ...chat.endedAgentRecords(session), ...chat.waitingOf(key), ...chat.elicitedOf(key), ...away.awayRecords(key)] : [], busy: chat.isBusy(key) }
  })
  // Written on the Mac while the conversation is on the phone (main/away.ts): it comes back here first.
  ipcMain.handle('chat:send', async (_e, key: string, text: string, images: { mediaType: string; data: string }[] = []) => {
    await away.comeBack(key)
    return chat.send(key, String(text ?? ''), images)
  })
  /** Continue a conversation on the phone, in the Claude app (main/away.ts), and take it back. */
  ipcMain.handle('chat:away', (_e, key: string, name: string) => away.goAway(key, String(name ?? '').slice(0, 80) || 'Jarvis', app.getPath('userData')))
  ipcMain.handle('chat:comeBack', (_e, key: string) => away.comeBack(key))
  ipcMain.handle('chat:stop', (_e, key: string) => chat.interrupt(key))
  // An MCP server's request a session waits on (shared/elicitation.ts): a card in its conversation, told as they change.
  chat.onElicitations(() => toAllWindows('chat:elicitations'))
  ipcMain.handle('chat:elicitations', () => chat.elicitationsNow())
  ipcMain.handle('chat:elicitationAnswer', (_e, id: number, action: ElicitAction, values: ElicitValues = {}) => chat.answerElicitation(Number(id), action, values ?? {}))
  ipcMain.handle('chat:model', (_e, key: string) => chat.modelOf(key))
  /** A device's capture for the message being written: those it can be taken of, then one taken (main/deviceShots.ts). */
  ipcMain.handle('deviceShot:list', () => shotDevices())
  ipcMain.handle('deviceShot:take', async (_e, d: ShotDevice): Promise<{ mediaType: string; data: string } | { error: string }> => {
    try {
      return await shoot(d, join(app.getPath('userData'), 'iphone-shot'))
    } catch (e) {
      return { error: String((e as Error)?.message ?? e).slice(0, 300) }
    }
  })
  ipcMain.handle('chat:commands', (_e, key: string) => chat.commandsOf(key))
  ipcMain.handle('chat:setModel', (_e, key: string, model: string, effort: Effort | '') => chat.setModel(key, model, effort))
  ipcMain.handle('chat:stopTask', (_e, key: string, taskId: string) => chat.stopTask(key, taskId))
  ipcMain.handle('chat:halt', async (_e, key: string) => {
    await away.comeBack(key)
    chat.halt(key)
  })
  ipcMain.handle('chat:background', (_e, key: string, toolUseId?: string) => chat.toBackground(key, toolUseId))
  /** The Claude session behind a chat, for what it consumed (empty before its first message). */
  ipcMain.handle('chat:session', (_e, key: string, closed = '') => chat.sessionOf(key) || String(closed))
  /** What a subagent of this chat did, from its own transcript: shown in its card as it goes. */
  ipcMain.handle('chat:agent', (_e, key: string, callId: string, project: string) => {
    const session = chat.sessionOf(key)
    return session ? chat.agentHistory(session, callId, secretMask(project)) : []
  })
  /**
   * The setup screen ("set-up, piece by piece"): what it shows, read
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
  /** The mission a discussion's session carries, as its brain declared it (mission_write); null for a plain discussion. */
  /** A mission whose brain no longer runs: its agents still marked running stopped with it — their end will never come. */
  const closeOrphans = (m: { project: string; session: string }, live = new Set(sessions.alive())): void => {
    const p = declaredProjects().find((x) => x.path === m.project)
    if (!p) return
    const key = DISCUSSION_KEY(p.slug, m.session)
    if (!(live.has(key) && projectSessions.get(key) === m.session)) stopOrphanRuns(m.session, new Date().toISOString())
  }
  /**
   * What the discussions' hooks dropped (an agent started or ended): digested before a mission is read — each
   * mission's own folder, and the project's shared one where discussions wrote before they had their own.
   */
  const digestDiscussion = (project: string): void => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    trailOf(draft.folderOf(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)))
    for (const m of missionsOf(project)) trailOf(draft.folderOf(DISCUSSION_FOLDER_ID(p.slug, m.session)))
  }
  /** Where a ticket is opened now: its mission's page, by the mission's project and brain session. */
  ipcMain.handle('mission:ofTicket', (_e, ticket: string) => {
    const m = ticket ? missionOfTicket(ticket) : null
    return m ? { project: m.project, session: m.session } : null
  })
  /** A mission's releases, as its release agent declared them (release_stages, release_record): what reached where. */
  ipcMain.handle('mission:releases', (_e, mission: string): MissionReleases | null => {
    const r = mission ? releasesOfMission(mission) : null
    return r ? { stages: r.stages, shipments: r.shipments, ...releaseCells(r.stages, r.shipments, r.tickets) } : null
  })
  /** A mission's gallery (shared/gallery.mjs): what the person or its brain kept from the conversation, the newest first. */
  ipcMain.handle('gallery:list', (_e, mission: string) => (mission ? galleryOf(mission) : []))
  /**
   * The person keeps a media from the conversation: a diagram or a chart by its source, a picture by its bytes, read
   * here from where the conversation showed it — a file, a data URL, a ticket's or a demo's picture, the web
   * (main/picture.ts). A file is read only from the folders the mission's conversation can show pictures from: its
   * project and worktrees, Jarvis's data folder where its sessions write, and the temporary folders agents drop
   * captures in. Any failure comes back as a refusal the screen says, never as a rejected call.
   */
  ipcMain.handle('gallery:keep', async (_e, k: { mission: string; kind: string; title: string; source?: string; src?: string }) => {
    try {
      if (k.kind !== 'image' || !k.src) return keepInGallery(k)
      const folders = [...missionFolders(k.mission), worktreesRoot(), app.getPath('userData'), tmpdir(), '/tmp']
      const bytes = await pictureAt(k.src, { folders, internal: (src) => net.fetch(src) })
      return keepInGallery({ ...k, image: { bytes, src: k.src } })
    } catch (e) {
      return { error: String((e as Error)?.message ?? e) }
    }
  })
  ipcMain.handle('gallery:drop', (_e, id: string) => dropFromGallery(id))
  /**
   * The person downloads a picture the conversation shows: its bytes read as for keeping it (main/picture.ts), from any
   * declared project rather than one mission's, then saved where the Mac's save dialog says, in Downloads first.
   */
  ipcMain.handle('picture:save', async (e, src: string, title: string) => {
    try {
      const folders = [...declaredProjects().map((p) => p.path), worktreesRoot(), app.getPath('userData'), tmpdir(), '/tmp']
      const bytes = await pictureAt(String(src), { folders, internal: (s) => net.fetch(s) })
      const to = await saveTo(e.sender, pictureName(String(src), String(title ?? ''), bytes))
      if (!to) return { canceled: true }
      writeFileSync(to, bytes)
      return { saved: to }
    } catch (err) {
      return { error: String((err as Error)?.message ?? err) }
    }
  })
  /**
   * A project's « À faire » (main/todos.ts): read, a line added, changed or removed by the person on its page; every window
   * told which project's list moved (`todos:changed`), as when a session notes one (todo_add, below).
   */
  ipcMain.handle('todos:list', (_e, project: string) => todos.list(project))
  const todoChanged = (t: TodoItem | null): TodoItem | null => {
    if (t) toAllWindows('todos:changed', t.project)
    return t
  }
  ipcMain.handle('todos:add', (_e, project: string, text: string) => todoChanged(todos.add(project, text)))
  ipcMain.handle('todos:update', (_e, id: number, change: { text?: string; done?: boolean }) => todoChanged(todos.update(id, change)))
  ipcMain.handle('todos:remove', (_e, id: number) => void todoChanged(todos.remove(id)))
  ipcMain.handle('mission:ofSession', (_e, session: string) => {
    const m = session ? missionOfSession(session) : null
    if (m) {
      digestDiscussion(m.project)
      closeOrphans(m)
    }
    if (!m) return null
    const slug = declaredProjects().find((p) => p.path === m.project)?.slug ?? ''
    return { ...m, tickets: withFreshPrs(ticketsOfMission(m.id)), runs: withSilence(m.session, runsOfMission(m.id)), gates: gatesOfMission(m.id), working: !!slug && discussionState(slug, m.session) === 'working' }
  })
  /**
   * The person ends a setup that reached its flow's last step and stopped there without saying it was over (a session
   * that forgot, or older than the rule): the same end as the session's own `done`, refused before that step.
   */
  ipcMain.handle('setupView:finish', (_e, project: string) => {
    const was = sketchOf(projectSketch(project))
    const dir = pluginDir()
    const load = (skill: string): string | null => {
      const f = dir && /^[a-z][a-z-]*$/.test(skill) ? join(dir, 'skills', skill, 'flow.yaml') : ''
      return f && existsSync(f) ? readFileSync(f, 'utf8') : null
    }
    if (checkDone(was.flow, was.step, load)) return false
    const raw = JSON.parse(projectSketch(project) || '{}') as Record<string, unknown>
    setProjectSketch(project, JSON.stringify({ ...raw, done: true }))
    return true
  })
  ipcMain.handle('setupView:sketch', (_e, project: string) => sketchOf(projectSketch(project)))
  /** A page of the right-hand panel in a window of its own, with the same storage as in the panel (its partition). */
  ipcMain.handle('panel:popOut', (_e, url: string, title: string, place: string) => {
    if (!/^https?:\/\//.test(url)) return
    const partition = `persist:apercu-${`discussion:${place}`.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)}`
    const w = new BrowserWindow({ width: 1440, height: 900, title, webPreferences: { partition, sandbox: true, contextIsolation: true } })
    // A server that doesn't answer (stopped, restarting) left the window white (Theo, 2026-11-10): said, with the
    // address, retried every 2 s until it answers, as the panel's page does — never a blank window.
    let retry: ReturnType<typeof setTimeout> | undefined
    w.webContents.on('did-fail-load', (_ev, code, desc, failed, mainFrame) => {
      if (!mainFrame || code === -3 || failed.startsWith('data:')) return
      void w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(popOutWaiting(url, desc))}`)
      clearTimeout(retry)
      retry = setTimeout(() => !w.isDestroyed() && void w.loadURL(url), 2000)
    })
    // Its own size, at 100 %: the panel shrinks a site by its zoom (shell/browser.tsx), which Chromium keeps per site.
    w.webContents.on('did-finish-load', () => w.webContents.setZoomFactor(1))
    w.on('closed', () => clearTimeout(retry))
    void w.loadURL(url).catch(() => undefined)
  })
  /** The design canvas (docs/design/canvas.md): what `.jarvis/design/` holds, drawn; a page as a picture; the token sheet as a file. */
  ipcMain.handle('design:canvas', (_e, project: string, deliverable: string, aspect?: number) => readCanvas(project, String(deliverable), typeof aspect === 'number' && aspect > 0.2 && aspect < 8 ? aspect : undefined))
  ipcMain.handle('design:index', (_e, project: string) => readDesignIndex(project))
  // A question's pictures (main/questionVisuals.ts): only a project Jarvis knows.
  ipcMain.handle('question:visuals', (_e, project: unknown, cwd: unknown, paths: unknown, canvas: unknown) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p || !Array.isArray(paths)) return null
    // The project, the session's folder when it is a worktree, and the project's worktrees: a mission's pictures are made there.
    const roots = [p.path, ...(typeof cwd === 'string' && cwd && cwd !== p.path && insideRoot(worktreesRoot(), cwd) ? [cwd] : []), join(worktreesRoot(), folderSlug(p.slug))]
    const asked = paths.filter((x): x is string => typeof x === 'string').slice(0, MAX_VISUALS)
    const named = canvas && typeof canvas === 'object' ? (canvas as { deliverable?: unknown; section?: unknown }) : undefined
    return questionVisuals(p.path, p.slug, roots, asked, named, { dir: join(app.getPath('userData'), 'question-pictures'), maxBytes: MAX_GALLERY_BYTES })
  })
  // The project's Figma files (its foundation's `figma:` entries), as Figma has them now, read with the person's token
  // for each (the account its link in the project names, as sessions do): never sent to the screen.
  ipcMain.handle('design:figma', async (_e, project: string) => {
    if (!declaredProjects().some((p) => p.path === project)) return null
    const links = projectFigmaFiles(project).filter((f) => !f.pending)
    const entries = links.map((f) => ({ name: f.name, url: f.link, note: f.note }))
    if (entries.length === 0) return null
    const figmaFetch: FigmaFetch = async (url, init) => {
      const r = await fetch(url, { headers: init.headers })
      return { status: r.status, json: () => r.json(), arrayBuffer: () => r.arrayBuffer() }
    }
    return readFigmaView(entries, { tokenFor: (file) => fileAccess(file, links, electronCipher), fetch: figmaFetch, data: app.getPath('userData') })
  })
  ipcMain.handle('design:snapshot', (_e, slug: string, f: Pick<CanvasFrame, 'file' | 'kind' | 'stamp' | 'width' | 'height'>) => snapshot(app.getPath('userData'), frameUrl(slug, f), f.width, f.height, f.kind === 'tokens' ? `${f.stamp}-sheet${SHEET_VERSION}` : f.stamp))
  ipcMain.handle('design:sheet', (_e, project: string, file: string) => sheetFile(project, file, app.getPath('userData')))
  ipcMain.handle('design:read', (_e, slug: string, file: string) => readDiagram(slug, file))
  ipcMain.handle('design:write', (_e, project: string, file: string, text: string) => writeDiagram(project, file, text))
  // Taking the design out (main/designExport.ts): an item saved or copied, a deliverable zipped, the logo's variants.
  initDesignExport()
  // The app's gallery (main/designGallery.ts): built and listed, an entry opened live in the Simulateur panel, the captures taken.
  initDesignGallery({
    data: app.getPath('userData'),
    tell: (s) => toAllWindows('design:gallery', s),
    show: (url, project) => toAllWindows('screen:open', { what: 'device', url, project }),
    script: () => {
      const dir = pluginDir()
      return dir && join(dir, 'skills', 'design', 'gallery.mjs')
    },
  })
  const known = (project: unknown): project is string => typeof project === 'string' && declaredProjects().some((p) => p.path === project)
  ipcMain.handle('design:galleryOpen', (_e, project: unknown, entry: unknown, mode: unknown) => known(project) && typeof entry === 'string' && openEntry(project, entry, mode))
  ipcMain.handle('design:galleryBuild', (_e, project: unknown) => known(project) && buildGallery(project))
  ipcMain.handle('design:galleryCapture', (_e, project: unknown, entry?: unknown) => known(project) && captureEntries(project, typeof entry === 'string' ? entry : undefined))
  ipcMain.handle('design:galleryStatus', (_e, project: unknown) => (known(project) ? galleryStatus(project) : null))
  /** A page of a project shown in the browser panel: its stamp, so the panel loads it again when it changes. */
  ipcMain.handle('file:stamp', (_e, path: string) => (typeof path === 'string' && declaredProjects().some((p) => path.startsWith(`${p.path}/`)) ? fileStamp(path) : ''))
  /** An image pasted into an answer (a capture, no file of its own): kept in Jarvis's folder, its path for the answer. */
  ipcMain.handle('answer:keepImage', (_e, data: string, mediaType: string) => {
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[mediaType]
    if (!ext || typeof data !== 'string' || data.length > 20_000_000) return null
    const dir = join(app.getPath('userData'), 'answers')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}.${ext}`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    return file
  })
  /** The setup's folder as an IDE shows it, from the disk: every file, its git mark, its time. */
  ipcMain.handle('setupView:files', async (_e, project: string) => {
    const dir = setupDirOf(project)
    return dir && existsSync(dir) ? repo.folderFiles(dir) : []
  })
  ipcMain.handle('setupView:say', (_e, project: string, text: string) => {
    const s = setupSessionOf(project)
    if (s?.alive && text.trim()) sessions.send(s.key, text.trim())
  })
  ipcMain.handle('projectSession:stop', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return
    // A discussion: the one on screen; the others go on.
    const onScreen = kind === 'discussion' ? onScreenDiscussion(p.slug) : ''
    sessions.close(kind === 'discussion' ? (onScreen ? DISCUSSION_KEY(p.slug, onScreen) : '') : PROJECT_SESSION_KEY(kind, p.slug))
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
    if (ok) await commitMemory(project, file, `docs(jarvis): memory corrected — ${file.replace(/\.md$/, '')}`)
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
    if (ok) await commitMemory(project, file, `docs(jarvis): memory removed — ${file.replace(/\.md$/, '')}`)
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
      const texts = ['guardrails.md', 'product.md', 'glossary.md', 'architecture.md', 'test-accounts.md', 'sign-in.md', 'release.md'].filter((f) =>
        existsSync(join(dir, '.jarvis', f)),
      )
      return { source, foundation, error, texts, agents: existsSync(join(dir, 'AGENTS.md')) }
    }
    return { source: null, foundation: null, error: '', texts: [], agents: existsSync(join(project, 'AGENTS.md')) }
  })

  // A session asked to open its project's setup screen, a device, a page, or to tell the person.
  setInterval(() => {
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
    // A session drives the person's iPhone (phone_start, phone_stop): Jarvis starts WDA on it and shows it live.
    for (const r of pendingScreenRequests('phone')) {
      markVerdictHandled(r.id)
      let q: { project?: string; session?: string } = {}
      try {
        q = JSON.parse(r.note)
      } catch {
        /* the defaults */
      }
      void startIphone(join(app.getPath('userData'), 'iphone'), setSetting).then((d) => {
        answerRequest(r.id, JSON.stringify(d))
        if (d.ok) toAllWindows('screen:open', { what: 'phone', url: d.viewer, project: q.project, session: q.session })
      })
    }
    for (const r of pendingScreenRequests('phone-stop')) {
      markVerdictHandled(r.id)
      stopIphone(setSetting)
      answerRequest(r.id, JSON.stringify({ ok: true }))
    }
    // A session puts something in front of the person (screen_open, preview outside a ticket).
    for (const r of pendingScreenRequests('open-screen')) {
      markVerdictHandled(r.id)
      try {
        const q = JSON.parse(r.note) as { what?: string; url?: string; session?: string }
        toAllWindows('screen:open', q)
        // Away from the Mac, the phone says there's a page to look at there.
        if (q.what === 'url' && q.url && q.session) phone.toMac(q.session, tr('telegram.mac.page', { url: q.url }))
      } catch {
        /* a malformed request opens nothing */
      }
    }
    // A session tells the person, wherever they are (notify): a click brings Jarvis back on it.
    // A session's mcp_list, mcp_add, mcp_check or mcp_remove: done here, answered on the row it waits on.
    for (const r of pendingScreenRequests('mcp')) {
      markVerdictHandled(r.id)
      void answerMcpTool(r.note).then((out) => answerRequest(r.id, JSON.stringify(out)))
    }
    // A session's mcp_login: a card in its conversation, answered when the person signs in or declines.
    for (const r of pendingScreenRequests('mcp-login')) {
      markVerdictHandled(r.id)
      let q: { name?: string; project?: string; session?: string; folder?: string } = {}
      try {
        q = JSON.parse(r.note)
      } catch {
        /* answered below as unknown */
      }
      const name = String(q.name ?? '')
      if (!logins.knows(q.project ?? '', name, chat.keyOfSession(q.session ?? ''))) {
        answerRequest(r.id, JSON.stringify({ status: 'failed', tools: [], message: `No server ${name} for this session: mcp_list names them.` }))
        continue
      }
      logins.ask({ id: r.id, project: q.project ?? '', folder: q.folder ?? '', session: q.session ?? '', name, created_at: new Date().toISOString() })
      toAllWindows('mcp:loginAsks')
    }
    // A session noted a line in its project's « À faire » (todo_add): its list and its count move on screen.
    for (const r of pendingScreenRequests('todos')) {
      markVerdictHandled(r.id)
      try {
        toAllWindows('todos:changed', String((JSON.parse(r.note) as { project?: string }).project ?? ''))
      } catch {
        /* a malformed request moves nothing */
      }
    }
    for (const r of pendingScreenRequests('notify')) {
      markVerdictHandled(r.id)
      try {
        const n = JSON.parse(r.note) as { title: string; body: string; project: string; session?: string }
        // The test instance never speaks through the Mac's notifications: one clicked would bring it in front.
        if (!Notification.isSupported() || process.env.ATELIER_BACKGROUND) continue
        const note = new Notification({ title: n.title, body: n.body })
        note.on('click', () => {
          const w = BrowserWindow.getAllWindows()[0]
          if (w) {
            if (w.isMinimized()) w.restore()
            w.focus()
          }
          // A mission's notification opens its page.
          const m = n.session ? missionOfSession(n.session) : null
          if (m) toAllWindows('screen:open', { what: 'mission', project: m.project, session: m.session })
        })
        note.show()
      } catch {
        /* a malformed request tells nothing */
      }
    }
  }, 1000)

  // ── Jarvis on the phone (main/telegram.ts) ──────────────────────────────

  /** The missions, and the discussions open in a chat: what gets a topic in the person's Telegram group. */
  const phoneConversations = (): telegram.Conversation[] => {
    const projects = declaredProjects()
    const out = new Map<string, telegram.Conversation>()
    for (const p of projects)
      for (const m of missionsOf(p.path)) {
        const key = DISCUSSION_KEY(p.slug, m.session)
        out.set(key, { key, session: m.session, project: p.path, projectName: p.name, title: m.title, mission: { number: m.number, status: m.status }, live: chat.isOpen(key) })
      }
    const recorded = new Map(discussionsAll().map((r) => [r.session, r]))
    for (const key of chat.keys()) {
      if (out.has(key) || !key.endsWith(':discussion')) continue
      const session = chat.sessionOf(key)
      const p = projects.find((x) => x.path === recorded.get(session)?.project)
      if (!p || DISCUSSION_KEY(p.slug, session) !== key) continue
      const path = transcript.transcriptPath(session)
      let title = ''
      try {
        title = recorded.get(session)?.title || (path ? discussionTitleOf(path) : '')
      } catch {
        /* not written yet */
      }
      out.set(key, { key, session, project: p.path, projectName: p.name, title, mission: null, live: true })
    }
    return [...out.values()]
  }

  /**
   * The person's words from the phone to a session, as the chat sends them: an answer in place of the question that
   * waits (shared/reply.ts), else a message — the session resumed first if it no longer runs.
   */
  const phoneSend = async (key: string, text: string): Promise<boolean> => {
    const c = phoneConversations().find((x) => x.key === key)
    const p = c && declaredProjects().find((x) => x.path === c.project)
    if (!c || !p) return false
    const folder = DISCUSSION_FOLDER_ID(p.slug, c.session)
    const ask = chat.isOpen(key) ? pendingAsksOf(folder)[0] : undefined
    if (ask) {
      draft.replyAsk(folder, ask.qid, wroteInstead(ask.questions, text))
      return true
    }
    if (chat.isOpen(key)) return chat.send(key, text)
    return (await startProjectSession(c.project, 'discussion', false, text, c.session)).ok
  }

  /** What waits for the person on the Mac: a secret a session asked for, a release behind their yes. */
  const macTodos = (): telegram.MacTodo[] => [
    ...secrets
      .pendingRequests()
      .filter((r) => r.session)
      .map((r) => ({ id: `secret:${r.id}`, session: r.session, text: tr('telegram.mac.secret', { name: r.name, why: r.why }) })),
    ...shipmentsWaitingPerson().map((x) => ({ id: `release:${x.id}`, session: x.session, text: tr('telegram.mac.release', { label: x.label, part: x.part }) })),
  ]

  const phone = telegram.createBridge({
    api: (token) => telegram.httpBotApi(token),
    store: {
      get: (k) => setting(k, ''),
      set: (k, v) => setSetting(k, v),
      topics: () => telegramTopics(),
      saveTopic: (x) => saveTelegramTopic(x),
      dropTopic: (k) => dropTelegramTopic(k),
      clearTopics: () => clearTelegramTopics(),
    },
    cipher: electronCipher,
    conversations: phoneConversations,
    send: phoneSend,
    mask: secretMask,
    macTodos,
    onStatus: (x) => toAllWindows('telegram:status', x),
    log: (line) => console.log(line),
  })
  phone.start()
  setInterval(() => void phone.tick(), 15_000)
  stopPhone = () => phone.stop()
  ipcMain.handle('telegram:status', () => phone.status())
  ipcMain.handle('telegram:setToken', (_e, token: string) => phone.setToken(String(token ?? '')))
  ipcMain.handle('telegram:setOn', (_e, on: boolean) => {
    phone.setOn(on === true)
    void phone.tick()
  })
  ipcMain.handle('telegram:unlink', () => phone.unlink())

  // ── A kept question's answer, back to its session (main/keptAnswers.ts) ──

  /**
   * The person answered a question a session asked without waiting: it goes to that session as a message — a
   * discussion or a mission's brain resumed if it stopped, as a typed message would; a setup only while it runs,
   * since it isn't resumed.
   */
  const deliverKept = async (folder: string, session: string, text: string): Promise<boolean> => {
    for (const p of declaredProjects()) {
      // Its own folder, or the project's shared one where discussions asked before they had their own.
      if (folder === DISCUSSION_FOLDER_ID(p.slug, session) || folder === PROJECT_SESSION_FOLDER_ID('discussion', p.slug))
        return (await startProjectSession(p.path, 'discussion', false, text, session)).ok
      if (folder === PROJECT_SESSION_FOLDER_ID('setup', p.slug)) {
        const key = PROJECT_SESSION_KEY('setup', p.slug)
        if (chat.isOpen(key) && chat.sessionOf(key) === session) return chat.send(key, text)
        console.log(`[atelier] kept answer from a finished setup, dropped: ${folder}`)
        return true
      }
    }
    return false
  }
  startKeptDelivery({
    folders: draft.folders,
    answered: draft.answeredKeptAsks,
    drop: draft.dropAsk,
    deliver: deliverKept,
    log: (line) => console.log(line),
  })

  // ── The sentinel: facts about a running mission, told to its brain (main/sentinel.ts) ──
  const sentinelMemory: SentinelMemory = new Map()
  setInterval(() => {
    try {
      sentinelTick(
        {
          missions: runningMissions,
          runs: runsOfMission,
          lastSeen: agentLastSeen,
          context: (session) => {
            const c = transcript.contextUsage(session)
            return c ? { used: c.baseline + c.conversation, window: c.windowSize } : null
          },
          // To the brain while it runs, as a message of Jarvis; a brain not running has no agent to be told of.
          tell: (session, text) => {
            const key = chat.keys().find((k) => chat.sessionOf(k) === session && chat.isRunning(k))
            return key ? chat.send(key, fromJarvis(text)) : false
          },
        },
        sentinelMemory,
      )
    } catch (e) {
      console.log('[atelier] sentinelle :', e instanceof Error ? e.message : String(e))
    }
  }, 20_000)

  // ── Updating Jarvis.app (the "local version") ───────────────────────────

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

  // ── Secrets (a project's secrets) ───────────────────────────────────────

  // A value seen in clear in a session's transcript: Claude Code keeps it on
  // disk, so the only remedy is a new value. Every 30 s, what the transcripts
  // of each project with secrets gained is read; a value found marks its
  // secret "to change" on the Secrets tab, and windows are told.
  const scanLeaks = makeScanner()
  setInterval(() => {
    for (const d of declaredProjects()) {
      if (Object.keys(projectSecrets(d.path)).length === 0 && secrets.envFileValues(d.path).length === 0) continue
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
  /**
   * A secret copied on a click (Theo, 2026-11-03: copy a token from one Jarvis to another): decrypted here, put on the
   * clipboard, never sent to the screen; the clipboard is emptied after a minute if it still holds it.
   */
  const copySecret = (value: string | null): boolean => {
    if (!value) return false
    clipboard.writeText(value)
    setTimeout(() => clipboard.readText() === value && clipboard.clear(), 60_000)
    return true
  }
  const scopeFrom = (scope: unknown): secrets.SecretScope => (scope === 'global' ? 'global' : 'project')
  ipcMain.handle('secrets:copy', (_e, scope: unknown, project: string, name: string) => copySecret(secrets.secretValue(electronCipher, scopeFrom(scope), project, name)))
  ipcMain.handle('figma:copyToken', (_e, id: number) => copySecret(decryptedFigmaToken(Number(id), electronCipher)))
  /** The vault's names for a project, its own and the global ones ('' : the global ones only, the Coffre); never a value. */
  ipcMain.handle('secrets:list', (_e, project: string) => secrets.secretsOf(String(project ?? '')))
  /** The names of the project's git-ignored `.env` files, by file: where the app's variables are, never what. */
  ipcMain.handle('secrets:envNames', (_e, project: string) => secrets.envSecretsOf(project))
  // Every change reaches the live sessions' `secrets.env` at once: a global secret, every live session's.
  const refreshed = <T,>(scope: secrets.SecretScope, project: string, out: T): T => (secretsFiles.refresh(scope, project), out)
  ipcMain.handle('secrets:set', (_e, scope: unknown, project: string, name: string, value: string) =>
    refreshed(scopeFrom(scope), project, secrets.setSecret(electronCipher, scopeFrom(scope), project, String(name ?? '').trim(), String(value ?? ''))),
  )
  ipcMain.handle('secrets:remove', (_e, scope: unknown, project: string, name: string) => refreshed(scopeFrom(scope), project, secrets.removeSecret(scopeFrom(scope), project, name)))
  /** A global secret switched off (or on again) for one project: that project's live sessions only. */
  ipcMain.handle('secrets:setOff', (_e, project: string, name: string, off: boolean) => refreshed('project', project, secrets.setGlobalOff(project, name, off === true)))
  // Each request says whether the project's own `.env` already holds the name (where, not what).
  ipcMain.handle('secrets:requests', () => secrets.pendingRequests().map((r) => ({ ...r, inEnv: secrets.envFilesHolding(r.project, r.name) })))
  /** Answer a session's request. Stored: the value goes to the vault, and to the live sessions' `secrets.env` it reaches. */
  ipcMain.handle('secrets:answer', (_e, id: number, value: string | null) => {
    const r = secrets.pendingRequests().find((x) => x.id === id)
    const out = secrets.answerRequest(electronCipher, id, value)
    if (out.ok && r && value !== null && !r.file) secretsFiles.refresh(r.scope, r.project)
    return out
  })
  /** Answered by a `.env` that already holds it: nothing copied, the session loads that file. */
  ipcMain.handle('secrets:answerFromEnv', (_e, id: number, file: string) => secrets.answerFromEnv(id, file))

  // ── The demo (decision 015) ─────────────────────────────────────────────

  /**
   * The AI demo whose agent died before it reported every step: it says so, rather than run forever.
   * An atelier restart lands here too: the agent died with the previous one.
   */
  const closeDeadDemo = (): void => {
    const d = demos.runningDemo()
    // A mission's ticket: its demo plays in a subagent of the brain, alive while a run is.
    if (!d || openRunOfTicketMission(d.ticket)) return
    if (Date.now() - Date.parse(d.started_at ?? '') < 15_000) return
    demos.closeDemo(d.id, 'blocked', tr('main.demo.stoppedEarly'))
  }

  // ── The working folders that can go (main/purge.ts) ──────────────────────

  /** The ticket folders in main, with no session on them, and the folders of missions done; still on disk. */
  const purgeableNow = (): Purgeable[] => {
    const live = new Set(sessions.alive())
    const missions = declaredProjects().flatMap((p) => missionsOf(p.path).map((m) => ({ ...m, busy: discussionState(p.slug, m.session, live) !== '' })))
    return [
      ...purgeableTickets(localTickets(), {
        shipped: new Set(shippedTickets()),
        busy: new Set(sessions.alive().map(termTicket)),
        exists: existsSync,
      }),
      ...purgeableMissions(missions, { busy: new Set(missions.filter((m) => m.busy).map((m) => m.session)), exists: existsSync }),
    ]
  }

  // A folder's size, measured once: `du` walks every file of it, node_modules included — not again at each look.
  const sizes = new Map<string, number>()
  const measured = async (path: string): Promise<number> => sizes.get(path) ?? sizes.set(path, await sizeOf(path)).get(path) ?? 0
  // Where deleted folders wait for their files to be erased, behind (main/worktrees.ts); what a quit left goes at start.
  const bin = (): string => join(worktreesRoot(), '.removing')
  repo.emptyBin(bin())

  /**
   * Folders that could go, told as a warning (Theo, 2026-10-14): a minute after starting, then every
   * six hours, if there are any — those of tickets merged by hand, or shipped before folders went
   * by themselves. A click opens the worktrees' list (Réglages › Dossiers), where they go.
   */
  const offerPurge = async (): Promise<void> => {
    const list = purgeableNow()
    if (list.length === 0) return
    let bytes = 0
    for (const x of list) bytes += await measured(x.path)
    // Under a few hundred megabytes, it isn't worth a warning.
    if (bytes >= 200 * 1024 ** 2) toAllWindows('purge:offer', { count: list.length, bytes })
  }
  setTimeout(() => void offerPurge(), 60_000)
  setInterval(() => void offerPurge(), 6 * 3600_000)
  // Only what can still go: a path the screen sends that no longer qualifies (its mission reopened) is left alone.
  // The Simulateur button: Jarvis starts the device itself, and stops it when it quits.
  ipcMain.handle('device:start', (_e, platform: 'ios' | 'android') => startDevice(platform === 'android' ? 'android' : 'ios'))

  setInterval(() => {
    closeDeadDemo()
    // A value a session created (secret_set): it waited sealed, it is encrypted for the vault now.
    for (const x of sealedSecrets.take()) {
      secrets.setSecret(electronCipher, x.scope, x.project, x.name, x.value)
      secretsFiles.refresh(x.scope, x.project)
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

  /**
   * A ticket's PRs' state and CI are reread from GitHub, but not on every poll: at most once a minute per PR,
   * in the background. A merged PR no longer changes. `gh` finds the PR by its link, whatever its repo.
   */
  const prStateReadAt = new Map<string, number>()
  /** A mission's tickets, their PRs read again from GitHub in the background (at most once a minute each). */
  const withFreshPrs = (l: TicketRow[]): TicketRow[] => {
    for (const t of l) refreshPrState(t)
    return l
  }
  const refreshPrState = (t: TicketRow): void => {
    for (const p of t.prs) {
      // A merged PR doesn't move any more: read once a launch while its checks aren't known yet, then left alone.
      if (p.state === 'MERGED' && (p.checks.length > 0 || prStateReadAt.has(p.url))) continue
      const lastRead = prStateReadAt.get(p.url) ?? 0
      if (Date.now() - lastRead < 60_000) continue
      prStateReadAt.set(p.url, Date.now())
      void readPr(t.worktree || t.project, p.url).then((r) => {
        if (r && (r.state !== p.state || r.ci !== p.ci || JSON.stringify(r.checks) !== JSON.stringify(p.checks))) setPrState(p.url, r.state, r.ci, r.checks)
      })
    }
  }

  /** When the project last shipped, by its release agent's records: "last shipped Oct 21" in its window's facts. */
  ipcMain.handle('project:lastShipment', (_e, project: string) => (project ? lastShipmentOf(project) : null))
  ipcMain.handle('project:overview', async (_e, project: string) => ({ ...(await repo.projectOverview(project)), delivery: deliveryOf(project) }))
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
  // The icon named by a path of the repo (`icon:` of its jarvis.yaml), checked here: the repo's files, images only.
  ipcMain.handle('project:iconSettings', (_e, project: string) => projectIcons.iconSettings(project))
  ipcMain.handle('project:previewIconPath', (_e, project: string, path: string) => projectIcons.previewIconPath(project, String(path ?? '')))
  ipcMain.handle('project:setIconPath', (_e, project: string, path: string) => {
    try {
      return { ok: true, reason: '', settings: projectIcons.setIconPath(project, String(path ?? '')) }
    } catch (e) {
      return { ok: false, reason: (e as Error).message, settings: projectIcons.iconSettings(project) }
    }
  })
  ipcMain.handle('project:removeIconPath', (_e, project: string) => {
    try {
      return { ok: true, reason: '', settings: projectIcons.removeIconPath(project) }
    } catch (e) {
      return { ok: false, reason: (e as Error).message, settings: projectIcons.iconSettings(project) }
    }
  })
  /** The Mac's dialog opened on the repo, images only; the file from the repo's root, or why it can't be. */
  ipcMain.handle('project:pickIconFile', async (e, project: string) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { defaultPath: project, properties: ['openFile'] as 'openFile'[], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico'] }] }
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (r.canceled || !r.filePaths[0]) return null
    const p = projectIcons.previewIconPath(project, r.filePaths[0])
    return p.ok ? { ok: true, path: p.icon.path, reason: '' } : { ok: false, path: '', reason: p.reason }
  })
  // A project's Figma files, and a ticket's Figma screen: the Figma tab opens
  // on it, and the agent reads it with the ticket.
  // The links live in the project's jarvis.yaml (main/figmaLinks.ts); the account that reads each, in Jarvis.
  ipcMain.handle('figma:project', (_e, project: string) => projectFigmaFiles(project))
  ipcMain.handle('figma:add', (_e, project: string, name: string, link: string, account?: number | null) =>
    addProjectFigmaFile(project, String(name ?? ''), String(link ?? ''), account ?? null),
  )
  ipcMain.handle('figma:remove', (_e, project: string, link: string) => removeProjectFigmaFile(project, String(link ?? '')))
  ipcMain.handle('figma:fileAccount', (_e, link: string, account: number | null) => chooseFigmaAccount(String(link ?? ''), account))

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

  /**
   * Every open session, for the task manager (2026-10-15: an overview of the running sessions): what it is, where it
   * leads, whether it works right now — an open session may only be waiting for the person.
   */
  const openSessions = (): import('../shared/types.js').OpenSession[] =>
    sessions.alive().flatMap((key): import('../shared/types.js').OpenSession[] => {
      const busy = chat.isOpen(key) && chat.isBusy(key)
      for (const p of declaredProjects()) {
        if (key === PROJECT_SESSION_KEY('setup', p.slug)) return [{ key, kind: 'setup', target: p.path, project: p.path, label: tr('footer.setupOf', { name: p.name }), busy }]
        if (key.startsWith(`${PROJECT_SESSION_FOLDER_ID('discussion', p.slug)}-`) && key.endsWith(':discussion'))
          return [{ key, kind: 'discussion', target: projectSessions.get(key) ?? '', project: p.path, label: tr('footer.discussionOf', { name: p.name }), busy }]
      }
      return []
    })

  // The Claude accounts, picked from the footer (main/claudeAccounts.ts): each with its plan's windows.
  // How the last login Jarvis ran ended, and why it didn't give what was asked (main/claudeAccounts.ts, `LoginProblem`).
  let loginEnded: boolean | null = null
  let loginProblem: accounts.LoginProblem | null = null
  ipcMain.handle('claude:accounts', async () => {
    const list = await accounts.listAccounts()
    const withPlans = await Promise.all(list.map(async (a) => ({ ...a, windows: a.loggedIn ? await planUsage(a.slug) : [] })))
    return { accounts: withPlans, login: { link: accounts.loginLink(), ended: loginEnded, problem: loginProblem }, lost: lostAccount() }
  })
  ipcMain.handle('claude:use', (_e, slug: string) => {
    accounts.useAccount(slug)
    // The plan of the account picked, read now: the gauge and the footers follow at once.
    void refreshPlan(accounts.activeAccount()).then(() => toAllWindows('plan:changed'))
  })
  /** The plan as last read, with why there may be nothing (main/planUsage.ts): cheap, the reading is kept. */
  ipcMain.handle('plan:read', () => planReading())
  ipcMain.handle('claude:add', () => {
    loginEnded = null
    loginProblem = null
    accounts.addAccount((ok, problem) => {
      loginEnded = ok
      loginProblem = problem
    })
  })
  // Claude refused the account (main/claudeLogin.ts): which one, and logging it back in where it is.
  onLoginChange(() => toAllWindows('claude:login'))
  ipcMain.handle('claude:lost', () => {
    const slug = lostAccount()
    return slug === null ? null : { slug, label: accounts.knownStatus(slug).label }
  })
  // An account logged back in where it is: the one asked for (Settings), else the one Claude refused (Jarvis down).
  ipcMain.handle('claude:reconnect', (_e, asked?: string) => {
    const slug = asked ?? lostAccount()
    if (slug === null) return
    loginEnded = null
    loginProblem = null
    accounts.reconnect(slug, (ok, problem) => {
      loginEnded = ok
      loginProblem = problem
      if (!ok) return
      if (lostAccount() === slug) markFound()
      void refreshPlan(slug).then(() => toAllWindows('plan:changed'))
    })
  })
  ipcMain.handle('claude:code', (_e, code: string) => accounts.loginCode(code))
  ipcMain.handle('claude:cancel', () => accounts.cancelLogin())
  ipcMain.handle('claude:remove', (_e, slug: string) => accounts.removeAccount(slug))
  ipcMain.handle('spotify:state', () => spotifyState())
  ipcMain.handle('spotify:command', (_e, c: 'playpause' | 'next' | 'previous') => spotifyCommand(c))
  ipcMain.handle('spotify:open', () => spotifyOpen())

  /**
   * The task manager (2026-10-23: an old-style task manager showing the RAM used, with
   * a detail per mission): every open conversation with the memory of its own Claude process (found by its session
   * id on its command line, its children included), its tokens and cost, its agents at work; and what Jarvis itself
   * holds besides.
   */
  ipcMain.handle('tasks:read', () => {
    const rows: { pid: number; ppid: number; kb: number; cmd: string }[] = []
    try {
      for (const l of execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=,command='], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).split('\n')) {
        const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(l)
        if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), kb: Number(m[3]), cmd: m[4] })
      }
    } catch {
      /* no ps: no figures */
    }
    const kids = new Map<number, number[]>()
    for (const r of rows) kids.set(r.ppid, [...(kids.get(r.ppid) ?? []), r.pid])
    const byPid = new Map(rows.map((r) => [r.pid, r]))
    const tree = (pid: number, seen = new Set<number>()): number[] => {
      if (seen.has(pid)) return []
      seen.add(pid)
      return [pid, ...(kids.get(pid) ?? []).flatMap((k) => tree(k, seen))]
    }
    const mine = tree(process.pid)
    const counted = new Set<number>()
    const live = new Set(sessions.alive())
    const projects = declaredProjects()
    const out = openSessions()
      .filter((s) => s.kind === 'discussion' && s.target)
      .map((s) => {
        // Its own process: the one of Jarvis's tree whose command names its session, with its children.
        const root = mine.find((pid) => (byPid.get(pid)?.cmd ?? '').includes(s.target))
        const pids = root ? tree(root) : []
        for (const pid of pids) counted.add(pid)
        const bytes = pids.reduce((n, pid) => n + (byPid.get(pid)?.kb ?? 0) * 1024, 0)
        const m = missionOfSession(s.target)
        const p = projects.find((x) => x.path === s.project)
        return {
          key: s.key,
          session: s.target,
          project: s.project,
          projectName: p?.name ?? '',
          title: m?.title ?? '',
          mission: m?.id ?? '',
          busy: s.busy,
          state: p ? discussionState(p.slug, s.target, live) : '',
          bytes,
          tokens: transcript.consumption(s.target)?.total ?? 0,
          cost: transcript.contextUsage(s.target)?.cost ?? 0,
          agents: m ? runsOfMission(m.id).filter((r) => !r.ended_at).map((r) => ({ id: r.id, agent: r.agent, description: r.description, step: r.step, ticket: r.ticket, startedAt: r.started_at, parent: r.parent })) : [],
        }
      })
    const jarvisBytes = mine.filter((pid) => !counted.has(pid)).reduce((n, pid) => n + (byPid.get(pid)?.kb ?? 0) * 1024, 0)
    return { sessions: out, jarvisBytes, totalBytes: mine.reduce((n, pid) => n + (byPid.get(pid)?.kb ?? 0) * 1024, 0) }
  })
  // ── A channel deleted (a right click on a mission or a discussion, shell/channelMenu.tsx) ─────────────────
  /** What deleting it would lose: a mission's folder and what it holds that exists nowhere else. */
  ipcMain.handle('channel:risk', async (_e, project: string, session: string) => {
    const m = missionOfSession(session)
    if (!m || m.project !== project || !m.folder || !existsSync(m.folder)) return { folder: '', uncommitted: 0, localCommits: 0 }
    return { folder: m.folder, ...(await repo.folderRisk(m.folder)) }
  })
  /**
   * Delete it: its session stopped; a mission's folder freed (git refuses one holding uncommitted work unless `force`),
   * its branch kept — its commits live on —, then the mission out of every list; a discussion out of the list. Its
   * transcript stays where Claude keeps it.
   */
  ipcMain.handle('channel:delete', async (_e, project: string, session: string, force = false): Promise<{ ok: boolean; reason: string }> => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: 'unknown project' }
    const key = DISCUSSION_KEY(p.slug, session)
    if (sessions.alive().includes(key)) sessions.close(key)
    const m = missionOfSession(session)
    if (m && m.project === project) {
      if (m.folder && existsSync(m.folder)) {
        const freed = await repo.freeWorktree(project, m.folder, bin())
        const r = freed.ok ? freed : force ? await repo.removeWorktree(project, m.folder, true) : freed
        if (!r.ok) return r
      }
      deleteMission(m.id, new Date().toISOString())
    } else deleteDiscussion(session)
    toAllWindows('favorites:changed')
    return { ok: true, reason: '' }
  })
  /** The conversations kept in the sidebar's « Favoris »: read, one marked or no longer, every window told. */
  ipcMain.handle('favorites:list', () => favoritesAll())
  ipcMain.handle('favorites:set', (_e, session: string, on: boolean) => {
    setFavorite(String(session), !!on)
    toAllWindows('favorites:changed')
  })
  /** A discussion renamed by the person (its right click): the same rule as its session's conversation_title. */
  ipcMain.handle('channel:rename', (_e, project: string, session: string, title: string): { ok: boolean; reason: string } => {
    const others = discussionsAll()
      .filter((r) => r.project === project && r.session !== session && !missionOfSession(r.session))
      .map((r) => {
        const path = transcript.transcriptPath(r.session)
        try {
          return r.title || (path ? discussionTitleOf(path) : '')
        } catch {
          return ''
        }
      })
      .filter(Boolean)
    const r = checkDiscussionTitle(title, others)
    if (r.error) return { ok: false, reason: tr(`channelMenu.rename.${r.error}`, { name: r.twin ?? '' }) }
    setDiscussionTitle(session, r.title)
    return { ok: true, reason: '' }
  })
  /** End a conversation's task: its session stops (its transcript stays; it resumes when reopened). */
  ipcMain.handle('tasks:end', (_e, key: string) => {
    if (key && sessions.alive().includes(key)) sessions.close(key)
  })

  /**
   * The home page (shared/home.ts): every project's work in one read — tickets with their weight,
   * what waits on you, discussions, the last fortnight's activity.
   */
  ipcMain.handle('home:read', (): HomeData => {
    const aliveKeys = new Set(sessions.alive())
    const shipped = new Set(shippedTickets())
    const projects = declaredProjects()
    const nameOf = (path: string): string => projects.find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path
    const usageTotal = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
    const sessionsRead: string[] = []
    // Each session's project, for its tokens by project.
    const projectOfSession = new Map<string, string>()
    const tickets: HomeTicket[] = localTickets().map((t) => {
      // A ticket from before missions had its own session: what it weighed stays readable.
      const s = sessionFor(t.id, TICKET)
      if (s) {
        sessionsRead.push(s.id)
        projectOfSession.set(s.id, t.project)
      }
      // Where it stands is what its mission says (mission_ticket).
      const board: BoardState = asksUser(t, t.mission ? gatesOfMission(t.mission) : 0) ? 'waitingOnYou' : t.status === 'running' ? 'inProgress' : 'todo'
      const use = s ? transcript.consumption(s.id) : null
      const ctx = s ? transcript.contextUsage(s.id) : null
      return {
        id: t.id,
        number: t.number,
        title: t.title,
        type: t.type,
        project: t.project,
        projectName: nameOf(t.project),
        board,
        shipped: shipped.has(t.id),
        // A shipped ticket's last change is its mission marking it shipped.
        shippedAt: shipped.has(t.id) ? t.updated_at : null,
        createdAt: t.created_at,
        lifeNote: t.life_note ?? '',
        tokens: use?.total ?? 0,
        subagentTokens: use ? usageTotal(use.subagents) : 0,
        cost: ctx?.cost ?? 0,
      }
    })
    // Every project's missions, each with its brain's state (Theo, 2026-10-22: the home page on missions).
    const missions: HomeMission[] = []
    const waiting: HomeData['waiting'] = []
    for (const p of projects)
      for (const m of missionsOf(p.path)) {
        const tickets = ticketsOfMission(m.id).filter((x) => x.status !== 'dropped')
        const at = tickets.find((x) => x.status === 'running' || x.status === 'waiting')
        const state = discussionState(p.slug, m.session, aliveKeys)
        missions.push({
          id: m.id,
          project: p.path,
          projectName: p.name,
          session: m.session,
          title: m.title,
          status: m.status as HomeMission['status'],
          shipped: tickets.filter((x) => x.status === 'shipped').length,
          total: tickets.length,
          current: at?.title ?? '',
          step: at?.step ?? '',
          state,
          tokens: transcript.consumption(m.session)?.total ?? 0,
          cost: transcript.contextUsage(m.session)?.cost ?? 0,
        })
        // Paused, the person said stop: nothing of it waits on them until they say go again (2026-11-12: a demo kept a badge).
        if (m.status === 'paused') continue
        const base = { mission: m.id, project: p.path, session: m.session, label: m.title, projectName: p.name }
        // Its brain asks you, or one of its tickets waits on you: what for, as the brain said it.
        if (state === 'asks') waiting.push({ ...base, kind: 'question', detail: '', asks: pendingAsksOf(DISCUSSION_FOLDER_ID(p.slug, m.session)).map((x) => x.qid).join(',') })
        // The ticket by its number in the mission ('#3'), the mission's title already heading the card.
        const all = { tickets: ticketsOfMission(m.id) }
        // Only what really asks (shared/asks.ts): a release held for the mission's end waits on no one.
        const gates = gatesOfMission(m.id)
        // Each ask once: the same words on several tickets are one thing to answer (shared/asks.ts).
        for (const g of asksOf({ tickets, gates }))
          waiting.push({ ...base, kind: g.kind === 'test' ? 'demo' : g.kind === 'release' ? 'release' : 'question', detail: [g.tickets.map((x) => missionTicketTag(all, x.id)).filter(Boolean).join(', '), g.text || g.tickets[0].title].filter(Boolean).join(' · ') })
        // A shipment waiting on your yes (release_record), unless the brain's question already carries it: where it
        // goes, as release.md names it (2026-10-22: the home said nothing was waiting while a yes was awaited).
        if (state !== 'asks') {
          const r = releasesOfMission(m.id)
          const settled = new Set(tickets.filter((y) => y.status === 'shipped').map((y) => y.id))
          const gone = new Set(ticketsOfMission(m.id).filter((y) => y.status === 'dropped').map((y) => y.id))
          for (const x of awaitingShipments(r?.shipments ?? [], (id) => settled.has(id) || gone.has(id)))
            waiting.push({ ...base, kind: 'release', detail: tr('home.releaseWaits', { stage: r!.stages.find((y) => y.part === x.part && y.key === x.stage)?.label ?? x.stage, part: x.part }) })
        }
      }
    missions.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
    const discussions: HomeData['discussions'] = []
    for (const r of discussionsAll()) {
      const p = projects.find((x) => x.path === r.project)
      const path = transcript.transcriptPath(r.session)
      if (!p || !path) continue
      sessionsRead.push(r.session)
      projectOfSession.set(r.session, p.path)
      // A mission is listed with the missions: one place each.
      if (missionOfSession(r.session)) continue
      let title = ''
      let updated = r.created_at
      try {
        // Kept while its transcript stays the same: the home asks every four seconds.
        title = r.title || discussionTitleOf(path)
        updated = statSync(path).mtime.toISOString()
      } catch {
        /* unreadable: its first date */
      }
      discussions.push({ session: r.session, project: p.path, projectName: p.name, title, updatedAt: updated, alive: aliveKeys.has(DISCUSSION_KEY(p.slug, r.session)) })
    }
    discussions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    const since = new Date(Date.now() - 14 * 24 * 3600_000)
    since.setHours(0, 0, 0, 0)
    const read = sessionsRead.map((x) => transcript.transcriptPath(x)).filter((x): x is string => !!x)
    const activity = activityOfFiles(read, since)
    const tokens = tokensOfFiles(read, since)
    const projectTokens: Record<string, number> = {}
    for (const p of projects) {
      const files = sessionsRead.filter((x) => projectOfSession.get(x) === p.path).map((x) => transcript.transcriptPath(x)).filter((x): x is string => !!x)
      projectTokens[p.path] = Object.values(tokensOfFiles(files, since)).reduce((a, b) => a + b, 0)
    }
    return {
      tickets,
      missions,
      waiting,
      discussions: discussions.slice(0, 8),
      activity,
      tokens,
      projectTokens,
    }
  })

  /** What fills a session's window: the baseline, the conversation, the free space. */
  ipcMain.handle('session:context', (_e, session: string) =>
    session ? transcript.contextUsage(session) : null,
  )
  ipcMain.handle('session:usage', (_e, session: string) =>
    session ? transcript.consumption(session) : null,
  )


  ipcMain.handle('github:state', () => ghState())
  ipcMain.handle('github:owners', () => repo.githubOwners())
  ipcMain.handle('setup:publish', (e, project: string, owner: string, name: string, visibility: 'private' | 'public') =>
    existsSync(setupDirOf(project))
      ? repo.publishProject(setupDirOf(project), project, SETUP_BRANCH, owner, name, visibility, stepsTo(e.sender, project))
      : { ok: false, reason: tr('main.unknownProject'), url: '' },
  )
  ipcMain.handle('github:scopes', () => SCOPES)
  // The studio's catalogue, for the Catalogue page: read with the person's gh token, which stays here (main/catalogue.ts).
  ipcMain.handle('catalogue:apps', () => catalogueApps())
  ipcMain.handle('catalogue:analysis', (_e, id: number) => catalogueAnalysis(id))
  ipcMain.handle('github:login', (_e, token: string) => loginWithToken(token))
  // Signing in through the browser (main/githubLogin.ts). ATELIER_HANDS_OFF: a test Jarvis touches neither your browser
  // nor your clipboard.
  const handsOff = !!process.env['ATELIER_HANDS_OFF']
  const ghLoginHooks = {
    send: (v: GhLoginView): void => toAllWindows('github:webLogin', v),
    open: (url: string): void => void (handsOff || shell.openExternal(url)),
    copy: (code: string): void => void (handsOff || clipboard.writeText(code)),
  }
  ipcMain.handle('github:webLogin:start', () => startGhLogin(ghLoginHooks))
  ipcMain.handle('github:webLogin:cancel', () => cancelGhLogin(ghLoginHooks.send))
  ipcMain.handle('github:webLogin:state', () => ghLoginView())
  ipcMain.handle('github:webLogin:open', () => ghLoginHooks.open(ghLoginView().url))
  app.on('before-quit', () => cancelGhLogin(() => undefined))
  ipcMain.handle('github:repoLinks', (_e, slugs: string[]) => repoLinks(slugs))

  ipcMain.handle('open:editors', () => editors())
  ipcMain.on('open:revealInFinder', (_e, path: string) => reveal(path))
  // The file itself selected in its Finder window: dragged from there into a mail, a chat, an upload.
  ipcMain.on('open:showInFinder', (_e, path: unknown) => typeof path === 'string' && path.startsWith('/') && shell.showItemInFolder(path))
  /**
   * A file a message names (conversation/fileLinks.tsx): the first of the places it may be that is a file on the Mac,
   * `~` read as the home folder; '' when none is. Only whether it is there, never what it holds.
   */
  ipcMain.handle('file:locate', (_e, candidates: unknown) => {
    for (const c of Array.isArray(candidates) ? candidates.slice(0, 24) : []) {
      if (typeof c !== 'string' || !c) continue
      const full = c.startsWith('~/') ? join(homedir(), c.slice(2)) : c
      try {
        if (full.startsWith('/') && statSync(full).isFile()) return full
      } catch {
        /* not there */
      }
    }
    return ''
  })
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

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

/** Stops following the captures (its Spotlight query, the clipboard's script): on quit. */
let stopScreenshots = (): void => {}
/** Stops listening to Telegram: on quit. */
let stopPhone = (): void => {}

// A session left behind would keep consuming the quota.
app.on('before-quit', () => {
  gitWatcher.close()
  stopScreenshots()
  stopPhone()
  stopDevices()
  stopIphone(setSetting)
  stopIphoneScreen()
  // The chats' Claude Code processes go with Jarvis, and those on the phone; their conversations stay on disk.
  away.endAll()
  for (const key of chat.keys()) chat.close(key)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})


/** What a popped-out page shows while its server doesn't answer: the address, why, and that it retries (panel:popOut). */
function popOutWaiting(url: string, why: string): string {
  const esc = (x: string): string => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
  return `<!doctype html><meta charset="utf-8"><title>${esc(url)}</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#1c1c1e;color:#e5e5e7;font:14px -apple-system,system-ui,sans-serif"><div style="text-align:center;max-width:520px;padding:24px"><p style="font-size:16px;font-weight:600;margin:0 0 8px">${esc(tr('shell.panel.popOutDown'))}</p><p style="color:#a1a1a6;margin:0 0 4px;font-family:ui-monospace,monospace">${esc(url)}</p><p style="color:#6e6e73;margin:0 0 16px">${esc(why)} · ${esc(tr('shell.panel.popOutRetrying'))}</p><a href="${esc(url)}" style="color:#e5e5e7;border:1px solid #3a3a3c;border-radius:6px;padding:6px 12px;text-decoration:none">${esc(tr('shell.panel.popOutRetry'))}</a></div></body>`
}
