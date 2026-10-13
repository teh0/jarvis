import { app, shell, BrowserWindow, dialog, ipcMain, protocol } from 'electron'
import { join, extname, basename } from 'node:path'
import { readFileSync, mkdirSync, writeFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { trustFolder } from './trust.js'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { survey, trackedByGit } from './inventory.js'
import { catalogueForSessions, type McpContext, type McpServer } from '../shared/mcp.js'
import { t as tr } from '../shared/i18n/index.js'
import {
  record, declaredProjects, declareProject, forgetProject, setting, setSetting,
  setupOf, setSetupStep, finishSetup, scopeChoices, setScopeChoices, workflowChoice, setWorkflowChoice,
  putTicket, touchTicket, localTickets, deleteTicket, setTicketSession,
  setTicketWorktree, localTicket, amendments, writeBody,
  setRequest, takeRequest,
  previews, openPreview, closePreview,
  figmaFiles, addFigmaFile, removeFigmaFile, setTicketFigma, setTicketPR, setPRState,
  openSession, closeSession, sessionsOf, sessionFor, forgetSession, setTicketWorkflow, setTicketType,
  recordVerdict, recordStarted, recordDiscussion, discussionsAll, verdictsOf, markVerdictHandled, pendingScreenRequests,
  openCreation, creation, setCreationSession, abandonCreation, creationDecisions, keepDecision,
  setCreationState, saveCreationRun, setCreationStep, creationRun, setCreationTodo, recoverInterruptedCreations,
  setCreationProject, seedDecisions, addDecisions, setDecisionData, acceptDecision,
  setDriver, setLife, takePendingSecrets,
} from './db.js'
import { planOf } from '../shared/creationPlan.js'
import { execute, spawnRunner, declareCreated, createFirstTickets, type StepOutcome } from './creationRun.js'
import type { Ask, TicketInput, TicketPhase, TicketRow, SessionPhase } from '../shared/entities.js'
import { termTicket, termPhase, termKey, isShell, CLEANUP, WORKFLOW, DEMO, TICKET, isRouteStep, type RouteStep } from '../shared/entities.js'
import { nextAfter, planProgress, codeDone } from '../shared/chain.js'
import { chainOf, ticketRole, ticketSkillRole, skillMessages, stepMessage, demoMessage, runCommands } from './route.js'
import { foundationOf, commandsOf } from './foundation.js'
import { projectSessionRole, projectSessionKickoff } from './discussion.js'
import { setupState, skip as skipPiece } from './setupView.js'
import * as secrets from './secrets.js'
import { PIECES } from '../shared/setupPieces.js'
import {
  PROJECT_SESSION_FOLDER_ID,
  PROJECT_SESSION_KEY,
  SETUP_BRANCH,
  isProjectSessionKey,
  type ProjectSessionKind,
} from '../shared/discussion.js'
import { boardStateOf, withDemo, lifeBoardState, type BoardStatus } from '../shared/board.js'
import * as demos from './demo.js'
import * as releases from './release.js'
import { RELEASE_TERMINAL_KEY, RELEASE_FOLDER_ID, releaseIdFromKey, releaseName } from '../shared/release.js'
import {
  shouldQueue,
  stepDurations,
  demoFacts,
  demoOutcome,
  feedbackMessage,
  testResultMessage,
  nextDemo,
  demoProgress,
  queueRank,
  nextAfterDemo,
  PLACEHOLDER_SHEET,
  type DemoRow,
  type ProjectSheet,
  type DemoFacts,
} from '../shared/demo.js'
import { workflowSheets, workflowRole, workflowKickoff, documentsOf, summaryOf, type WorkflowSheet } from './workflowSheet.js'
import { repoSkills } from './repoSkills.js'
import { launchable, ticketWorkflow, type WorkflowChoice } from '../shared/workflows.js'
import { readWorkflow, type WorkflowDocs } from './journal.js'
import { captureDocuments } from './capture.js'
import { versions, latestVersion } from './documents.js'
import { openPr, readPr } from './pr.js'
import {
  prBody,
  detectConvention,
  extractLesson,
  extractRulings,
  extractTests,
  prTitle,
  type PrState,
} from '../shared/pr.js'
import { shortId } from '../shared/format.js'
import { importOldCopies } from './legacyCopies.js'
import * as thread from './thread.js'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { APP_NAME, adoptLegacyData, dataFolder, worktreesFolder } from './dataFolder.js'
import {
  figmaAccounts, addFigmaAccount, removeFigmaAccount, setFigmaFileAccount, setFigmaView, figmaAccountOfData,
} from './db.js'
import { addToken, checkToken, removeToken, sessionFigma, figmaNote } from './figmaAccounts.js'
import { electronCipher, nodeFetch, figmaPopups, displayState, signIn, signOut } from './figmaDisplay.js'
import { accountOfLink, figmaChoices, fileKeyOf, isFigmaLink, nodeIdOf } from '../shared/figma.js'

/**
 * What a session gets of Figma: one Framelink per account concerned that has
 * an MCP access (in its MCP file, the token as `${VAR}`), the tokens in the
 * `claude` process environment only, and the note saying which server reads
 * which file. `everyAccount`: the init, which reads the design as soon as a
 * link is attached, before Jarvis can know its account.
 */
function figmaForSession(
  files: { name: string; link: string; account: number | null }[],
  everyAccount = false,
): { servers: Record<string, unknown>; env: Record<string, string>; note: string } {
  const accounts = figmaAccounts()
  const wanted = everyAccount ? accounts.map((a) => a.id) : files.flatMap((f) => (f.account == null ? [] : [f.account]))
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
      ? // Jarvis.app: ~/.jarvis/data, where an older one's data moves on first launch.
        adoptLegacyData(app.getPath('appData'), dataFolder(homedir()))
      : dataFolder(homedir(), true),
)

/** The repo as a single path segment: "Les-Ignobles/basta" → "basta". */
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
  read, candidates, DEFAULT_ROOT, detectedScopes, addedScope, scopePath, slugOf, pickedFolder, initRepo, isMonorepo, folderTree,
  githubSlug,
} from './projects.js'
import { foundRows, keptScopes, choicesOf, subProjectsRole, type FoundRow, type ScopeChoice, type SetupStep } from '../shared/setup.js'
import type { Project, Scope } from '../shared/types.js'
import * as projectIcons from './projectIcon.js'
import { installedSkills } from './skills.js'
import { editors, reveal, openWith, openAtLine, copy } from './opener.js'
import { ghState, repoLinks, loginWithToken, SCOPES } from './github.js'
import * as draft from './draft.js'
import * as terminal from './terminal.js'
import * as mcp from './mcp.js'
import * as repo from './repo.js'
import * as transcript from './transcript.js'
import { maskable, redact, redactDeep } from '../shared/redact.js'
import { makeScanner, transcriptsUnder } from './leaks.js'
import { discussionTitle } from '../shared/discussionTitle.js'
import { cleanupRole, CLEANUP_KICKOFF } from './cleanup.js'
import { creationRole, importRole, workflowsNote, CREATION_ALLOWED_TOOLS, CREATION_DENIED_TOOLS } from './creation.js'
import {
  applyEdit, tokenVarsOf, creationIdFromKey, CREATION_FOLDER_ID, CREATION_KICKOFF, CREATION_TERMINAL_KEY, parseKey,
  type CreationMode, type CreationRow,
} from '../shared/creation.js'
import { IMPORT_KICKOFF, addedMessage, importedPartOf, keptMessage, partIdOf, partSeeds, seedImport } from '../shared/import.js'
import { addImportedProject, repoWrites } from './importProject.js'
import { isSheetPart, setStudioGuardrails } from '../shared/demo.js'
import { ingestConversation, newConversation, type ConversationState } from '../shared/conversation.js'
import { pluginDir, mcpServerPath } from './plugin.js'
import { adoptLoginPath } from './shellPath.js'
import * as update from './update.js'

/**
 * « Ce qu'on a trouvé »: what the detection sees now, corrected by the choices
 * made in the tunnel, plus the folders added by hand.
 */
const foundOf = (project: string): FoundRow[] => {
  const choices = scopeChoices(project)
  const added = choices.filter((c) => c.added).map((c) => addedScope(project, c.path))
  return foundRows(detectedScopes(project), choices, added)
}

/**
 * A declared project, read on disk, with its set-up. The choices made in the
 * tunnel drive its sub-projects; a project without choices keeps what the
 * detection sees.
 */
/** A declared project's sub-projects, the ones kept at « Ce qu'on a trouvé ». */
const scopesOf = (path: string): Scope[] => {
  const d = declaredProjects().find((x) => x.path === path)
  return (d && projectOf(d.path, d.slug)?.scopes) || []
}

const projectOf = (path: string, slug: string): Project | null => {
  const p = read(path, slug)
  if (!p) return null
  const scopes = scopeChoices(path).length > 0 ? keptScopes(foundOf(path)) : p.scopes
  return { ...p, scopes, monorepo: isMonorepo(scopes), setup: setupOf(path) }
}

/**
 * A ticket's workflow sheet: the one launched on it, otherwise the one asked
 * for at launch if its project checked it, otherwise its project's default
 * (« Les workflows »; a project without a choice: the repo's first). Sheets
 * live at the root of the atelier repo, next to the plugin, and so does their
 * frozen copy (`source`).
 */
const workflowSheetOf = (
  t: (Pick<TicketRow, 'workflow'> & Partial<Pick<TicketRow, 'project'>>) | null,
  requested?: string,
): WorkflowSheet | null => {
  const root = pluginDir()
  if (!root) return null
  const sheets = workflowSheets(root)
  const name = ticketWorkflow(
    sheets.map((f) => f.name),
    t?.project ? workflowChoice(t.project) : null,
    { launched: t?.workflow || undefined, requested },
  )
  return sheets.find((f) => f.name === name) ?? null
}

/**
 * The route's chain (chain.yaml), reread each time: an edit takes effect at
 * the next step. Null without a plugin, or if the file is broken (said once
 * in the log, rather than crashing the loop).
 */
const routeChain = (): ReturnType<typeof chainOf> => {
  try {
    return chainOf(pluginDir())
  } catch (e) {
    console.log('[atelier] chain.yaml :', e instanceof Error ? e.message : String(e))
    return null
  }
}

/** A ticket's latest route session (plan, implement or review): the one the board follows. */
const routeSessionOf = (id: string): ReturnType<typeof sessionsOf>[number] | null =>
  sessionsOf(id).filter((s) => isRouteStep(s.phase) || s.phase === TICKET).at(-1) ?? null

/** A ticket's verdicts without the « started » rows: what the steps handed back, and Jarvis's checks. */
const realVerdictsOf = (id: string): ReturnType<typeof verdictsOf> => verdictsOf(id).filter((v) => v.verdict !== 'started')

/**
 * Where a ticket's route stands: its session, the step in progress, the
 * terminal to talk to, and that step's verdict if it gave one. In a ticket
 * session (decision 021), the step is the last one Jarvis handed it; on the
 * old per-step sessions, it's the session's own phase.
 */
type RouteState = {
  session: ReturnType<typeof sessionsOf>[number]
  step: RouteStep
  key: string
  own: ReturnType<typeof verdictsOf>[number] | null
  /** the « started » row, in a ticket session */
  handedId: number
}
const routeStateOf = (id: string): RouteState | null => {
  const s = routeSessionOf(id)
  if (!s) return null
  const verdicts = verdictsOf(id)
  if (s.phase === TICKET) {
    const h = verdicts.filter((v) => v.verdict === 'started').at(-1)
    if (!h || !isRouteStep(h.step)) return null
    const own = verdicts.filter((v) => v.step === h.step && v.id > h.id && v.verdict !== 'started').at(-1) ?? null
    return { session: s, step: h.step, key: termKey(id, TICKET), own, handedId: h.id }
  }
  const step = s.phase as RouteStep
  return { session: s, step, key: termKey(id, step), own: verdicts.find((v) => v.session === s.id && v.step === step) ?? null, handedId: 0 }
}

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

/** When this atelier started: a step stopped before it was cut by the restart, not by a crash. */
const STARTED_AT = new Date().toISOString()

/** The workflows a ticket of the project can launch, the default first. */
const launchableOf = (project: string): string[] => {
  const root = pluginDir()
  return root ? launchable(workflowSheets(root).map((f) => f.name), workflowChoice(project)) : []
}

/** What a ticket's workflow wrote, and the progress read from it. */
const workflowReadingOf = (t: TicketRow): (WorkflowDocs & { name: string }) | null => {
  if (!t.workflow) return null
  const f = workflowSheetOf(t)
  if (!f) return null
  const s = sessionFor(t.id, WORKFLOW)
  return {
    name: f.name,
    ...readWorkflow({
      ticket: t.id,
      worktree: t.worktree,
      tabs: f.tabs,
      keep: f.keep,
      progress: f.progress,
      finished: s?.ended_at != null,
    }),
  }
}

/**
 * What a ticket's thread knows about it: its worktree, and what its sheet
 * brings (markers, documents). All optional: without a sheet, the thread comes
 * from Claude Code and is complete.
 */
const threadSettingsOf = (t: TicketRow): thread.ThreadSettings => {
  const f = t.workflow ? workflowSheetOf(t) : null
  return { root: t.worktree, markers: f?.markers ?? [], documents: f ? documentsOf(f) : [] }
}

/**
 * Stores in the database what a ticket's workflow wrote (see `capture.ts`).
 * An error here must never break the caller: the next capture will catch up.
 */
const captureWorkflowOf = (id: string): void => {
  try {
    const t = localTicket(id)
    const f = t?.workflow ? workflowSheetOf(t) : null
    if (t?.worktree && f) captureDocuments(id, t.worktree, f)
  } catch (e) {
    console.log('[atelier] capture de', id, ':', e instanceof Error ? e.message : String(e))
  }
}

/**
 * Where a terminal's bytes go. A session opened from the screen talks to it;
 * a session the atelier opens on its own — the demo, started from the queue —
 * talks to every window, and a ticket's screen reattaches when it opens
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
 * While a workflow session runs, the atelier watches the ticket's folder: the
 * write hook drops its markers there, and the end of a turn (`Stop`) removes
 * its own. Each pass triggers the capture — it only rereads what changed. This
 * runs in the main process, whether the ticket's screen is open or not.
 */
const captures = new Map<string, { close: () => void }>()

const watchCapture = (id: string): void => {
  if (captures.has(id)) return
  const w = draft.watch(id, () => {
    draft.takeWrites(id)
    captureWorkflowOf(id)
  })
  if (w) captures.set(id, w)
}

const finishCapture = (id: string): void => {
  captureWorkflowOf(id)
  draft.takeWrites(id)
  captures.get(id)?.close()
  captures.delete(id)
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
    // The workflow's last word: what it wrote before being stopped.
    if (termPhase(key) === WORKFLOW) finishCapture(ticket)
  }
  terminal.close(key)
}

/**
 * A ticket's board state and progress, read from facts (decision 010). A
 * ticket without a workflow session is to do, whatever its phase: the cleanup
 * prepares it, nobody is working on it.
 */
/**
 * A ticket carried by the jarvis:ticket skill: the board shows what the session declared with
 * ticket_state, and the test plan's progress once it's to test or the AI demo runs.
 */
const skillBoardStatus = (t: TicketRow, aliveKeys: Set<string>): BoardStatus => {
  const s = sessionFor(t.id, TICKET)
  const alive = aliveKeys.has(termKey(t.id, TICKET))
  const question = pendingAsksOf(t.id).length > 0
  const subagents = s && alive && s.ended_at === null ? thread.activeSubagents(s.id, threadSettingsOf(t)) : 0
  const latest = demos.demosOf(t.id).at(-1) ?? null
  const demo = latest
    ? demoFacts({ latest, steps: demos.demoStepsOf(latest.id), queueRank: null, shouldQueue: false, idle: false, previousSentBack: false })
    : null
  const plan = planProgress(t.plan?.trim() ? t.plan : (t.body ?? ''))
  const showDemo = demo && (demo.state === 'toTest' || demo.state === 'running') && t.life_state !== 'working'
  const progress = showDemo
    ? demoProgress(demo)
    : plan
      ? { stage: 'code' as const, done: plan.done, total: plan.total, label: tr('progress.codeOf', { done: plan.done, total: plan.total }) }
      : null
  return { state: s ? lifeBoardState(t.life_state ?? '', question) : 'todo', progress, subagents, demo }
}

/** New tickets are carried by the jarvis:ticket skill (decision 023), not chain.yaml: a setting, off by default. */
const skillDriverOn = (): boolean => setting('ticketDriver', process.env['ATELIER_TICKET_DRIVER'] ?? '') === 'skill'

const ticketBoardStatus = (
  t: TicketRow,
  aliveKeys: Set<string>,
): BoardStatus => {
  if (t.driver === 'skill') return skillBoardStatus(t, aliveKeys)
  const route = routeStateOf(t.id)
  if (route) return routeBoardStatus(t, route, aliveKeys)
  const s = sessionFor(t.id, WORKFLOW)
  if (!s) return { state: 'todo', progress: null, subagents: 0, demo: null }
  const alive = aliveKeys.has(termKey(t.id, WORKFLOW))
  const busy = alive && busySessionsOf(t.id).has(s.id)
  const reading = workflowReadingOf(t)
  const progress = reading?.progress ?? null
  const question = pendingAsksOf(t.id).length > 0
  // Read from a live session only: a dead session's subagents died with it.
  // Reading resumes where it left off.
  const subagents = alive && s.ended_at === null ? thread.activeSubagents(s.id, threadSettingsOf(t)) : 0
  const facts = {
    hasSession: true,
    ended: s.ended_at !== null,
    alive,
    busy,
    subagents,
    // Only asked of a live, idle session. The transcript covers sessions born
    // before the "seen" marker.
    started:
      !alive || busy || draft.hasResponded(t.id, s.id) || transcript.transcriptExists(s.id),
    question,
    workDone:
      progress?.stage === 'code' && progress.total > 0 && progress.done >= progress.total,
  }
  // Has the workflow finished? Same condition as "to review" before the demo,
  // minus the question: a question from the demo says nothing about the workflow.
  const workflowDone =
    boardStateOf({ ...facts, question: false }) === 'toReview' &&
    (s.ended_at === null || reading?.journal != null)
  const demo = demoFactsOf(t, s, workflowDone, aliveKeys)
  const state = boardStateOf({ ...facts, demo })
  return { state, progress: demoProgress(demo) ?? progress, subagents, demo }
}

/**
 * A route ticket's board state: read from its latest step's verdict. A verdict
 * leading to `wait` waits on you; to the demo, the code is done and the demo
 * decides; to another step, the AI is still at work (the loop launches it).
 * Without a verdict, the step is working — the loop relaunches it if it died.
 */
const routeBoardStatus = (
  t: TicketRow,
  r: RouteState,
  aliveKeys: Set<string>,
): BoardStatus => {
  const { session: s, step, own } = r
  const alive = aliveKeys.has(r.key)
  const verdicts = realVerdictsOf(t.id)
  const chain = routeChain()
  const next = own && chain ? nextAfter(chain, step, own.verdict, verdicts.filter((v) => isRouteStep(v.step))) : null
  const question = pendingAsksOf(t.id).length > 0
  const subagents = alive && s.ended_at === null ? thread.activeSubagents(s.id, threadSettingsOf(t)) : 0
  // Done for the demo only if accepted AFTER the last demo began: a review
  // accepted before a failed demo says nothing about the fix that follows.
  const done = codeDone(next, own?.at ?? '', demos.demosOf(t.id).at(-1) ?? null)
  // `verify` red twice after this step: the output is in the journal, it's on you.
  const last = verdicts.at(-1)
  const redCheck = own !== null && last?.step === 'verify' && last.verdict === 'failed' && last.id > own.id
  const base = question || redCheck
    ? 'waitingOnYou'
    : own === null
      ? 'inProgress'
      : next === 'wait'
        ? 'waitingOnYou'
        : done
          ? 'toReview'
          : 'inProgress'
  const first = sessionsOf(t.id).find((x) => isRouteStep(x.phase) || x.phase === TICKET) ?? s
  const demo = demoFactsOf(t, first, done && !question, aliveKeys)
  // The plan in its own place; older tickets have it in their body.
  const plan = planProgress(t.plan?.trim() ? t.plan : (t.body ?? ''))
  const progress =
    step === 'plan' && own === null
      ? { stage: 'plan' as const, done: 0, total: 0, label: tr('progress.plan') }
      : plan
        ? {
            stage: 'code' as const,
            done: plan.done,
            total: plan.total,
            label: step === 'review' ? tr('progress.review') : tr('progress.codeOf', { done: plan.done, total: plan.total }),
          }
        : null
  return { state: withDemo(base, question, demo), progress: demoProgress(demo) ?? progress, subagents, demo }
}

/**
 * What a ticket's demo tells its board state (decision 015). A ticket gets
 * its automatic demo if its workflow was born after the demo feature, or if it
 * already had one; older ones start it by hand.
 */
/**
 * The session running a demo: its own demo session, or the ticket session
 * whose subagent runs it (decision 021).
 */
const demoSessionOf = (d: DemoRow): ReturnType<typeof sessionsOf>[number] | null =>
  (d.session ? sessionsOf(d.ticket).find((x) => x.id === d.session) : undefined) ?? sessionFor(d.ticket, DEMO)

const demoFactsOf = (
  t: TicketRow,
  s: { id: string; started_at: string },
  workflowDone: boolean,
  aliveKeys: Set<string>,
): DemoFacts => {
  const allDemos = demos.demosOf(t.id)
  const latest = allDemos.at(-1) ?? null
  const eligible = latest !== null || s.started_at >= setting('demo_since', '9999')
  const demoSession = latest?.state === 'running' ? demoSessionOf(latest) : null
  const idle =
    demoSession !== null &&
    aliveKeys.has(termKey(t.id, demoSession.phase as SessionPhase)) &&
    !busySessionsOf(t.id).has(demoSession.id) &&
    // The ticket session hands its demo to a subagent and may wait on it idle.
    thread.activeSubagents(demoSession.id, threadSettingsOf(t)) === 0 &&
    draft.hasResponded(t.id, demoSession.id)
  return demoFacts({
    latest,
    steps: latest ? demos.demoStepsOf(latest.id) : [],
    queueRank: queueRank(demos.activeDemos(), t.id),
    shouldQueue: shouldQueue({ eligible, workflowDone, latest }) !== null,
    idle,
    previousSentBack: (allDemos.at(-2)?.feedback ?? '') !== '',
  })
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
    // The traffic lights are centered in a 44 px bar: (44 − 12) / 2 = 16.
    // Higher up, they touched the window's rounded corner and the system
    // clipped one — we don't stick them to the corner, we center them.
    trafficLightPosition: { x: 20, y: 16 },
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
      // Web previews: a third-party page runs in its own process, behind a
      // <webview> tag, with no access to our preload or to node.
      webviewTag: true,
    },
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())
  // A Figma tab's popups stay in its account's connection when they're
  // figma.com, open in the browser otherwise; other webviews keep none.
  mainWindow.webContents.on('did-attach-webview', (_e, wc) => figmaPopups(wc))
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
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

  electronApp.setAppUserModelId('studio.lesignobles.atelier')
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

  // Older tickets kept their content in Markdown files. We bring it back once,
  // at launch: the schema migration couldn't, it runs before the drafts folder
  // is known. A ticket whose body is already in the database is left alone.
  // What the atelier kept as copies on disk goes into the database, once.
  importOldCopies(draft.folderOf(''), (id) => workflowSheetOf(localTicket(id)))

  for (const t of localTickets()) {
    if (t.body.trim() !== '') continue
    const body = draft.read(t.id)
    if (body.trim() !== '') writeBody(t.id, body, t.title)
  }

  // The survey is read on demand: the truth is on disk, the database only
  // keeps its history.
  // What the user declared, reread from disk on every call.
  ipcMain.handle('projects:list', () =>
    declaredProjects()
      .map((d) => projectOf(d.path, d.slug))
      .filter((p) => p !== null),
  )

  // The pool: the repos that can be found, minus those already declared.
  ipcMain.handle('projects:candidates', () => {
    const taken = new Set(declaredProjects().map((d) => d.path))
    return candidates(roots()).filter((c) => !taken.has(c.path))
  })

  // The tunnel creates the project as soon as its folder is chosen
  // (.scratch/onboarding/issues/06): it opens at « Ce qu'on a trouvé ».
  ipcMain.handle('projects:add', (_e, path: string) => {
    const slug = slugOf(path)
    declareProject(path, slug, basename(path))
    setSetupStep(path, 'found')
    return projectOf(path, slug)
  })

  // ── The set-up tunnel ───────────────────────────────────────────────────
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
  ipcMain.handle('setup:found', (_e, project: string) => foundOf(project))
  ipcMain.handle('setup:setChoices', (_e, project: string, choices: ScopeChoice[]) =>
    setScopeChoices(project, choices),
  )
  ipcMain.handle('setup:tree', (_e, project: string) => folderTree(project))
  // A folder checked in the tree becomes a sub-project, read on disk like one
  // the detection found.
  ipcMain.handle('setup:addPath', (_e, project: string, path: string) => {
    const rows = foundOf(project)
    if (!rows.some((x) => x.path === path)) {
      const s = addedScope(project, path)
      setScopeChoices(project, [...choicesOf(rows), { path, kept: true, kind: s.kind, added: true }])
    }
    return foundOf(project)
  })
  ipcMain.handle('setup:addFolder', async (e, project: string) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const options = { defaultPath: project, properties: ['openDirectory'] as 'openDirectory'[] }
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (r.canceled || !r.filePaths[0]) return { ok: true, rows: foundOf(project) }
    const path = scopePath(project, r.filePaths[0])
    if (!path) return { ok: false, reason: tr('setup.found.outside') }
    const rows = foundOf(project)
    if (!rows.some((x) => x.path === path)) {
      const s = addedScope(project, path)
      setScopeChoices(project, [...choicesOf(rows), { path, kept: true, kind: s.kind, added: true }])
    }
    return { ok: true, rows: foundOf(project) }
  })
  ipcMain.handle('setup:step', (_e, project: string, step: SetupStep) => setSetupStep(project, step))
  ipcMain.handle('setup:finish', (_e, project: string) => finishSetup(project))

  ipcMain.handle('projects:remove', (_e, path: string) => {
    forgetProject(path)
  })

  ipcMain.handle('settings:roots', () => roots())
  ipcMain.handle('settings:setRoots', (_e, list: string[]) => {
    setSetting('roots', JSON.stringify(list.filter(Boolean)))
    return roots()
  })
  ipcMain.handle('settings:skills', () => installedSkills())
  ipcMain.handle('settings:worktrees', () => ({
    value: setting('worktrees', ''),
    effective: worktreesRoot(),
  }))
  ipcMain.handle('settings:graft', () => setting('graft', ''))
  ipcMain.handle('settings:setGraft', (_e, v: string) => setSetting('graft', v.trim()))
  ipcMain.handle('settings:setWorktrees', (_e, v: string) => {
    setSetting('worktrees', v.trim())
    return worktreesRoot()
  })

  // ── A ticket's draft, and the session writing it ──────────────────────
  const watchers = new Map<string, { close: () => void }>()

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
   * A ticket's content, its board state, and what its workflow wrote.
   *
   * It comes from the DATABASE: the agent writes it through the MCP server, not
   * by dropping files. The screen rereads it regularly — a database write
   * doesn't stir a folder watcher.
   */
  ipcMain.handle('ticket:content', (_e, id: string) => {
    const t = localTicket(id)
    const ticketAmendments = amendments(id)
    return {
      // Cleaned up or not. It comes from the database and NOT from the screen:
      // the MCP server sets it when the cleanup calls phase_done.
      // Any other value an old ticket might carry counts as "ready".
      phase: (t?.phase === 'raw' ? 'raw' : 'ready') as TicketPhase,
      // The type can change along the way: the cleanup corrects it from the
      // request, and it can be changed by hand.
      type: (t?.type === 'bug' ? 'bug' : 'feature') as TicketType,
      // The board column, for the ticket's metadata.
      boardState: t ? ticketBoardStatus(t, new Set(terminal.alive())) : null,
      // The pages a session put on screen. They arrive through the same poll as
      // the ticket: a tab appears with nothing else to wire up.
      previews: previews(id),
      body: t?.body ?? '',
      // The plan the route's plan step wrote, apart from the request (its own tab).
      plan: t?.plan ?? '',
      // The amendments noted back when the atelier had phases, rendered under
      // the ticket. Nothing writes them anymore; older ones stay readable.
      amendments: ticketAmendments.map((a) => ({ phase: a.phase, text: a.text, at: a.written_at })),
      // What the workflow wrote in the worktree: its plan, its journal (or the
      // copy we keep of it), and where it stands.
      workflow: t ? workflowReadingOf(t) : null,
      // The PR, once open: the ticket is delivered. Its state is reread from
      // GitHub in the background, at most once a minute.
      pr: prOf(t),
    }
  })

  const prOf = (t: TicketRow | null): { number: number; url: string; state: PrState | '' } | null => {
    if (!t?.pr || !t.pr_url) return null
    refreshPrState(t)
    return { number: t.pr, url: t.pr_url, state: (t.pr_state ?? '') as PrState | '' }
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
    async (_e, id: string, title: string, done: number, total: number) => {
      touchTicket(id, title, done, total)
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
    for (const t of l) if (t.pr != null) refreshPrState(t)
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
    for (const key of terminal.states().map((x) => x.id))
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
  ipcMain.handle('repo:state', (_e, cwd: string) => repo.state(cwd))
  ipcMain.handle('repo:branch', (_e, cwd: string) => repo.branchStats(cwd))
  ipcMain.handle('repo:branchDiff', (_e, cwd: string) => repo.branchDiff(cwd))
  ipcMain.handle('repo:fileDiff', (_e, cwd: string, filePath: string, from: 'branche' | 'travail') =>
    repo.fileDiff(cwd, filePath, from),
  )

  /**
   * A ticket's worktree, created when first needed.
   *
   * Done here and not in the screen: it's a disk operation, it must survive the
   * window closing and be reportable if it fails.
   */
  /** A ticket's isolated folder. Idempotent: returns the existing one. */
  const ensureWorktree = async (
    id: string,
  ): Promise<{ ok: boolean; path?: string; branch?: string; reason?: string; graft?: unknown }> => {
    const t = localTicket(id)
    if (!t) return { ok: false, reason: tr('main.ticketNotFound') }
    if (t.worktree) return { ok: true, path: t.worktree, branch: t.branch }

    /* Until the cleanup has written the real title, the name is OPENLY
       provisional. It already was in practice — it reused the first line of
       the raw request — but nothing said so, so nothing could fix it.
       "ticket/" is the mark that triggers the rename as soon as the title
       exists. */
    const branch = t.title.trim() === '' ? `ticket/${t.id}` : repo.branchName(t.type, t.title, t.id)
    const path = join(worktreesRoot(), folderSlug(t.slug), t.id)
    try {
      await repo.worktree(t.project, path, branch)
      // What git doesn't provide: environment variables and dependencies.
      // Without them, the agent inherits a folder that doesn't compile.
      const graft = await repo.graft(
        t.project,
        path,
        setting('graft', '')
          .split(/[\n,]/)
          .map((x) => x.trim())
          .filter(Boolean),
      )
      setTicketWorktree(id, path, branch)
      // Claude Code asks « do you trust this folder? » for a new folder, and a
      // step runs with nobody to answer. The project was added on purpose: its
      // worktree is trusted like it.
      trustFolder(path)
      // The project's own `install` (jarvis.yaml), so no step starts on missing
      // dependencies. A failure doesn't block: it's recorded, the plan sees it.
      const { foundation } = foundationOf(path)
      const install = foundation ? commandsOf(foundation, 'install') : []
      if (install.length > 0) {
        const r = await runCommands(path, install, undefined, projectSecrets(localTicket(id)?.project ?? ''))
        recordVerdict({ ticket: id, step: 'install', verdict: r.ok ? 'passed' : 'failed', note: r.log })
        // `install` may rewrite a lockfile: never let it reach a commit (guardrail).
        await repo.restoreTracked(path).catch(() => undefined)
      }
      return { ok: true, path, branch, graft }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  }
  ipcMain.handle('ticket:worktree', (_e, id: string) => ensureWorktree(id))
  ipcMain.handle('repo:tree', (_e, cwd: string, sub: string) => repo.tree(cwd, sub))

  // ── A repo's MCP servers ──────────────────────────────────────────────────
  ipcMain.handle('mcp:read', (_e, repo: string) => mcp.read(repo))
  ipcMain.handle('mcp:preview', (_e, servers) => mcp.preview(servers))
  ipcMain.handle('mcp:write', (_e, repo: string, servers) => mcp.write(repo, servers))
  ipcMain.handle('mcp:put', (_e, repo: string, name: string, server: McpServer | null) => mcp.put(repo, name, server))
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
  // Whether a variable is set for the sessions — never its value.
  ipcMain.handle('mcp:envHas', (_e, names: string[]) =>
    Object.fromEntries(names.map((n) => [n, !!process.env[n]])),
  )

  // ── The real terminal, with the full TUI ─────────────────────────────────
  /**
   * What sets a ticket's two sessions apart: their role, their kickoff, their
   * right to write in the repo, and the plugins they load. Everything else —
   * terminal, hooks, questions, resume — is the same machinery.
   *
   * The cleanup reads the request and writes the ticket through the MCP
   * server; the workflow goes from brainstorming to code in the same thread,
   * so it writes and runs commands.
   */
  /** A ticket's project sheet: each session receives its parts of it. Null if it has none. */
  const sheetOf = (id: string): ProjectSheet | null => {
    const project = localTicket(id)?.project
    return project ? demos.projectSheet(project) : null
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
    verdicts?: string[]
    steps?: Record<string, string[]>
  } => {
    const plugin = pluginDir()
    if (phase === TICKET) {
      // The ticket session (decision 021): the whole route in one conversation.
      // Its first message is the step or the demo that opened it.
      const chain = routeChain()
      if (!chain || !plugin) throw new Error(tr('main.noChain'))
      const t = localTicket(id)
      const { foundation } = foundationOf(t?.worktree || t?.project || '')
      const kickoff = stepExtras.get(termKey(id, TICKET)) ?? null
      stepExtras.delete(termKey(id, TICKET))
      mkdirSync(join(draft.folderOf(id), 'demo'), { recursive: true })
      if (t?.driver === 'skill')
        return {
          role: ticketSkillRole({ number: t.number ?? null, hasFoundation: foundation !== null, sheetGuardrails: sheetOf(id)?.guardrails ?? '' }),
          kickoff,
          canWrite: true,
          plugins: [plugin],
          tools: 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion',
          model: chain.steps.plan.model,
        }
      return {
        role: ticketRole(chain, {
          number: t?.number ?? null,
          hasFoundation: foundation !== null,
          sheetGuardrails: sheetOf(id)?.guardrails ?? '',
        }),
        kickoff,
        canWrite: true,
        plugins: [plugin],
        tools: 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion',
        model: chain.steps.plan.model,
        steps: Object.fromEntries(Object.entries(chain.steps).map(([k, v]) => [k, Object.keys(v.verdicts)])),
      }
    }
    if (isRouteStep(phase)) {
      // An old per-step session (decision 017), only ever resumed now: its
      // role was recorded at its first launch, and new steps go to the ticket
      // session.
      const chain = routeChain()
      if (!chain || !plugin) throw new Error(tr('main.noChain'))
      const t = localTicket(id)
      const { foundation } = foundationOf(t?.worktree || t?.project || '')
      return {
        role: ticketRole(chain, { number: t?.number ?? null, hasFoundation: foundation !== null, sheetGuardrails: sheetOf(id)?.guardrails ?? '' }),
        kickoff: null,
        canWrite: phase !== 'review',
        plugins: [plugin],
        tools: 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion',
        model: chain.steps[phase].model,
        verdicts: Object.keys(chain.steps[phase].verdicts),
      }
    }
    if (phase === DEMO) {
      // A fresh session that didn't see the code being written. It launches,
      // looks, reports: Bash to drive the device and take its screenshots, but
      // neither Write nor Edit, and the deny rule guards the repo.
      const runningDemo = demos.activeDemos().find((x) => x.ticket === id && x.state === 'running')
      mkdirSync(join(draft.folderOf(id), 'demo'), { recursive: true })
      return {
        role: demos.demoRole(sheetOf(id), foundationOf(localTicket(id)?.worktree || '').foundation !== null),
        kickoff: demos.demoKickoff({
          attempt: runningDemo?.attempt ?? 1,
          screenshotDir: join(draft.folderOf(id), 'demo'),
        }),
        canWrite: false,
        plugins: plugin ? [plugin] : [],
        tools: 'Read,Grep,Glob,Bash,Skill,AskUserQuestion',
      }
    }
    if (phase === WORKFLOW) {
      const f = workflowSheetOf(localTicket(id))
      if (!f || !plugin) throw new Error(tr('main.noWorkflowSheet'))
      return {
        role: workflowRole(f, sheetOf(id)),
        // The pending request is appended further down, as for the cleanup.
        // The type from the database, not the screen's: the cleanup may have corrected it.
        kickoff: workflowKickoff(f, localTicket(id)?.type ?? d.type),
        canWrite: true,
        plugins: [plugin, join(plugin, f.source)],
        tools: 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion',
      }
    }
    return {
      role: cleanupRole(localTicket(id)?.type ?? d.type, sheetOf(id)),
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

  /** What a step is told on top of its kickoff, set by whoever launches it (a review's send-back, a demo, a red check). */
  const stepExtras = new Map<string, string>()

  /**
   * Open a session. Named rather than anonymous because the atelier also calls
   * it itself: a new ticket's cleanup starts without anyone clicking, and the
   * workflow starts from the button that launches it.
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
        /** a FRESH session, even if one of this kind already exists (the demo, on every attempt) */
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
      // cleanup instead of the workflow — with its original role, since a
      // recorded role doesn't change.
      // Already running: we don't respawn, and above all we don't retype the
      // kickoff. `terminal.open` kills the existing process before creating
      // another — reopening meant cutting off a working session.
      if (terminal.alive().includes(key)) {
        const existing = sessionFor(id, phase)
        const t = localTicket(id)
        return {
          session: existing?.id ?? '',
          kickoff: '',
          worktree: t?.worktree ?? '',
          branch: t?.branch ?? '',
        }
      }

      // THE WORKTREE IS BORN for the workflow, not for the cleanup: making a
      // copy of the repo when the ticket is created made every quickly jotted
      // idea pay for a folder it would never open.
      if (phase !== CLEANUP && !localTicket(id)?.worktree) await ensureWorktree(id)

      // Who may write in the repo: the workflow only, and only because it runs
      // in the ticket's worktree.
      const canWriteRepo = profile.canWrite

      const own = d.fresh ? null : sessionFor(id, phase)
      const known = own?.id ?? null
      const session = known ?? randomUUID()

      // A RESUMED session restarts in the folder where it was recorded: Claude
      // stores them per working directory, and the cleanup starts before the
      // worktree exists. Resuming it elsewhere wouldn't find it. A fresh
      // session takes the worktree if it's there.
      const ticketCwd = own?.cwd || localTicket(id)?.worktree || d.cwd

      // The ticket's column keeps its work session, not its demo session.
      if (phase !== DEMO) setTicketSession(id, session)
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
      const pendingRequest = resuming || phase === DEMO ? '' : takeRequest(id)
      const kickoff = resuming
        ? draft.takeResumeNote(id, session)
        : profile.kickoff

      // What it's told at startup: its kickoff, the pending request, or both.
      // One without the other gave either an agent receiving raw text without
      // knowing what to do with it, or a kickoff about nothing.
      const initialPrompt =
        pendingRequest && kickoff ? `${kickoff}\n\n${pendingRequest}` : pendingRequest || kickoff || ''

      // A session works in the ticket's worktree as soon as it exists: that's
      // the whole point of the worktree, that the agent sees ONLY this ticket.
      // Until there is one — the cleanup — it starts from the repo as is.
      terminal.open(
        key,
        {
          cwd: ticketCwd,
          command: 'claude',
          args: [
            // The id is imposed, not guessed: it opens `claude --resume` and
            // names the transcript on disk.
            ...(resuming ? ['--resume', session] : ['--session-id', session]),
            '--append-system-prompt', role,
            // Agent: a broad search goes to a subagent, so the session's window
            // doesn't fill with what it read in vain. It must survive a whole
            // interview. The repo stays protected: the settings' deny rule
            // applies to subagents.
            // AskUserQuestion: questions go through this tool, and a hook
            // diverts them to the interface before they reach the terminal.
            // The workflow needs Bash: it runs the tests and commits. The
            // cleanup doesn't get it — it has nothing to run, and the shell is
            // the only tool that bypasses the write deny rule.
            '--allowedTools',
            profile.tools,
            '--add-dir', draft.folderOf(id),
            '--settings', draft.settingsFile(id, canWriteRepo, phase === DEMO || phase === TICKET || isRouteStep(phase) ? phase : ''),
            ...(profile.model ? ['--model', profile.model] : []),
            // The source of trust is the repo, not the machine. "Only use MCP
            // servers from --mcp-config, ignoring all other MCP
            // configurations": a project gets what it declares, and nothing
            // else. Measured on 2026-10-07: with the project's settings alone,
            // the system prompt drops from 31,131 to 16,542 tokens, and a turn
            // from $0.22 to $0.04.
            '--mcp-config',
            draft.mcpConfig(
              id,
              ticketCwd,
              {
                phase,
                session,
                server: mcpServerPath(),
                dbPath: process.env['ATELIER_BASE'] ?? '',
                verdicts: profile.verdicts,
                steps: profile.steps,
              },
              figma.servers,
            ),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            // Our skills, loaded explicitly: the project's settings don't see
            // them, and we don't reopen the whole machine for them.
            // And the workflow, if there is one: its frozen copy is a plugin.
            ...profile.plugins.flatMap((p) => ['--plugin-dir', p]),
            // No permission prompt interrupts the exchange; the settings' deny
            // rule still protects the repo.
            '--dangerously-skip-permissions',
            /* THE KICKOFF AS AN ARGUMENT, not typed into the input box.
               We used to type it: we had to guess WHEN the TUI was ready, and it
               was a gamble — too early the text falls into the void, too late
               you stare at a dead screen. As an argument, Claude Code receives
               it before displaying anything, and the session starts on it.
               It goes LAST: `--allowedTools` is variadic and would swallow an
               argument that followed it. Checked on the real command line. */
            ...(initialPrompt ? [initialPrompt] : []),
          ],
          cols: d.cols,
          rows: d.rows,
          // A card question must BLOCK the session until answered: see
          // SESSION_ENV. Applies to the cleanup, the workflow and the demo.
          // The Figma tokens go here, and only here: decrypted for this
          // process's environment, read by Framelink through `${VAR}`.
          // The project's secrets: its own, and the studio's linked to it.
          env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(localTicket(id)?.project ?? '') },
          mask: secretMask(localTicket(id)?.project ?? ''),
        },
        (text) => send('term:onData', key, text),
        (code) => {
          draft.clearSecretsFile(id)
          // The session stopped — killed, finished, or ctrl-C'd in the
          // terminal. The database must know: a row left open on a dead process
          // suggests work in progress, and that's what made it look like the
          // atelier saw nothing.
          closeSession(session)
          // What the workflow wrote last, Bash included, goes into the database
          // before nothing watches it anymore.
          if (phase === WORKFLOW) finishCapture(id)
          // The activity marker and pending questions would outlive a session
          // killed mid-work. A question whose agent died is waiting for no one.
          draft.clearBusy(id, session)
          draft.clearAsks(id, session)
          send('term:onExit', key, code)
        },
      )
      if (phase === WORKFLOW) watchCapture(id)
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
    // Nor a creation: your first message starts it. The screen only reattaches.
    const creationId = creationIdFromKey(key)
    if (creationId !== null) return { session: creation(creationId)?.session ?? '', kickoff: '', worktree: '', branch: '' }
    // The demo is never opened from the screen: the queue starts it, one at a
    // time. A tab mounted on a finished demo rereads it, it doesn't restart it.
    if (termPhase(key) === DEMO && !terminal.alive().includes(key)) {
      const t = localTicket(termTicket(key))
      return {
        session: sessionFor(termTicket(key), DEMO)?.id ?? '',
        kickoff: '',
        worktree: t?.worktree ?? '',
        branch: t?.branch ?? '',
      }
    }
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
  ipcMain.handle('term:alive', () => terminal.alive())
  /**
   * Each terminal's real state: is its process alive, and is the SESSION it
   * shows answering right now?
   *
   * "Working" comes from Claude Code's hooks, not the terminal stream: the
   * stream also moves when you type, and when the TUI redraws. The marker is
   * set by `UserPromptSubmit` and removed by `Stop`.
   */
  ipcMain.handle('term:states', () => {
    const aliveKeys = new Set(terminal.alive())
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
  ipcMain.on('term:send', (_e, id: string, text: string) => terminal.send(id, text))
  ipcMain.on('term:interrupt', (_e, id: string) => terminal.interrupt(id))
  ipcMain.on('term:resize', (_e, id: string, c: number, l: number) =>
    terminal.resize(id, c, l),
  )
  ipcMain.handle('term:close', (_e, key: string) => {
    // A route step stopped by hand: the route waits for you, it doesn't relaunch it.
    const phase = termPhase(key)
    if (!isShell(key) && (isRouteStep(phase) || phase === TICKET)) {
      const ticket = termTicket(key)
      const r = routeStateOf(ticket)
      if (r && r.key === key && !r.own)
        recordVerdict({ ticket, session: r.session.id, step: r.step, verdict: 'paused', note: tr('main.route.pausedByYou') })
    }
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
    const aliveKeys = new Set(terminal.alive())
    for (const key of closeWhenReady) {
      if (!aliveKeys.has(key)) {
        closeWhenReady.delete(key)
        continue
      }
      const id = termTicket(key)
      if ((localTicket(id)?.phase ?? 'raw') === 'raw') continue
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
   * Launch a ticket's workflow: ONE session, in its worktree, chaining the
   * sheet's skills (decision 011).
   *
   * Before opening the session, we record the sheet on the ticket, make sure
   * the worktree exists, and exclude the workflow's documents from git —
   * locally, for the whole repo: the client's repo only receives code
   * (decision 013).
   */
  ipcMain.handle('ticket:start', async (e, id: string, requested?: string) => {
    const t = localTicket(id)
    if (!t) return { ok: false, reason: tr('main.ticketNotFound') }
    // Carried by the jarvis:ticket skill (decision 023): the session starts, or resumes, and the
    // skill says where it is. A ticket already on the route or an old workflow keeps it.
    if (t.driver === 'skill' || (skillDriverOn() && !routeStateOf(id) && !sessionFor(id, WORKFLOW) && !sessionFor(id, TICKET)))
      return startSkillTicket(id)
    // The route (decision 017): its first step, or the step it stopped at.
    // Only a ticket already started on an old workflow keeps it.
    const chain = routeChain()
    if (chain && !sessionFor(id, WORKFLOW)) {
      const w = await ensureWorktree(id)
      if (!w.ok || !w.path) return { ok: false, reason: w.reason ?? tr('main.worktreeNotCreated') }
      const st = routeStateOf(id)
      if (!st) {
        await launchStep(id, chain.start)
        return { ok: true, reason: '' }
      }
      // Waiting, or stopped by hand: the step is handed again, and told why it's back.
      if (st.own) {
        markVerdictHandled(st.own.id)
        await launchStep(id, st.step, tr('main.route.resumed', { verdict: st.own.verdict, note: st.own.note }))
        return { ok: true, reason: '' }
      }
      // Working: open its terminal if it died, it picks up where it was.
      if (!terminal.alive().includes(st.key)) await launchStep(id, st.step, tr('main.route.relaunched'))
      return { ok: true, reason: '' }
    }
    const f = workflowSheetOf(t, requested)
    if (!f) return { ok: false, reason: tr('main.noWorkflowSheet') }
    setTicketWorkflow(id, f.name)
    const w = await ensureWorktree(id)
    if (!w.ok || !w.path)
      return { ok: false, reason: w.reason ?? tr('main.worktreeNotCreated') }
    try {
      await repo.excludeLocally(w.path, f.exclude)
    } catch (err) {
      // Not blocking: the kickoff also forbids committing them.
      console.log('[atelier] exclusion locale impossible :', String(err))
    }
    await openTerminal(toScreen(e), termKey(id, WORKFLOW), {
      cwd: w.path,
      slug: t.slug,
      type: t.type,
      cols: 120,
      rows: 32,
    })
    return { ok: true, reason: '' }
  })

  // ── A project's own sessions: the discussion and the setup ──────────────

  /** A live project session's Claude session, by terminal key. */
  const projectSessions = new Map<string, string>()

  /**
   * Open a project's discussion or setup, or hand back the one already
   * running. The discussion reads the repo and creates tickets when told; the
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
    if (terminal.alive().includes(key)) {
      if (message.trim()) terminal.send(key, message)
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
      }
      // A project just added was never opened in Claude Code: without this it
      // would stop on "do you trust this folder?", out of sight of the chat.
      trustFolder(cwd)
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e), key: '' }
    }
    // A discussion is a conversation that outlives Jarvis: it resumes where it
    // was until « Nouvelle discussion ». The setup starts fresh each time.
    const saved = kind === 'discussion' ? savedConversation(folderId) : ''
    const resuming = saved !== '' && transcript.transcriptExists(saved)
    const session = resuming ? saved : randomUUID()
    projectSessions.set(key, session)
    if (kind === 'discussion') {
      writeFileSync(conversationFile(folderId), session)
      // A resumed one may predate the history: recorded too (once).
      recordDiscussion(session, project)
    }
    const plugin = pluginDir()
    const figma = figmaForSession(projectDesigns(project))
    const kickoff =
      kind === 'setup' && revisions.delete(project) ? tr('main.setup.revision') : message.trim() || projectSessionKickoff(kind)
    try {
      terminal.open(
        key,
        {
          cwd,
          command: 'claude',
          args: [
            ...(resuming ? ['--resume', session] : ['--session-id', session]),
            '--append-system-prompt',
            [projectSessionRole(kind, p.name), subProjectsRole(scopesOf(project)), figma.note].filter(Boolean).join('\n\n'),
            // The discussion reads; the deny rule keeps the repo untouched. The
            // setup writes its pieces, in its own worktree.
            '--allowedTools',
            kind === 'setup'
              ? 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion'
              : 'Read,Grep,Glob,Bash,Agent,Skill,AskUserQuestion',
            '--add-dir', draft.folderOf(folderId),
            '--settings', draft.settingsFile(folderId, kind === 'setup', kind),
            '--mcp-config',
            draft.mcpConfig(
              folderId,
              cwd,
              {
                phase: kind,
                session,
                server: mcpServerPath(),
                dbPath: process.env['ATELIER_BASE'] ?? '',
                project,
              },
              figma.servers,
            ),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            ...(plugin ? ['--plugin-dir', plugin] : []),
            '--dangerously-skip-permissions',
            // Last: `--allowedTools` is variadic (see openTerminal).
            ...(kickoff ? [kickoff] : []),
          ],
          cols: 120,
          rows: 32,
          env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(project) },
          mask: secretMask(project),
        },
        (text) => toAllWindows('term:onData', key, text),
        (code) => {
          projectSessions.delete(key)
          draft.clearAsks(folderId, session)
          draft.clearSecretsFile(folderId)
          toAllWindows('term:onExit', key, code)
        },
      )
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
    terminal.close(PROJECT_SESSION_KEY('discussion', p.slug))
    rmSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), { force: true })
  })

  /**
   * The discussions' history, every project: each conversation, its title
   * (Claude Code's own, or the first words), when it last moved, and whether
   * it is the one running. One that nobody spoke in is left out.
   */
  ipcMain.handle('discussion:list', () => {
    const live = new Set(terminal.alive())
    const out: { session: string; project: string; title: string; updated_at: string; alive: boolean }[] = []
    for (const r of discussionsAll()) {
      const p = declaredProjects().find((x) => x.path === r.project)
      if (!p) continue
      const key = PROJECT_SESSION_KEY('discussion', p.slug)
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
      out.push({ session: r.session, project: r.project, title, updated_at: updated, alive: live.has(key) && projectSessions.get(key) === r.session })
    }
    return out.sort((x, y) => y.updated_at.localeCompare(x.updated_at))
  })

  /** Open a past discussion: the project's running one stops, this one resumes in its terminal. */
  ipcMain.handle('discussion:open', async (_e, project: string, session: string) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return { ok: false, reason: tr('main.unknownProject'), key: '' }
    const key = PROJECT_SESSION_KEY('discussion', p.slug)
    if (projectSessions.get(key) === session && terminal.alive().includes(key)) return { ok: true, reason: '', key }
    terminal.close(key)
    writeFileSync(conversationFile(PROJECT_SESSION_FOLDER_ID('discussion', p.slug)), session)
    return startProjectSession(project, 'discussion')
  })
  /** One piece of a project's foundation, as text, for its tab: from the repo, or the setup's branch. */
  ipcMain.handle('foundation:file', (_e, project: string, file: string) => {
    if (!/^(\.jarvis\/[a-z-]+\.(md|yaml)|AGENTS\.md)$/.test(file)) return null
    const f = join(docsDirOf(project), file)
    return existsSync(f) ? readFileSync(f, 'utf8') : null
  })

  /** A project session: its key, its folder, and whether it runs. */
  ipcMain.handle('projectSession:read', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (!p) return null
    const key = PROJECT_SESSION_KEY(kind, p.slug)
    return {
      key,
      folder: PROJECT_SESSION_FOLDER_ID(kind, p.slug),
      session: projectSessions.get(key) ?? '',
      alive: terminal.alive().includes(key),
      cwd: kind === 'setup' ? join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup') : project,
    }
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
      alive: terminal.alive().includes(key),
      cwd: join(worktreesRoot(), folderSlug(p.slug), 'jarvis-setup'),
    }
  }
  ipcMain.handle('setupView:state', async (_e, project: string) => {
    const s = setupSessionOf(project)
    return s && existsSync(s.cwd) ? redactDeep(await setupState(s, projectSecrets(project)), secretMask(project)) : null
  })
  /** The person's three gestures, said to the session in words it acts on (the `setup` skill waits for them). */
  ipcMain.handle('setupView:validate', async (_e, project: string, piece: string) => {
    const s = setupSessionOf(project)
    const p = PIECES.find((x) => x.id === piece)
    if (!s?.alive || !p) return
    // A one-file piece, Jarvis commits it on the click: the screen moves on at once, instead of
    // waiting for the session to think its way to a 0.2 s commit. The tidy-up and AGENTS.md are
    // work (removals, links), so the session still does them.
    if (p.id === 'parts' || p.id === 'product') {
      try {
        await repo.commitFile(s.cwd, p.file, `docs(jarvis): ${p.id === 'parts' ? 'jarvis.yaml' : p.id}`)
        terminal.send(s.key, tr('main.setup.committed', { file: p.file }))
        return
      } catch {
        /* the session commits it, as before */
      }
    }
    terminal.send(s.key, tr('main.setup.validated', { file: p.file }))
  })
  ipcMain.handle('setupView:fix', (_e, project: string, piece: string, text: string) => {
    const s = setupSessionOf(project)
    const p = PIECES.find((x) => x.id === piece)
    if (s?.alive && p && text.trim()) terminal.send(s.key, tr('main.setup.fix', { file: p.file, text: text.trim() }))
  })
  ipcMain.handle('setupView:say', (_e, project: string, text: string) => {
    const s = setupSessionOf(project)
    if (s?.alive && text.trim()) terminal.send(s.key, text.trim())
  })
  ipcMain.handle('setupView:skip', (_e, project: string, piece: string) => {
    const s = setupSessionOf(project)
    const p = PIECES.find((x) => x.id === piece)
    if (!s || !p) return
    skipPiece(s.folder, p.id)
    if (s.alive) terminal.send(s.key, tr('main.setup.skipped', { file: p.file }))
  })

  ipcMain.handle('projectSession:stop', (_e, project: string, kind: ProjectSessionKind) => {
    const p = declaredProjects().find((x) => x.path === project)
    if (p) terminal.close(PROJECT_SESSION_KEY(kind, p.slug))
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

  // ── The route (decision 017, chain.yaml) ────────────────────────────────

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
   * `before` runs once the message is sure to go out (a step's « started »).
   */
  const tellTicketSession = async (id: string, message: string, before: () => void = () => {}): Promise<void> => {
    const t = localTicket(id)
    if (!t) return
    const key = termKey(id, TICKET)
    if (terminal.alive().includes(key)) {
      before()
      terminal.send(key, message)
      return
    }
    const s = sessionFor(id, TICKET)
    if (s && transcript.transcriptExists(s.id)) draft.setResumeNote(id, s.id, message)
    else stepExtras.set(key, message)
    before()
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
    const w = await ensureWorktree(id)
    if (!w.ok || !w.path) return { ok: false, reason: w.reason ?? tr('main.worktreeNotCreated') }
    const first = localTicket(id)?.driver !== 'skill'
    if (first) {
      setDriver(id, 'skill')
      setLife(id, 'working', tr('main.skill.started'))
    }
    if (!terminal.alive().includes(termKey(id, TICKET)))
      await tellTicketSession(id, first ? skillMessages.kickoff : skillMessages.resume)
    return { ok: true, reason: '' }
  }

  /** Hand a step to the ticket session: a « started » row, then the message that says what to do. */
  const launchStep = async (id: string, step: RouteStep, extra = ''): Promise<void> => {
    const t = localTicket(id)
    const chain = routeChain()
    if (!t || !chain) return
    try {
      await tellTicketSession(id, stepMessage(step, chain, { number: t.number }, extra), () =>
        recordStarted(id, step, sessionFor(id, TICKET)?.id ?? ''),
      )
    } catch (e) {
      const s = sessionFor(id, TICKET)
      if (s && s.ended_at === null) closeSession(s.id)
      recordVerdict({
        ticket: id,
        session: s?.id ?? '',
        step,
        verdict: 'crashed',
        note: tr('main.route.notStarted', { error: e instanceof Error ? e.message : String(e) }),
      })
    }
  }

  /** What a step is told when an earlier verdict sends it back. */
  const sentBackBy = (step: string, verdict: string, note: string): string =>
    step === 'review' && verdict === 'to_fix'
      ? tr('main.route.reviewToFix', { note })
      : ''

  /** Tickets whose `verify` is running: the loop leaves them alone meanwhile. */
  const verifying = new Set<string>()

  /**
   * Between `implement` and `review`, Jarvis runs the project's `verify`
   * itself (jarvis.yaml): a proof that doesn't depend on what the AI says. Red,
   * the code goes back to `implement` once with the output; red again, it waits.
   */
  const verifyThenReview = (id: string): void => {
    const t = localTicket(id)
    const { foundation } = foundationOf(t?.worktree || '')
    const checks = foundation ? commandsOf(foundation, 'verify') : []
    if (!t?.worktree || checks.length === 0) {
      void launchStep(id, 'review')
      return
    }
    verifying.add(id)
    void runCommands(t.worktree, checks, undefined, projectSecrets(t.project))
      .then(async (r) => {
        recordVerdict({ ticket: id, step: 'verify', verdict: r.ok ? 'passed' : 'failed', note: r.log })
        const v = verdictsOf(id)
        const lastPlan = v.filter((x) => x.step === 'plan').at(-1)?.id ?? 0
        const reds = v.filter((x) => x.step === 'verify' && x.verdict === 'failed' && x.id > lastPlan).length
        if (r.ok) await launchStep(id, 'review')
        else if (reds <= 1) await launchStep(id, 'implement', tr('main.route.verifyRed', { log: r.log }))
        // Red twice: the board shows it waiting, with the output in the journal.
      })
      .finally(() => verifying.delete(id))
  }

  /** Steps already reminded to hand back their verdict: « session:handed row ». */
  const reminded = new Set<string>()
  let routeBusy = false

  /**
   * The route, reread every second and a half, screen open or not:
   *  1. a step that handed back its verdict is read once the session's turn is
   *     over, and what follows is handed to the same session (chain.yaml); the
   *     session stays open — the person may talk to it;
   *  2. a step idle without a verdict is reminded once;
   *  3. a session that died without a verdict is resumed on its step
   *     (`retries`) — the ticket, the ticked boxes and the commits say where it
   *     was. One cut by an atelier restart is resumed without counting.
   */
  const advanceRoute = async (): Promise<void> => {
    const chain = routeChain()
    if (!chain) return
    const aliveKeys = new Set(terminal.alive())
    for (const t of localTickets()) {
      if (verifying.has(t.id)) continue
      // The session carries it (jarvis:ticket): nothing to chain.
      if (t.driver === 'skill') continue
      // A ticket created by a discussion has no folder yet: its sessions need one.
      if (!existsSync(draft.folderOf(t.id))) draft.create(t.id)
      const r = routeStateOf(t.id)
      if (!r) {
        // « … et lance-le » from a discussion: the route starts on its own.
        const request = verdictsOf(t.id).find((v) => v.step === 'start' && !v.handled)
        if (request && skillDriverOn()) {
          markVerdictHandled(request.id)
          await startSkillTicket(t.id)
        } else if (request) {
          markVerdictHandled(request.id)
          const w = await ensureWorktree(t.id)
          if (w.ok) await launchStep(t.id, chain.start)
        }
        continue
      }
      const { session: s, step, key, own } = r
      const verdicts = realVerdictsOf(t.id)
      const history = verdicts.filter((v) => isRouteStep(v.step))
      const alive = aliveKeys.has(key)
      const busy = busySessionsOf(t.id).has(s.id)
      if (own) {
        if (own.handled) {
          // Handled, but what follows never started (Jarvis stopped in
          // between, or the chain changed): catch up, once it's clearly stuck.
          // Not after a red `verify`: that one waits, or already relaunched.
          const next = nextAfter(chain, step, own.verdict, history)
          const stuck =
            !busy &&
            verdicts.at(-1)?.id === own.id &&
            Date.now() - Date.parse(own.at) > 30_000 &&
            next !== 'wait' &&
            next !== 'demo'
          if (stuck && next === 'review' && step === 'implement') verifyThenReview(t.id)
          else if (stuck) await launchStep(t.id, next as RouteStep)
          continue
        }
        if (alive && busy) continue
        // An old per-step session ends with its verdict; the ticket session stays.
        if (alive && key !== termKey(t.id, TICKET)) endSession(key)
        markVerdictHandled(own.id)
        const next = nextAfter(chain, step, own.verdict, history)
        if (next === 'review' && step === 'implement') verifyThenReview(t.id)
        else if (next !== 'wait' && next !== 'demo') await launchStep(t.id, next, sentBackBy(step, own.verdict, own.note))
        // 'demo': the queue takes over; 'wait': the board shows it.
        continue
      }
      if (alive) {
        const idle =
          !busy &&
          draft.hasResponded(t.id, s.id) &&
          pendingAsksOf(t.id).length === 0 &&
          thread.activeSubagents(s.id, threadSettingsOf(t)) === 0
        const mark = `${s.id}:${r.handedId}`
        if (idle && !reminded.has(mark)) {
          reminded.add(mark)
          terminal.send(key, tr('main.route.remind'))
        }
        continue
      }
      // Dead without a verdict. Give a just-launched one time to be born.
      if (Date.now() - Date.parse(s.started_at) < 15_000) continue
      const since = verdicts.at(-1)?.at ?? ''
      if (s.ended_at === null) closeSession(s.id)
      // How many times this step was handed since its last verdict, in this run of the atelier.
      const crashes =
        key === termKey(t.id, TICKET)
          ? verdictsOf(t.id).filter((v) => v.verdict === 'started' && v.step === step && v.at > since && v.at > STARTED_AT).length
          : sessionsOf(t.id).filter(
              (x) => x.phase === step && x.started_at > since && x.started_at > STARTED_AT && !verdicts.some((v) => v.session === x.id),
            ).length
      if (crashes <= chain.retries) await launchStep(t.id, step, tr('main.route.relaunched'))
      else recordVerdict({ ticket: t.id, session: s.id, step, verdict: 'crashed', note: tr('main.route.crashedTwice') })
    }
  }
  setInterval(() => {
    if (routeBusy) return
    routeBusy = true
    advanceRoute()
      .catch((e) => console.log('[atelier] parcours :', e instanceof Error ? e.message : String(e)))
      .finally(() => {
        routeBusy = false
      })
  }, 1500)

  // A discussion asked to open its project's setup screen: tell the windows.
  setInterval(() => {
    for (const r of pendingScreenRequests('open-setup')) {
      markVerdictHandled(r.id)
      toAllWindows('setup:open', r.note)
    }
  }, 1000)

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

  /**
   * Why a ticket waits on the person after a step (« T'attend »): the step,
   * its verdict and its note — the questions of a plan missing information,
   * a review that needs a ruling. Null when it doesn't wait on a step.
   */
  ipcMain.handle('route:waiting', (_e, id: string) => {
    const chain = routeChain()
    const st = routeStateOf(id)
    if (!chain || !st?.own) return null
    // Being worked on again (the person is talking to it): not waiting.
    if (terminal.alive().includes(st.key) && busySessionsOf(id).has(st.session.id)) return null
    const { own, step } = st
    const facts = realVerdictsOf(id).filter((v) => v.id < own.id && isRouteStep(v.step)).map((v) => ({ step: v.step, verdict: v.verdict }))
    if (own.verdict !== 'crashed' && nextAfter(chain, step, own.verdict, facts) !== 'wait') return null
    return { step, verdict: own.verdict, note: own.note }
  })

  /** The person's answer to a waiting step: written in the ticket, under its own heading, for the step to read when it resumes. */
  ipcMain.handle('route:answer', (_e, id: string, text: string) => {
    const t = localTicket(id)
    if (!t || !text.trim()) return { ok: false }
    const at = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    writeBody(id, `${(t.body ?? '').trimEnd()}\n\n## ${tr('main.route.answerHeading', { at })}\n\n${text.trim()}\n`, t.title ?? '')
    return { ok: true }
  })

  /** A ticket's verdicts, for its journal: what each step handed back, and Jarvis's own checks. */
  ipcMain.handle('route:verdicts', (_e, ticket: string) => verdictsOf(ticket))

  // ── The demo (decision 015) ─────────────────────────────────────────────

  /**
   * Start a demo from the queue: a FRESH session, in the ticket's worktree.
   * Whatever prevents it from starting blocks it, saying so: a demo that fails
   * to start without a written reason, nobody restarts.
   */
  const startDemo = async (d: DemoRow): Promise<void> => {
    const t = localTicket(d.ticket)
    if (!t) return demos.closeDemo(d.id, 'cancelled', tr('main.demo.ticketGone'))
    if (!t.worktree) return demos.closeDemo(d.id, 'blocked', tr('main.noWorktree'))
    demos.startDemo(d.id)
    // A route ticket (decision 021): its own session runs the demo, through a
    // fresh subagent given the demo's brief — and your answer to the previous
    // attempt, if this one comes from it.
    if (routeChain() && !sessionFor(d.ticket, WORKFLOW)) {
      try {
        mkdirSync(join(draft.folderOf(d.ticket), 'demo'), { recursive: true })
        const brief = [
          demos.demoRole(sheetOf(d.ticket), foundationOf(t.worktree).foundation !== null),
          demos.demoKickoff({ attempt: d.attempt, screenshotDir: join(draft.folderOf(d.ticket), 'demo') }),
        ].join('\n\n')
        await tellTicketSession(d.ticket, demoMessage(brief, d.reply))
        demos.setDemoSession(d.id, sessionFor(d.ticket, TICKET)?.id ?? '')
      } catch (e) {
        demos.closeDemo(d.id, 'blocked', tr('main.demo.notStarted', { error: e instanceof Error ? e.message : String(e) }))
      }
      return
    }
    // Your answer to the previous attempt: the same conversation resumes with
    // it, so the demo keeps what it saw and tried. Otherwise, a fresh session.
    const previous = d.reply ? sessionFor(d.ticket, DEMO) : null
    if (previous) draft.setResumeNote(d.ticket, previous.id, tr('main.demo.replyKickoff', { attempt: d.attempt - 1, reply: d.reply }))
    try {
      const r = await openTerminal(toAllWindows, termKey(d.ticket, DEMO), {
        cwd: t.worktree,
        slug: t.slug,
        type: t.type,
        cols: 120,
        rows: 32,
        fresh: !previous,
      })
      demos.setDemoSession(d.id, r.session)
    } catch (e) {
      demos.closeDemo(d.id, 'blocked', tr('main.demo.notStarted', { error: e instanceof Error ? e.message : String(e) }))
    }
  }

  /**
   * Send a failed demo back to the workflow, once. Its session resumes with a
   * message giving the step, the expected result, what was seen and the
   * screenshot. The workflow fixes it; when it's done, the demo is queued again.
   */
  const sendBackToCode = async (d: DemoRow): Promise<void> => {
    const t = localTicket(d.ticket)
    if (t && routeSessionOf(d.ticket)) {
      // The route: a fresh `implement`, told what the demo saw.
      demos.setFeedback(d.id, 'sent')
      await launchStep(d.ticket, 'implement', feedbackMessage(d.attempt, demos.demoStepsOf(d.id)))
      return
    }
    const s = sessionFor(d.ticket, WORKFLOW)
    if (!t || !s) return
    const message = feedbackMessage(d.attempt, demos.demoStepsOf(d.id))
    const key = termKey(d.ticket, WORKFLOW)
    demos.setFeedback(d.id, 'sent')
    if (terminal.alive().includes(key)) {
      terminal.send(key, message)
      return
    }
    // Dead terminal: the session resumes, and the message waits for it as a
    // restart kickoff.
    draft.setResumeNote(d.ticket, s.id, message)
    try {
      await openTerminal(toAllWindows, key, { cwd: t.worktree, slug: t.slug, type: t.type, cols: 120, rows: 32 })
    } catch (e) {
      console.log('[atelier] retour au code impossible :', e instanceof Error ? e.message : String(e))
    }
  }

  /** The queue pass in progress: one at a time, the queue moves in steps. */
  let queueBusy = false

  /**
   * The demo queue, reread every second and a half in the main process,
   * screen open or not:
   *  1. a workflow that resumed after being sent back to code is noted;
   *  2. a ticket whose code is done enters the queue;
   *  3. the running demo is closed when all its steps are reported (and its
   *     turn finished), or blocked if its session died first;
   *  4. otherwise, the next one starts.
   */
  const advanceQueue = async (): Promise<void> => {
    const aliveKeys = new Set(terminal.alive())
    for (const t of localTickets()) {
      if (t.driver === 'skill') continue
      const s = sessionFor(t.id, WORKFLOW) ?? routeSessionOf(t.id)
      if (!s) continue
      const latest = demos.demosOf(t.id).at(-1) ?? null
      if (latest?.state === 'failed' && latest.feedback === 'sent' && busySessionsOf(t.id).has(s.id))
        demos.setFeedback(latest.id, 'resumed')
      const g = ticketBoardStatus(t, aliveKeys)
      if (g.demo?.state !== 'upcoming') continue
      const n = shouldQueue({ eligible: true, workflowDone: true, latest: demos.demosOf(t.id).at(-1) ?? null })
      if (n !== null) demos.enqueueDemo(t.id, n, 0, n > 1 ? 'fix' : 'code')
    }

    const runningDemo = demos.activeDemos().find((d) => d.state === 'running')
    if (runningDemo) {
      const demoSession = demoSessionOf(runningDemo)
      const key = termKey(runningDemo.ticket, (demoSession?.phase as SessionPhase | undefined) ?? DEMO)
      const steps = demos.demoStepsOf(runningDemo.id)
      const i = demoOutcome(steps)
      if (i) {
        // It reported everything; let it finish its turn before closing it.
        if (aliveKeys.has(key) && demoSession && busySessionsOf(runningDemo.ticket).has(demoSession.id)) return
        // A demo session ends with its demo; the ticket session stays, for the person.
        if (demoSession?.phase !== TICKET) endSession(key)
        demos.closeDemo(runningDemo.id, i)
        const previous = demos.demosOf(runningDemo.ticket).filter((x) => x.id < runningDemo.id).at(-1)
        // A ticket the session carries: its session reads the outcome and decides.
        if (localTicket(runningDemo.ticket)?.driver !== 'skill' && nextAfterDemo(i, (previous?.feedback ?? '') !== '') === 'backToCode')
          await sendBackToCode({ ...runningDemo, state: i })
        return
      }
      // Died before the end: say so, rather than wait forever.
      const elapsed = Date.now() - Date.parse(runningDemo.started_at ?? '')
      if (!aliveKeys.has(key) && elapsed > 15_000) {
        if (demoSession) closeSession(demoSession.id)
        demos.closeDemo(
          runningDemo.id,
          'blocked',
          tr('main.demo.stoppedEarly'),
        )
      }
      return
    }

    const p = nextDemo(demos.activeDemos())
    if (p) await startDemo(p)
  }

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
  }

  /**
   * Start a release: a database row, a detached folder on the up-to-date main
   * branch, and a FRESH session that follows the release method and the
   * sheet's Release field. One at a time per project; the project's folder is
   * never touched.
   */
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
    const key = RELEASE_TERMINAL_KEY(id)
    try {
      const folder = join(worktreesRoot(), folderSlug(p.slug), releaseFolderId)
      await repo.releaseWorktree(project, folder)
      // A fresh folder: Claude Code would stop on "do you trust this folder?".
      trustFolder(folder)
      draft.create(releaseFolderId)
      const session = randomUUID()
      releases.setReleaseSession(id, session, folder)
      const plugin = pluginDir()
      const figma = figmaForSession(projectDesigns(project))
      terminal.open(
        key,
        {
          cwd: folder,
          command: 'claude',
          args: [
            '--session-id', session,
            '--append-system-prompt', [releases.releaseRole(demos.projectSheet(project), existsSync(join(folder, '.jarvis', 'jarvis.yaml'))), subProjectsRole(scopesOf(project)), figma.note].filter(Boolean).join('\n\n'),
            // Bash: merge, tag, follow a deployment. No Agent: the release
            // follows a process, it doesn't explore.
            '--allowedTools', 'Read,Grep,Glob,Write,Edit,Bash,Skill,AskUserQuestion',
            '--add-dir', draft.folderOf(releaseFolderId),
            '--settings', draft.settingsFile(releaseFolderId, true, 'release'),
            // The repo's servers (the MCP tab: Codemagic…) and the atelier.
            '--mcp-config',
            draft.mcpConfig(
              releaseFolderId,
              folder,
              {
                phase: 'release',
                session,
                server: mcpServerPath(),
                dbPath: process.env['ATELIER_BASE'] ?? '',
              },
              figma.servers,
            ),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            ...(plugin ? ['--plugin-dir', plugin] : []),
            '--dangerously-skip-permissions',
            // Last: `--allowedTools` is variadic (see openTerminal).
            releases.releaseKickoff(id, p.name),
          ],
          cols: 120,
          rows: 32,
          env: { ...draft.SESSION_ENV, ...figma.env, ...projectSecrets(project) },
          mask: secretMask(project),
        },
        (text) => toAllWindows('term:onData', key, text),
        (code) => {
          draft.clearSecretsFile(releaseFolderId)
          closeOutRelease(id, tr('main.release.sessionEnded'))
          toAllWindows('term:onExit', key, code)
        },
      )
      return { ok: true, reason: '', id }
    } catch (e) {
      const reason = tr('main.release.notStarted', { error: e instanceof Error ? e.message : String(e) })
      closeOutRelease(id, reason)
      return { ok: false, reason }
    }
  }

  ipcMain.handle('release:start', (_e, project: string, tickets: string[]) => startRelease(project, tickets))

  /** Stop a release: it's marked failed, its session cut, its folder removed. */
  ipcMain.handle('release:stop', (_e, id: number) => {
    releases.finishRelease(id, 'failed', tr('main.release.stoppedByYou'))
    terminal.close(RELEASE_TERMINAL_KEY(id))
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

  /** A release, for its view. */
  ipcMain.handle('release:read', (_e, id: number) => {
    const l = releases.release(id)
    if (!l) return null
    return {
      ...l,
      name: releaseName(l.created_at),
      tickets: releases.ticketsOfRelease(id),
      alive: terminal.alive().includes(RELEASE_TERMINAL_KEY(id)),
    }
  })

  // A finished release (via `release_finish`) is tidied up once the agent has
  // finished its turn: its session is no longer needed, nor its folder. A
  // release "running" at startup lost its session with the previous atelier.
  for (const l of releases.runningReleases())
    if (!terminal.alive().includes(RELEASE_TERMINAL_KEY(l.id)))
      closeOutRelease(l.id, tr('main.release.atelierStopped'))
  setInterval(() => {
    for (const key of terminal.alive()) {
      const id = releaseIdFromKey(key)
      if (id === null) continue
      const l = releases.release(id)
      if (!l || l.state === 'running') continue
      if (draft.busySessions(RELEASE_FOLDER_ID(id)).length > 0) continue
      terminal.close(key)
      closeOutRelease(id, '')
      toAllWindows('term:onExit', key, 0)
    }
  }, 1500)

  // ── Creating a project with the AI (.scratch/onboarding-tickets/issues/15) ─

  /**
   * The creation session's conversation, read from its transcript where we
   * left it. The screen gets it whole on every poll: it's a conversation, not
   * a workflow's thousands of events.
   */
  const creationConversations = new Map<string, { path: string | null; offset: number; state: ConversationState }>()
  const conversationOf = (session: string): ConversationState => {
    let c = creationConversations.get(session)
    if (!c) {
      c = { path: null, offset: 0, state: newConversation() }
      creationConversations.set(session, c)
    }
    c.path ??= transcript.transcriptPath(session)
    if (c.path) {
      const r = thread.newLines(c.path, c.offset)
      // Rewritten: `newLines` reread it from the start, so do we.
      if (r.restarted) c.state = newConversation()
      for (const l of r.lines) ingestConversation(c.state, l)
      c.offset = r.offset
    }
    return c.state
  }

  /** A repo's GitHub slug, read at most every half-minute: the screen polls. */
  const slugCache = new Map<string, { at: number; slug: string | null }>()
  const cachedSlug = (path: string): string | null => {
    const hit = slugCache.get(path)
    if (hit && Date.now() - hit.at < 30_000) return hit.slug
    const slug = githubSlug(path)
    slugCache.set(path, { at: Date.now(), slug })
    return slug
  }

  /** The departure a call is for: an import says so, everything else is a creation. */
  const modeOf = (m: unknown): CreationMode => (m === 'import' ? 'import' : 'create')

  /** Everything the creation screen shows, read from the facts. */
  const creationStatus = (c: CreationRow) => {
    const key = CREATION_TERMINAL_KEY(c.id)
    const folderId = CREATION_FOLDER_ID(c.id)
    const alive = terminal.alive().includes(key)
    // A session whose terminal is dead no longer answers nor waits.
    const closed = new Set(alive || !c.session ? [] : [c.session])
    const conversation = c.session ? conversationOf(c.session) : null
    return {
      creation: c,
      decisions: creationDecisions(c.id),
      alive,
      busy: alive && draft.busySessions(folderId, closed).includes(c.session),
      asks: draft.pendingAsks(folderId, closed),
      lines: conversation?.lines ?? [],
      workedMs: conversation?.workedMs ?? 0,
      tokens: c.session ? (transcript.consumption(c.session)?.total ?? 0) : 0,
      run: creationRun(c.id),
      // What « Prêt pour un premier ticket » reads beyond the draft (ticket 17).
      declared: c.project !== '' && declaredProjects().some((x) => x.path === c.project),
      github: c.project ? cachedSlug(c.project) : null,
      sheet: c.project ? demos.projectSheet(c.project) : null,
    }
  }

  /**
   * Start (or resume) the creation session ON YOUR MESSAGE: it goes as the
   * command's last argument, like every kickoff here — typing it into a TUI
   * not yet ready was a gamble. Same machinery as the other sessions:
   * terminal, role in the system prompt, the atelier's MCP server alone,
   * hooks. Its folder is empty and belongs to Jarvis: it creates nothing.
   */
  const startCreationSession = (c: CreationRow, message: string): void => {
    const key = CREATION_TERMINAL_KEY(c.id)
    const folderId = CREATION_FOLDER_ID(c.id)
    mkdirSync(draft.folderOf(folderId), { recursive: true })
    // The MCP server reads the catalogue there: it can't import it.
    writeFileSync(join(draft.folderOf(folderId), 'mcp-catalogue.json'), JSON.stringify(catalogueForSessions()), 'utf8')
    // An import runs IN the project's folder, read-only; a creation in an empty one of Jarvis's.
    const importing = c.mode === 'import'
    const cwd = importing ? c.project : c.folder || join(app.getPath('userData'), 'creations', folderId)
    if (!importing) mkdirSync(cwd, { recursive: true })
    // A new folder of Jarvis's: without this, Claude Code waits on « Do you trust this folder? ».
    if (!importing && cwd.startsWith(join(app.getPath('userData'), 'creations'))) trustFolder(cwd)
    // A session killed before its first turn has nothing to resume.
    const resuming = c.session !== '' && transcript.transcriptExists(c.session)
    const session = resuming ? c.session : randomUUID()
    setCreationSession(c.id, session, cwd)
    const note = resuming ? draft.takeResumeNote(folderId, session) : null
    const prompt = resuming
      ? [note, message].filter(Boolean).join('\n\n')
      : importing
        ? message
        : `${CREATION_KICKOFF}\n\n${message}`
    const plugin = pluginDir()
    // Figma first (methods/creation.md): every account with an MCP access is
    // there from the start, so the design is read as soon as its link is
    // attached, before the parts are proposed.
    const accounts = figmaAccounts()
    const drafted = creationDecisions(c.id)
      .filter((x) => x.key.startsWith('figma.') && isFigmaLink(x.value))
      .map((x) => ({ name: x.label || x.value, link: x.value, account: figmaAccountOfData(x.data) ?? accountOfLink(null, accounts) }))
    const already = projectDesigns(importing ? c.project : '').filter((f) => !drafted.some((d) => d.link === f.link))
    const figma = figmaForSession([...drafted, ...already], true)
    terminal.open(
      key,
      {
        cwd,
        command: 'claude',
        args: [
          ...(resuming ? ['--resume', session] : ['--session-id', session]),
          '--append-system-prompt', [importing ? importRole() : creationRole(), workflowsNote(plugin ? workflowSheets(plugin).map((f) => f.name) : []), figma.note].filter(Boolean).join('\n\n'),
          '--allowedTools', CREATION_ALLOWED_TOOLS,
          // It creates nothing: no writing, no shell, removed from its context.
          '--disallowedTools', CREATION_DENIED_TOOLS,
          '--settings', draft.settingsFile(folderId, false, 'creation'),
          '--mcp-config',
          draft.mcpConfig(
            folderId,
            cwd,
            {
              phase: 'creation',
              session,
              server: mcpServerPath(),
              dbPath: process.env['ATELIER_BASE'] ?? '',
            },
            figma.servers,
          ),
          '--strict-mcp-config',
          '--setting-sources', 'project',
          ...(plugin ? ['--plugin-dir', plugin] : []),
          '--dangerously-skip-permissions',
          // Last: `--disallowedTools` is variadic (see openTerminal).
          prompt,
        ],
        cols: 120,
        rows: 32,
        env: { ...draft.SESSION_ENV, ...figma.env },
      },
      (text) => toAllWindows('term:onData', key, text),
      (code) => {
        draft.clearBusy(folderId, session)
        draft.clearAsks(folderId, session)
        toAllWindows('term:onExit', key, code)
      },
    )
  }

  /** The open draft and its session, as the screen shows them; opening the screen makes the draft. */
  ipcMain.handle('creation:read', (_e, mode?: CreationMode) => creationStatus(openCreation(modeOf(mode))))

  /** Your message: to the running session, or starting (resuming) it. */
  ipcMain.handle('creation:send', (_e, text: string, mode?: CreationMode) => {
    const message = String(text ?? '').trim()
    if (!message) return { ok: false, reason: '' }
    const c = openCreation(modeOf(mode))
    if (c.mode === 'import' && !c.project) return { ok: false, reason: tr('import.folder.first') }
    const key = CREATION_TERMINAL_KEY(c.id)
    try {
      if (terminal.alive().includes(key)) terminal.send(key, message)
      else startCreationSession(c, message)
      return { ok: true, reason: '' }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  })

  /**
   * A value corrected on the right: kept, by you, and the session hears of it
   * as a message — now if it runs, otherwise when it resumes.
   */
  ipcMain.handle('creation:edit', (_e, key: string, value: string, mode?: CreationMode) => {
    const c = openCreation(modeOf(mode))
    const r = applyEdit(creationDecisions(c.id), key, value)
    if (!r.ok) return r
    // An imported project's folders don't move: it is described as it is.
    if (c.mode === 'import' && parseKey(key)?.kind === 'part') return { ok: false, reason: 'unknown' }
    if (c.mode === 'import' && key === 'project.location') return { ok: false, reason: 'unknown' }
    keepDecision(c.id, key, r.decision.value)
    // A part of the sheet you corrected is accepted: it enters the real sheet.
    const k = parseKey(key)
    if (c.mode === 'import' && k?.kind === 'sheet') demos.writeSheetPart(c.project, k.part, r.decision.value, tr('import.sheet.corrected'))
    const termKey = CREATION_TERMINAL_KEY(c.id)
    const folderId = CREATION_FOLDER_ID(c.id)
    if (terminal.alive().includes(termKey)) terminal.send(termKey, r.message)
    else if (c.session) draft.setResumeNote(folderId, c.session, [draft.takeResumeNote(folderId, c.session), r.message].filter(Boolean).join('\n\n'))
    return { ok: true, reason: '' }
  })

  /** Interrupt the session's turn, as Esc does in its terminal. */
  ipcMain.handle('creation:stop', (_e, mode?: CreationMode) => terminal.interrupt(CREATION_TERMINAL_KEY(openCreation(modeOf(mode)).id)))

  /** Start over: the session stops, the draft is abandoned; nothing was created. */
  ipcMain.handle('creation:restart', (_e, mode?: CreationMode) => {
    const c = openCreation(modeOf(mode))
    const key = CREATION_TERMINAL_KEY(c.id)
    terminal.close(key)
    if (c.session) {
      draft.clearBusy(CREATION_FOLDER_ID(c.id), c.session)
      draft.clearAsks(CREATION_FOLDER_ID(c.id), c.session)
    }
    abandonCreation(c.id)
    toAllWindows('term:onExit', key, 0)
  })

  // ── Creating the project for real (.scratch/onboarding-tickets/issues/16) ─

  // A run cut off with the previous Jarvis: its step failed, the draft is open again.
  recoverInterruptedCreations(`\n${tr('creation.run.interrupted')}`)

  /**
   * Run a draft's plan from a step: the main process does it, never the
   * session. Each step lands in the database as it starts and ends; the
   * screen reads it like the rest.
   */
  const runCreation = (id: number, from: number): void => {
    const c = creation(id)
    const run = creationRun(id)
    if (!c || !run) return
    const steps = run.steps.map(({ position: _p, state: _s, code: _c, output: _o, started_at: _a, ended_at: _e, ...spec }) => spec)
    // What already went through, for the proofs (the commit, the repo).
    const previous: Record<string, StepOutcome> = {}
    for (const x of run.steps.slice(0, from))
      if (x.state === 'done' || x.state === 'skipped') previous[x.id] = { state: x.state, code: x.code, output: x.output }
    const r = pluginDir()
    const workflowNames = r ? workflowSheets(r).map((f) => f.name) : []
    setCreationState(id, 'creating')
    void execute(steps, c.project, from, {
      run: spawnRunner,
      decisions: () => creationDecisions(id),
      declare: (outputs) => declareCreated(id, c.project, creationDecisions(id), steps, outputs, workflowNames),
      tickets: () => createFirstTickets(id, c.project, creationDecisions(id)),
      report: (i, x) => {
        const now = new Date().toISOString()
        setCreationStep(id, i, x.state === 'running' ? { ...x, started_at: now, ended_at: null } : { ...x, ended_at: now })
      },
    }, previous)
      .then(({ failed }) => setCreationState(id, failed === null ? 'created' : 'open'))
      .catch(() => setCreationState(id, 'open'))
  }

  /**
   * « Créer »: the dialog was the only authorization. The plan is read again
   * from the draft; if it is not the list you just read (the session wrote
   * meanwhile), nothing runs.
   */
  ipcMain.handle('creation:create', (_e, github: boolean, shownCommands: string[]) => {
    const c = openCreation()
    if (c.state !== 'open') return { ok: false, reason: 'state' }
    const decisions = creationDecisions(c.id)
    const env = Object.fromEntries(tokenVarsOf(decisions).map((v) => [v, Boolean(process.env[v])]))
    const plan = planOf(decisions, { github: !!github, home: homedir(), env })
    if (plan.missing.length > 0) return { ok: false, reason: 'missing' }
    const commands = plan.steps.map((x) => x.command)
    if (JSON.stringify(commands) !== JSON.stringify(shownCommands)) return { ok: false, reason: 'changed' }
    saveCreationRun(c.id, plan.steps, plan.todos)
    setCreationState(c.id, 'creating', { project: plan.root, github: !!github })
    // The session's tools refuse while it runs: nothing changes under the run.
    runCreation(c.id, 0)
    return { ok: true, reason: '' }
  })

  /** Resume at the step that failed, once you fixed its cause. */
  ipcMain.handle('creation:resume', () => {
    const c = openCreation()
    const failed = creationRun(c.id)?.steps.find((x) => x.state === 'failed')
    if (c.state !== 'open' || !failed) return { ok: false, reason: 'state' }
    runCreation(c.id, failed.position)
    return { ok: true, reason: '' }
  })

  /** A box you checked: done by you. */
  ipcMain.handle('creation:todo', (_e, todo: string, done: boolean) => setCreationTodo(openCreation().id, todo, !!done))

  /** Close a created project's screen: the next « Nouveau projet » starts empty. */
  ipcMain.handle('creation:close', () => {
    const c = openCreation()
    if (c.state !== 'created') return
    const key = CREATION_TERMINAL_KEY(c.id)
    terminal.close(key)
    if (c.session) {
      draft.clearBusy(CREATION_FOLDER_ID(c.id), c.session)
      draft.clearAsks(CREATION_FOLDER_ID(c.id), c.session)
    }
    setCreationState(c.id, 'closed')
    toAllWindows('term:onExit', key, 0)
  })

  // ── Importing a project with the AI (.scratch/onboarding-tickets/issues/17) ─

  /** The session hears of a change made on screen: now if it runs, otherwise when it resumes. */
  const tellSession = (c: CreationRow, message: string): void => {
    const key = CREATION_TERMINAL_KEY(c.id)
    const folderId = CREATION_FOLDER_ID(c.id)
    if (terminal.alive().includes(key)) terminal.send(key, message)
    else if (c.session) draft.setResumeNote(folderId, c.session, [draft.takeResumeNote(folderId, c.session), message].filter(Boolean).join('\n\n'))
  }

  /**
   * The folder chosen: the draft starts from what it and the detection say
   * (shared/import.ts, seedImport), and the session starts reading it. A
   * project already in Jarvis keeps its sub-project choices and workflow.
   */
  ipcMain.handle('creation:importFolder', (_e, path: string) => {
    const c = openCreation('import')
    if (c.session) return { ok: false, reason: tr('import.folder.started') }
    const folder = String(path ?? '')
    if (!pickedFolder(folder, false).isRepo) return { ok: false, reason: tr('setup.folder.notGit') }
    const seeds = seedImport({
      path: folder,
      name: basename(folder),
      slug: githubSlug(folder),
      rows: foundOf(folder),
      servers: mcp.read(folder).servers,
    })
    // Never left empty: the project's own choice, or Jarvis's default (superpowers); you change it on screen.
    const chosen = workflowChoice(folder)?.byDefault
    const names = pluginDir() ? workflowSheets(pluginDir()!).map((f) => f.name) : []
    const workflow = chosen ?? (names.includes('superpowers') ? 'superpowers' : names[0])
    if (workflow)
      seeds.push({ key: 'project.workflow', label: '', value: workflow, why: tr(chosen ? 'import.seed.workflow' : 'import.seed.workflowDefault'), state: 'proposed', by: 'ai', data: '' })
    setCreationProject(c.id, folder)
    seedDecisions(c.id, seeds)
    try {
      startCreationSession({ ...c, project: folder }, IMPORT_KICKOFF(folder))
      return { ok: true, reason: '' }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  })

  /** The imported project's folders, as « Ce qu'on a trouvé » walks them. */
  ipcMain.handle('creation:folders', (_e, mode?: CreationMode) => {
    const c = openCreation(modeOf(mode))
    // A project being created: its folders once Jarvis starts making them.
    if (c.mode === 'create' && c.state !== 'creating' && c.state !== 'created') return []
    return c.project ? folderTree(c.project) : []
  })

  /** A sub-project checked or unchecked in the tree: your decision, and the session hears it. */
  ipcMain.handle('creation:keepPart', (_e, key: string, kept: boolean) => {
    const c = openCreation('import')
    const dec = creationDecisions(c.id).find((x) => x.key === key)
    const part = dec ? importedPartOf(dec) : null
    if (!dec || !part || part.kept === kept) return
    setDecisionData(c.id, key, JSON.stringify({ ...part, kept }))
    tellSession(c, keptMessage(dec, kept))
  })

  /** A folder the detection missed, checked in the tree: it becomes a sub-project, yours. */
  ipcMain.handle('creation:addFolder', (_e, path: string) => {
    const c = openCreation('import')
    if (!c.project) return
    const decisions = creationDecisions(c.id)
    if (decisions.some((x) => importedPartOf(x)?.scope === path)) return
    const scope = addedScope(c.project, path)
    const taken = new Set(decisions.flatMap((x) => (parseKey(x.key)?.kind === 'part' ? [x.key.slice('part.'.length)] : [])))
    const seeds = partSeeds({ ...scope, kept: true, added: true }, partIdOf(path, taken), basename(c.project))
    addDecisions(c.id, seeds.map((x) => ({ ...x, state: 'kept', by: 'you' })))
    tellSession(c, addedMessage(path, scope.stacks.map((h) => h.stack).filter((x) => x !== '—').join(' + ')))
  })

  /**
   * A proposal accepted as it is. A part of the sheet enters the project's
   * real sheet, with its history under « setup ».
   */
  ipcMain.handle('creation:accept', (_e, key: string, mode?: CreationMode) => {
    const c = openCreation(modeOf(mode))
    const dec = creationDecisions(c.id).find((x) => x.key === key)
    if (!dec) return
    acceptDecision(c.id, key)
    const part = key.slice('sheet.'.length)
    if (c.mode === 'import' && key.startsWith('sheet.') && isSheetPart(part)) demos.writeSheetPart(c.project, part, dec.value, dec.why)
  })

  /** What « Ajouter le projet » would write in the repo, with the exact content. */
  ipcMain.handle('creation:repoWrites', () => {
    const c = openCreation('import')
    return c.project ? repoWrites(c.project, creationDecisions(c.id)) : []
  })

  /** « Ajouter le projet »: the project enters Jarvis; the repo is written only if you ticked it. */
  ipcMain.handle('creation:addProject', (_e, writeInRepo: boolean) => {
    const c = openCreation('import')
    const root = pluginDir()
    try {
      const r = addImportedProject(c.id, {
        slug: slugOf(c.project),
        workflows: root ? workflowSheets(root).map((f) => f.name) : [],
        writeInRepo: writeInRepo === true,
      })
      if (r.ok) {
        // Its work is done: the session stops, the project is in Jarvis.
        terminal.close(CREATION_TERMINAL_KEY(c.id))
        if (c.session) {
          draft.clearBusy(CREATION_FOLDER_ID(c.id), c.session)
          draft.clearAsks(CREATION_FOLDER_ID(c.id), c.session)
        }
      }
      return r.ok ? { ok: true, reason: '', project: c.project } : { ok: false, reason: r.reason, project: '' }
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : String(e), project: '' }
    }
  })

  // A demo "running" at startup lost its session with the previous atelier:
  // it goes back to the head of the queue.
  demos.requeueInterrupted()
  setInterval(() => {
    if (queueBusy) return
    queueBusy = true
    advanceQueue()
      .catch((e) => console.log('[atelier] file des démos :', e instanceof Error ? e.message : String(e)))
      .finally(() => {
        queueBusy = false
      })
    // A value a session created (secret_set): encrypted now, its plain copy already deleted.
    for (const x of takePendingSecrets()) {
      secrets.setSecret(electronCipher, x.scope, x.project, x.name, x.value)
      if (x.scope === 'studio') secrets.linkStudioSecret(x.project, x.name, true)
    }
  }, 1500)

  /** A ticket's demo, all attempts, and its rank in the queue. */
  ipcMain.handle('demo:read', (_e, ticket: string) => {
    const l = demos.demosOf(ticket)
    return {
      skill: localTicket(ticket)?.driver === 'skill',
      queueRank: queueRank(demos.activeDemos(), ticket),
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

  /** Your answer to what the demo saw: the next attempt resumes its conversation with it. */
  ipcMain.handle('demo:reply', (_e, ticket: string, text: string) => {
    const reply = String(text ?? '').trim()
    if (!reply) return { ok: false, reason: '' }
    if (!localTicket(ticket)?.worktree) return { ok: false, reason: tr('main.noWorktreeYet') }
    return demos.enqueueReply(ticket, reply) ? { ok: true, reason: '' } : { ok: false, reason: tr('main.demo.alreadyRunning') }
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
    if (demos.activeDemos().some((x) => x.state === 'running')) return { ok: false, reason: tr('main.demo.anotherRunning') }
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

  /** "Lancer la démo maintenant": it jumps the queue; the one running isn't cut off. */
  ipcMain.handle('demo:start', (_e, ticket: string) => {
    const t = localTicket(ticket)
    if (!t?.worktree) return { ok: false, reason: tr('main.noWorktreeYet') }
    return demos.jumpQueue(ticket)
      ? { ok: true, reason: '' }
      : { ok: false, reason: tr('main.demo.alreadyRunning') }
  })

  // ── The PR (decision 015) ───────────────────────────────────────────────

  /** "BAS-1": the prefix comes from the project's name, as on screen. */
  const displayIdOf = (t: TicketRow): string => {
    const p = declaredProjects().find((x) => x.path === t.project)
    return shortId(p?.name ?? t.project.split('/').pop() ?? '', t.number)
  }

  /**
   * A preview of a ticket's PR: title, body, branch, base and lesson, built
   * from what the atelier already has — the request, the workflow's last word
   * (or the spec), the journal, the demo, `git log`. Nothing is sent.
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

    const workflowSession = sessionFor(t.id, WORKFLOW)
    const mask = secretMask(t.project)
    const summary = workflowSession ? redact(transcript.lastMessage(workflowSession.id) ?? '', mask) || null : null
    const demoSession = sessionFor(t.id, DEMO)
    const demoSummary = demoSession ? redact(transcript.lastMessage(demoSession.id) ?? '', mask) || null : null
    const f = workflowSheetOf(t)
    const specPattern = f?.keep.find((g) => /spec/i.test(g))
    const spec = specPattern ? (latestVersion(t.id, specPattern)?.content ?? null) : null
    const journal = workflowReadingOf(t)?.journal?.text ?? ''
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
        spec,
        tests: extractTests([summary ?? '', journal]),
        steps,
        rulings: extractRulings(journal),
        commits,
      }),
      branch: currentBranch,
      base,
      commits: commits.length,
      // What's lying around uncommitted won't go into the PR: say so.
      uncommitted: (repoState?.changes ?? []).length,
      lesson: extractLesson(summary ?? '') ?? extractLesson(demoSummary ?? ''),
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
        setTicketPR(t.id, r.number, r.url, r.state)
        prStateReadAt.set(t.id, Date.now())
      }
      return r
    },
  )

  /**
   * A PR's state and its CI are reread from GitHub, but not on every poll: at
   * most once a minute per ticket, in the background. A merged PR no longer
   * changes.
   */
  const prStateReadAt = new Map<string, number>()
  const refreshPrState = (t: TicketRow): void => {
    if (!t.pr_url || t.pr_state === 'MERGED') return
    const lastRead = prStateReadAt.get(t.id) ?? 0
    if (Date.now() - lastRead < 60_000) return
    prStateReadAt.set(t.id, Date.now())
    void readPr(t.worktree, t.pr_url).then((r) => {
      if (r && (r.state !== t.pr_state || r.ci !== (t.pr_ci ?? ''))) setPRState(t.id, r.state, r.ci)
    })
  }

  // ── A project's sheet (decision 012) ────────────────────────────────────
  ipcMain.handle('projectSheet:read', (_e, project: string) => demos.projectSheet(project))
  ipcMain.handle('projectSheet:write', (_e, project: string, f) => demos.writeProjectSheet(project, f))
  // Who proposed each change, phrased as it reads: "Toi", "Démo de BAS-44".
  ipcMain.handle('projectSheet:history', (_e, project: string) =>
    demos.sheetHistory(project).map((m) => {
      const t = m.ticket ? localTicket(m.ticket) : null
      const ident = t ? displayIdOf(t) : ''
      const source =
        m.source === 'demo'
          ? tr('main.sessions.demo')
          : m.source === 'release'
            ? tr('main.author.release')
            : m.source === 'setup'
              ? tr('main.author.setup')
              : tr('main.author.session')
      const author =
        m.source === 'main' ? tr('main.author.you') : ident ? tr('main.author.of', { source, ident }) : source
      return { ...m, author }
    }),
  )
  ipcMain.handle('projectSheet:revert', (_e, id: number) => demos.revertChange(id))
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

  /** The repo's workflow sheets, by name. */
  ipcMain.handle('workflowSheets:names', () => {
    const r = pluginDir()
    return r ? workflowSheets(r).map((f) => f.name) : []
  })

  /**
   * « Les workflows » of a project: the atelier's sheets, what was chosen
   * (null: nothing yet, every sheet), and the skills its repo already carries.
   */
  ipcMain.handle('workflows:project', (_e, project: string) => {
    const r = pluginDir()
    return {
      sheets: r ? workflowSheets(r).map(summaryOf) : [],
      choice: workflowChoice(project),
      skills: repoSkills(project),
    }
  })
  ipcMain.handle('workflows:set', (_e, project: string, choice: WorkflowChoice) => setWorkflowChoice(project, choice))
  /** What « Lancer » offers on a ticket of the project, the default first. */
  // With the route (chain.yaml), there is no workflow to choose: « Lancer » starts the route.
  ipcMain.handle('workflows:launchable', (_e, project: string) => (routeChain() ? [] : launchableOf(project)))

  /**
   * The board: each ticket's board state and progress. Read from facts on
   * every call — the database, live terminals, hook markers, workflow files —
   * and never stored.
   */
  ipcMain.handle('tickets:board', () => {
    const aliveKeys = new Set(terminal.alive())
    const allTickets = localTickets()
    for (const t of allTickets) refreshPrState(t)
    return Object.fromEntries(allTickets.map((t) => [t.id, ticketBoardStatus(t, aliveKeys)]))
  })

  ipcMain.handle('preview:close', (_e, previewId: number) => closePreview(previewId))
  ipcMain.handle('preview:open', (_e, id: string, url: string, title: string) =>
    openPreview({ ticket: id, url, title, phase: '' }),
  )
  /**
   * What a ticket's two sessions receive BEFORE they start.
   *
   * This is the only place it can be read: the role goes in the system prompt,
   * so it's shown nowhere, and the kickoff goes as a command argument. We spent
   * a day guessing what the sessions really read.
   */
  ipcMain.handle('prompts:preview', (_e, type: TicketType) => {
    const demo = {
      name: tr('main.sessions.demo'),
      role: demos.demoRole(PLACEHOLDER_SHEET),
      kickoff: demos.demoKickoff({ attempt: 1, screenshotDir: '<dossier du ticket>/demo' }),
      tools: 'Read, Grep, Glob, Bash, Skill, AskUserQuestion',
      canWrite: false,
    }
    const f = workflowSheetOf(null)
    return [
      {
        name: tr('main.sessions.cleanup'),
        role: cleanupRole(type, PLACEHOLDER_SHEET),
        kickoff: CLEANUP_KICKOFF,
        tools: 'Read, Grep, Glob, Write, Edit, Agent, Skill, AskUserQuestion',
        canWrite: false,
      },
      ...(f
        ? [
            {
              name: tr('main.sessions.workflow', { name: f.name }),
              role: workflowRole(f, PLACEHOLDER_SHEET),
              kickoff: workflowKickoff(f, type),
              tools: 'Read, Grep, Glob, Write, Edit, Bash, Agent, Skill, AskUserQuestion',
              canWrite: true,
            },
          ]
        : []),
      demo,
    ]
  })

  /**
   * The thread of a ticket's session (the workflow, or the cleanup): who is
   * working, and on what. It comes from its transcript and its subagents' —
   * from Claude Code, not the workflow — read from where we left off. `from` is
   * the number of events already received. The sheet's `stages` title the
   * readable view's chapters.
   */
  ipcMain.handle('thread:read', (_e, ticket: string, from = 0, phase: SessionPhase = WORKFLOW) => {
    const t = localTicket(ticket)
    const s = t ? sessionFor(ticket, phase) : null
    // A ticket carried by jarvis:ticket: its step skills and its named subagents title the phases.
    const stages =
      t?.driver === 'skill'
        ? { plan: 'Plan', implement: 'Code', review: 'Relecture', 'foundation-update': 'Fondation', demo: 'Démo' }
        : ((t?.workflow ? workflowSheetOf(t)?.stages : null) ?? {})
    // Its fresh-eyes subagents, by the description the skill gives them.
    const subagentStages =
      t?.driver === 'skill' ? { Relecture: 'Relecture', Fondation: 'Fondation', Scénario: 'Démo', Démo: 'Démo' } : {}
    if (!t || !s) return { generation: '', total: 0, events: [], stages, subagentStages }
    return { ...redactDeep(thread.readThread(s.id, from, threadSettingsOf(t)), secretMask(t.project)), stages, subagentStages }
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
      commits: t?.worktree ? await repo.commitsAhead(t.worktree).catch(() => 0) : 0,
      life: t?.driver === 'skill' ? { state: t.life_state ?? '', note: t.life_note ?? '', at: t.life_at ?? null } : null,
      used: s ? transcript.spells(s.id) : {},
      skills: skillsOfPlugin(),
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

  /** All versions of a kept document, oldest to newest. */
  ipcMain.handle('documents:versions', (_e, ticket: string, path: string) =>
    versions(ticket, path),
  )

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

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// A session left behind would keep consuming the quota.
app.on('before-quit', () => {
  // Close the rows BEFORE killing the terminals: `close` cuts the exit
  // callback, so nobody would do it afterwards. A session left open in the
  // database on a dead process would suggest, on the next launch, work in
  // progress — exactly what we just fixed on the display side.
  for (const key of terminal.alive()) {
    const ticket = termTicket(key)
    const s = sessionFor(ticket, termPhase(key))
    if (!s) continue
    // A workflow's session stays OPEN: quitting the atelier doesn't end it.
    // Closed, it would turn "to review" on the next launch; open on a dead
    // terminal, it's a paused session, waiting on you.
    if (termPhase(key) !== WORKFLOW) closeSession(s.id)
    else finishCapture(ticket)
    // This session's questions die with it: their hook is a child process, it
    // goes too. Leaving them would mean answering into the void.
    draft.clearAsks(ticket, s.id, true)
    draft.clearBusy(ticket, s.id)
  }
  terminal.closeAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
