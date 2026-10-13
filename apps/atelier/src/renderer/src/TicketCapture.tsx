import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  X,
  CirclePlay,
  ChevronDown,
  CornerDownRight,
  FileText,
  FolderTree,
  Frame,
  GitCompareArrows,
  ListChecks,
  PenLine,
  ScrollText,
  Smartphone,
  Check,
  Clipboard,
  EyeOff,
  FolderOpen,
  GitBranch,
  Globe,
  Maximize2,
  MoreHorizontal,
  PanelBottom,
  PanelRight,
  Play,
  Plus,
  RotateCcw,
  Square,
  SquareArrowOutUpRight,
  Terminal as TerminalIcon,
  ListX,
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowLeftRight,
  Columns2,
  Undo2,
  GitPullRequest,
  type LucideIcon,
  GitCommitHorizontal,
  Clock,
  AlignLeft,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import {
  model,
  TEMPLATES,
  split,
  join,
  criteria,
  type TicketType,
} from '../../shared/templates'
import {
  DEMO,
  TICKET,
  CLEANUP,
  shellKey,
  termKey,
  WORKFLOW,
  ROUTE_STEPS,
  isRouteStep,
  type Ask,
  type SessionPhase,
  type RouteStep,
  type TicketPhase,
} from '../../shared/entities'
import type { BoardStatus } from '../../shared/board'
import { formatDuration, shortId, formatTokens } from '../../shared/format'
import { splitLiveAsks } from '../../shared/questions'
import { Copyable, Ident, Shortcut } from '@/components/design/misc'
import { StateLabel, StateIcon, prStateOf, type StateName } from '@/components/design/state'
import { StageProgress } from '@/components/design/progress'
import { Banner } from '@/components/design/banner'
import { PropertyGroup, Property } from '@/components/design/properties'
import { TypeIcon } from '@/components/design/type'
import { OpenWithItems } from '@/components/design/openWith'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { t } from '../../shared/i18n'

/** What the workflow wrote, as `ticket:content` returns it. */
type WorkflowRead = Awaited<ReturnType<Window['atelier']['ticketContent']>>['workflow']

/**
 * The ticket as it reads: what was validated, then what was discovered along
 * the way back in the old phases — with the phase that found it.
 */
function withAmendments(base: string, amendments: { phase: string; text: string; at: string }[]): string {
  if (amendments.length === 0) return base
  const lines = amendments
    .map((a) => `- **${a.phase}**, ${a.at.slice(0, 16).replace('T', ' ')} — ${a.text}`)
    .join('\n')
  return `${base}\n\n## Découvert en route\n\n${lines}\n`
}

/** A ticket's two sessions, on screen: their name. */
const SESSION_NAMES: Record<SessionPhase, string> = {
  cleanup: t('ticketCapture.sessionNames.cleanup'),
  workflow: t('ticketCapture.sessionNames.workflow'),
  plan: t('ticketCapture.sessionNames.plan'),
  implement: t('ticketCapture.sessionNames.implement'),
  review: t('ticketCapture.sessionNames.review'),
  foundation: t('ticketCapture.sessionNames.foundation'),
  demo: t('ticketCapture.sessionNames.demo'),
  ticket: t('ticketCapture.sessionNames.ticket'),
}
/** What remains after a session stops, said before cutting it. */
const AFTER_STOP: Record<SessionPhase, string> = {
  workflow: t('ticketCapture.afterStop.workflow'),
  demo: t('ticketCapture.afterStop.demo'),
  cleanup: t('ticketCapture.afterStop.cleanup'),
  plan: t('ticketCapture.afterStop.plan'),
  implement: t('ticketCapture.afterStop.implement'),
  review: t('ticketCapture.afterStop.review'),
  foundation: t('ticketCapture.afterStop.foundation'),
  ticket: t('ticketCapture.afterStop.ticket'),
}

import QuestionDialog from './QuestionDialog'
import StepAnswerDialog from './StepAnswerDialog'
import PrDialog from './DialoguePR'
import Browser from './Browser'
import Document from './Document'
import ReadableView from './ReadableView'
import { phaseStatesOf } from './AgentsAtWork'
import { RepoTree } from './RepoPanel'
import Changes from './Changes'
import Demo from './Demo'
import FigmaView from './FigmaView'
import { Dock, TabPane, type ViewDef, type MenuEntry, type Tool } from './Dock'
import { useFigmaFiles, useFigmaAccounts, isFigmaAvailable } from './lib/figma'
import {
  DOCUMENTS,
  DOCUMENT_NAMES,
  activatePane,
  active,
  autoOpen,
  toggleSplit,
  closable,
  closeView,
  closeNeighbors,
  paneOf,
  initialLayout,
  readLayout,
  pruneViews,
  openViews,
  openView,
  placeView,
  documentShortcut,
  resizePanes,
  reopenView,
  splitView,
  moveToOtherPane,
  visible,
  neighbors,
  type Layout,
  type Document as TicketDocument,
  type View,
} from '../../shared/layout'
import { figmaChoices, isDevice, isFigmaLink, nameFromLink, isMobileProject, isWebProject, addressIn } from '../../shared/figma'
import { registerTicket, type TicketContext } from './lib/ticketActions'
import { ContextGauge, dollars, useSessionUsage, useContextWindow } from './SessionUsage'

/** A ticket's sections. Questions are not one: they belong to the
 *  conversation, hence to the session block. */
/** Something to name a preview tab when the session gave no title. */
const hostOf = (url: string): string => {
  try {
    const u = new URL(url)
    return u.port ? `${u.hostname}:${u.port}` : u.hostname
  } catch {
    return url
  }
}

import Terminal from './Terminal'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'

/**
 * A ticket is captured here: its draft on the left, the session filling it on
 * the right. Both write the SAME file — Claude with Write and Edit, you by
 * typing in it. That is what lets you watch the ticket fill up without
 * inventing a protocol.
 *
 * The ticket stays local. It only reaches GitHub at the end, as a record.
 */
export default function TicketCapture({
  projects,
  onResume,
  onClose,
  rightPanel,
}: {
  projects: Project[]
  /** the open ticket — it always exists, we no longer open it to create it */
  onResume: {
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  }
  onClose: () => void
  /** the right panel, driven from the top bar */
  rightPanel: boolean
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(onResume.id ?? null)
  // The repo is set at creation. The type, though, can change along the way:
  // the cleanup corrects it from the request, and we change it by hand. It is
  // reread from the database with the ticket.
  const [type, setType] = useState<TicketType>(onResume.type)
  const project = projects.find((p) => p.path === onResume.project) ?? null
  // The whole file. Title and body are extracted from it: the agent writes both.
  const [file, setFile] = useState('')
  // The pages a session put on screen. They come from the database through the
  // same poll as the ticket: a tab appears on its own when the agent calls
  // `preview`, with nothing to listen to.
  const [previews, setPreviews] = useState<
    { id: number; url: string; title: string; phase: string }[]
  >([])
  // What the workflow wrote in the worktree — its plan, its journal, its
  // progress —, reread by the same poll as the ticket. Null until a workflow
  // has been launched on this ticket.
  const [wf, setWf] = useState<WorkflowRead>(null)
  // The plan the route's plan step wrote, apart from the request: the Plan tab.
  const [routePlan, setRoutePlan] = useState('')
  // True from the first read: before that, a missing preview proves nothing.
  const [previewsLoaded, setPreviewsLoaded] = useState(false)
  // The board column and the progress, read from facts by the main process
  // (decision 010).
  const [boardState, setBoardState] = useState<BoardStatus | null>(null)
  // The PR, once open: the ticket is shipped (decision 015).
  const [pr, setPr] = useState<Awaited<ReturnType<Window['atelier']['ticketContent']>>['pr']>(null)
  const [prDialogOpen, setPrDialogOpen] = useState(false)
  // A step that stopped to wait on you (« T'attend »): what it said, and the answer dialog.
  const [stepWaiting, setStepWaiting] = useState<{ step: string; verdict: string; note: string } | null>(null)
  const [answeringStep, setAnsweringStep] = useState(false)
  useEffect(() => {
    if (!id || typeof window.atelier.routeWaiting !== 'function') return
    const read = (): void => void window.atelier.routeWaiting(id).then(setStepWaiting)
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [id])
  // The workflows the project checked (« Les workflows »), its default first:
  // the button launches the default, its menu offers the others.
  const [workflowNames, setWorkflowNames] = useState<string[]>([])
  const workflowName = workflowNames[0] ?? ''
  const projectPath = project?.path ?? ''
  useEffect(() => {
    if (!projectPath) return
    void window.atelier.launchableWorkflows(projectPath).then(setWorkflowNames)
  }, [projectPath])
  // Launching prepares the worktree before opening the session: the terminal
  // mounts only afterwards, or it would open a second session.
  const [launching, setLaunching] = useState(false)
  // Show the workflow terminal even if its session is closed: we clicked to
  // resume it.
  const [showWorkflow, setShowWorkflow] = useState(false)
  /** The title as stored: the one typed at creation. */
  const [storedTitle, setStoredTitle] = useState('')
  // Its number in the project: with the prefix, « BAS-12 ».
  const [ticketNumber, setTicketNumber] = useState<number | null>(null)
  // The questions the agent asks. A hook diverts them before the terminal;
  // until we answer, it waits.
  // Raw: as the folder gives them. See `asks`, below.
  const [rawAsks, setAsks] = useState<Ask[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  // The ticket's tab layout (#24): the open views, one or two panes, the stack
  // of closed ones. Each ticket remembers its own, in this browser: it is a
  // screen matter, not data.
  const layoutKey = `atelier.disposition.${onResume.id}`
  const [disp, setDisp] = useState<Layout>(() => {
    try {
      return readLayout(localStorage.getItem(layoutKey))
    } catch {
      return initialLayout()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(layoutKey, JSON.stringify(disp))
    } catch {
      /* storage unavailable: the layout holds for this opening only */
    }
  }, [layoutKey, disp])
  /** Open a view, or show it where it is. */
  const show = (v: View): void => setDisp((d) => openView(d, v))
  /** A tab or an icon is being dragged: the panes become targets. */
  const [dragging, setDragging] = useState(false)
  // The work area too short (session enlarged): the dock tightens.
  const [workArea, setWorkArea] = useState<HTMLDivElement | null>(null)
  const [dockCompact, setDockCompact] = useState(false)
  useEffect(() => {
    if (!workArea) return
    const ro = new ResizeObserver(() => setDockCompact(workArea.clientHeight < 280))
    ro.observe(workArea)
    return () => ro.disconnect()
  }, [workArea])
  // The ticket's Figma screen and the project's Figma files decide the tools
  // at the bottom of the bar. The sheet only gives the Browser its first
  // address, the one written in « Lancer ».
  const [figmaLink, setFigmaLink] = useState('')
  const [browserAddress, setBrowserAddress] = useState('')
  const projectFigmaFiles = useFigmaFiles(onResume.project)
  const figmaAccounts = useFigmaAccounts()
  useEffect(() => {
    void window.atelier
      .projectSheet(onResume.project)
      .then((f) => setBrowserAddress(f ? addressIn(f.launch) : ''))
      .catch(() => setBrowserAddress(''))
  }, [onResume.project])
  // Bumped when the agent writes — and only the agent. That is what tells
  // « it just arrived » from « I am typing ».
  const [writing, setWriting] = useState(false)
  // The FIRST read of a ticket being opened is not a write: it is what was
  // already there.
  const firstRead = useRef(true)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The typing veil: « it just arrived », as opposed to « it was there ». */
  const flash = (): void => {
    setWriting(true)
    if (flashTimer.current) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setWriting(false), 1600)
  }
  // The cleanup session's id. Not the ticket's: that column keeps the LATEST
  // session, which may be the workflow's.
  const [session, setSession] = useState('')
  // Has the cleanup started (or is it to resume)? Mounts its terminal.
  const [started, setStarted] = useState(false)
  // The sheet slides down before disappearing. Without that it vanishes at
  // once, and you no longer know where it came from or where it went.
  const [closing, setClosing] = useState(false)
  // The ticket's sessions: its cleanup, then its workflow. Each has its
  // terminal, its role and its transcript.
  const [sessions, setSessions] = useState<
    { id: string; phase: SessionPhase; started_at: string; ended_at: string | null }[]
  >([])
  const [termStates, setTermStates] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  // A question whose session is closed waits for no one: no card, no
  // « Répondre », no « t'attend ». The folder does not necessarily change when
  // a session dies; the session list, reread every 1.5 s, does.
  const asks = useMemo(
    () =>
      splitLiveAsks(
        rawAsks,
        new Set(sessions.filter((x) => x.ended_at !== null).map((x) => x.id)),
      ).live,
    [rawAsks, sessions],
  )
  const [sessionTab, setSessionTab] = useState<SessionPhase | string>(CLEANUP)
  // Each atelier session shows in plain words (« Lisible ») or raw
  // (« Terminal »): the same session, two readings. Readable by default, and
  // the choice holds per session while the screen is open. A shell only has
  // its terminal.
  const [modes, setModes] = useState<Partial<Record<SessionPhase, 'readable' | 'terminal'>>>({})
  // The free terminals open on this ticket: shells in its worktree, for
  // everything done by hand.
  const [shells, setShells] = useState<number[]>([])
  // Two readings of the same session: what is displayed, and what was said. The
  // second is summarised, the first hides nothing. The choice is remembered.
  /**
   * Where the session sits: below the ticket, beside it, or depending on room.
   *
   * « auto » is not a refusal to choose — it is the right default on a laptop
   * sometimes plugged into a big screen. Below 1500 px, two columns give a
   * sixty-character terminal, where every line from the agent wraps.
   */
  const [placement, setPlacement] = useState<'auto' | 'bottom' | 'right'>(() => {
    // Older versions stored 'bas'/'droite'.
    const v = localStorage.getItem('atelier.dispo')
    return v === 'bottom' || v === 'bas' ? 'bottom' : v === 'right' || v === 'droite' ? 'right' : 'auto'
  })
  const [wide, setWide] = useState(() => window.innerWidth >= 1500)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1500px)')
    const f = (): void => setWide(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  const sideBySide = placement === 'right' || (placement === 'auto' && wide)

  // The tabs removed from the bar. The session goes on: we stow the tab, we
  // kill nothing — the session's icon, in the panel, brings it back.
  const [stowed, setStowed] = useState<SessionPhase[]>([])
  // The answers kept, by turn then by question. They live here and not in the
  // popup: the popup shows only one question at a time, and the side list must
  // know what is already answered.
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  // The question open right now: its turn and its index.
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  // The session shows and hides. Visible by default: it is the one working.
  // But when reading a plan you don't need it, and it took half the screen
  // even when nothing was running.
  // Opening a ticket opens its current session's terminal. Collapsing is no
  // longer remembered from one opening to the next: twice it made us believe
  // a session was not starting, while it ran behind a panel closed the day
  // before. Hiding the terminal holds for the moment you hide it.
  const [sessionVisible, setSessionVisible] = useState(true)
  // Set to true as soon as the session is opened by hand: the choice wins over
  // the rule that hides the terminal during cleanup.
  const [viewRequested, setViewRequested] = useState(false)
  /**
   * The document being corrected by hand, and its draft.
   *
   * While it is open, the poll NO LONGER OVERWRITES that document: an agent
   * writing while you correct would make the sentence under the cursor vanish.
   */
  const [editing, setEditing] = useState(false)
  const editingRef = useRef(false)
  editingRef.current = editing

  // Cleaned up or not. The database is authoritative: the cleanup sets it by
  // calling phase_done, and the screen follows.
  const [phase, setPhase] = useState<TicketPhase>(onResume.phase === 'raw' ? 'raw' : 'ready')
  // What the atelier just wrote, so it does not wake up on its own echo.
  const ours = useRef('')

  // An id, a folder, a draft laid out from the template — or resuming a
  // started ticket, whose session may still be running.
  useEffect(() => {
    let alive = true
    const openPanel = async (ticketId: string): Promise<void> => {
      const d = await window.atelier.openDraft(ticketId)
      if (!alive) return
      setAsks(d.asks)
      setId(ticketId)
      // A reopened ticket finds its worktree again: it is in the database, not the screen.
      void window.atelier.ticket(ticketId).then((t) => {
        if (!alive || !t) return
        // The title typed at creation lives in the database, not in the ticket
        // body — which is empty until the cleanup has written. Without this,
        // you opened your own ticket on a missing title.
        setStoredTitle(t.title)
        setTicketNumber(t.number ?? null)
        setFigmaLink(t.figma ?? '')
        if (t.worktree) setWorktree({ path: t.worktree, branch: t.branch })

        // A pending request opens its session right away, kickoff set in the
        // prompt: we just wrote it, it would be absurd to ask for another click
        // to see the terminal where it waits. And we SHOW it, whatever collapse
        // was kept before — otherwise it opens behind a closed panel, and
        // nothing seems to happen.
        if (t.request.trim() !== '') setStarted(true)
      })
      // A ticket whose workflow was launched opens on ITS session: that is the
      // one working, from interview to code.
      const existingWorkflow = await window.atelier.sessionForPhase(ticketId, WORKFLOW)
      if (!alive) return
      if (existingWorkflow) setSessionTab(WORKFLOW)
      // A route ticket opens on its latest step: the one working, or the last to have.
      const steps = await window.atelier.ticketSessions(ticketId)
      if (!alive) return
      const step = steps.filter((x) => isRouteStep(x.phase) || x.phase === TICKET).at(-1)
      if (step) setSessionTab(step.phase as SessionPhase)
      // A running demo comes to the front: it is the one working.
      const demo = await window.atelier.sessionForPhase(ticketId, DEMO)
      if (!alive) return
      // Only an old demo session: in a ticket session, the demo is one of its subagents.
      if (demo && demo.ended_at === null && !steps.some((x) => x.phase === TICKET)) setSessionTab(DEMO)

      // The cleanup. We show it even if it no longer runs, so the panel tells
      // the truth.
      const past = await window.atelier.sessionForPhase(ticketId, CLEANUP)
      if (!alive) return
      if (past) setSession(past.id)

      // Its terminal is still running: we reattach.
      const running = await window.atelier.liveTerminals()
      if (!alive) return
      if (running.includes(termKey(ticketId, CLEANUP))) {
        setStarted(true)
        return
      }

      // Otherwise, an interrupted cleanup resumes on its own: reopening a ticket
      // still raw means wanting it finished. Once finished, it only reopens on
      // request.
      if (!past || onResume.phase !== 'raw') return
      const ok = await window.atelier.canResumeSession(past.id)
      if (alive && ok) setStarted(true)
    }
    void openPanel(onResume.id)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Questions arrive through the folder: a hook drops them there.
  useEffect(() => {
    return window.atelier.onDraftChange((ticketId, d) => {
      if (ticketId === id) setAsks(d.asks)
    })
  }, [id])

  /**
   * The ticket comes from the DATABASE, reread regularly.
   *
   * The agent writes it through the atelier's MCP server, not by dropping
   * files: a database write does not stir a folder watcher, so we go and look.
   * What we see change triggers the typing veil — that is what tells « it just
   * arrived » from « it was already there ».
   */
  useEffect(() => {
    if (!id) return
    let alive = true
    firstRead.current = true
    const poll = (): void => {
      void window.atelier.ticketContent(id).then((c) => {
        if (!alive) return
        setPreviews(c.previews)
        setPreviewsLoaded(true)
        setWf(c.workflow)
        setRoutePlan(c.plan ?? '')
        setBoardState(c.boardState)
        setPr(c.pr ?? null)
        // Cleaned up: the cleanup says so by calling phase_done, and the main
        // process closes its session once its turn is over. The screen only
        // follows.
        setPhase(c.phase)
        setType(c.type)
        const rendered = withAmendments(c.body, c.amendments)
        if (rendered !== ours.current && !editingRef.current) {
          ours.current = rendered
          setFile(rendered)
          if (!firstRead.current) flash()
        }
        firstRead.current = false
      })
    }
    poll()
    const t = setInterval(poll, 1200)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [id])

  /** Start the cleanup without showing its terminal: we watch the ticket fill up. */
  const startCleanup = (): void => {
    if (!id || !project) return
    setFailure(null)
    show('ticket')
    setSessionTab(CLEANUP)
    setStowed((l) => l.filter((x) => x !== CLEANUP))
    setStarted(true)
    void window.atelier.startCleanup(id)
  }

  const { title: bodyTitle, body } = split(file)
  // The body is authoritative once it carries a title: that is the one the
  // agent wrote, and it replaces the provisional one.
  const title = bodyTitle.trim() || storedTitle
  const m = model(type)

  // An incoming question raises the session — it blocks the agent, so it comes
  // to the front, and the banner flags it. Without locking anything.
  // We only open on a NEW question, spotted by its id. Relying on the count
  // reopened the panel whenever the draft folder notified: collapsing it then
  // seemed to do nothing, because it expanded again right away.
  const lastAsk = useRef<string | null>(null)
  useEffect(() => {
    const q = asks[0]?.qid ?? null
    if (q === null || q === lastAsk.current) return
    lastAsk.current = q
    setSessionVisible(true)
  }, [asks])

  // The sessions and live terminals, reread regularly: a session can be born
  // or die without this screen having anything to do with it.
  useEffect(() => {
    if (!id) return
    let alive = true
    const poll = (): void => {
      void window.atelier.ticketSessions(id).then((l) => {
        if (alive)
          setSessions(
            l.map((x) => ({
              id: x.id,
              phase: x.phase as SessionPhase,
              started_at: x.started_at,
              ended_at: x.ended_at,
            })),
          )
      })
      void window.atelier.terminalStates().then((l) => alive && setTermStates(l))
    }
    poll()
    const t = setInterval(poll, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [id, started])

  const counted = criteria(file)
  useEffect(() => {
    if (!id) return
    // NEVER an empty title: until the agent has written the ticket, its body is
    // empty, and storing that emptiness erased the provisional title taken from
    // the request. A ticket without a title on the board is an unrecognisable card.
    if (title.trim() === '') return
    void window.atelier.touchTicket(id, title, counted.done, counted.total)
  }, [id, title, counted.done, counted.total])

  // The cleanup tab: as soon as it has a session, or while the ticket is raw.
  const phaseTabs: SessionPhase[] =
    !stowed.includes(CLEANUP) &&
    (phase === 'raw' || sessions.some((x) => x.phase === CLEANUP))
      ? [CLEANUP]
      : []

  // Bumped to force the terminal to remount: reattaching to a dead session
  // gives its last screen, not a new process.
  const [restartCount, setRestartCount] = useState(0)
  // The ticket's isolated worktree and its branch, once they exist.
  const [worktree, setWorktree] = useState<{ path: string; branch: string } | null>(null)
  /** Is this session's process alive? And is it really working? */
  const isAlive = (p: SessionPhase): boolean =>
    termStates.some((e) => e.id === termKey(id ?? '', p) && e.alive)
  const isBusy = (p: SessionPhase): boolean =>
    termStates.some((e) => e.id === termKey(id ?? '', p) && e.busy)

  /** The session that asked a question, to mark it. */

  const waitingPhase = (a: Ask): SessionPhase | null =>
    sessions.find((x) => x.id === a.session)?.phase ?? null

  /**
   * The tracking section a question is filed under. A question whose session
   * is not (yet) known goes under the workflow if it is launched — it is the
   * one asking questions —, otherwise under the cleanup.
   */
  const filedUnder = (a: Ask): SessionPhase =>
    waitingPhase(a) ?? (hasSession(WORKFLOW) ? WORKFLOW : CLEANUP)

  /** The current tab's session id, to read its context window. */
  const tabSessionId =
    sessions.filter((x) => x.phase === sessionTab).at(-1)?.id ??
    (sessionTab === CLEANUP ? session : '')

  /** The displayed terminal's key: a session's, or a shell's. */
  const keyOf = (o: SessionPhase | string): string =>
    typeof o === 'string' && o.startsWith('shell')
      ? shellKey(id ?? '', Number(o.slice(5)))
      : termKey(id ?? '', o as SessionPhase)

  /** Has this session existed before? Then it can be reopened. */
  const hasSession = (p: SessionPhase): boolean => sessions.some((x) => x.phase === p)

  /** The workflow session: does it exist, and is it closed? */
  const hasWorkflow = hasSession(WORKFLOW) || isAlive(WORKFLOW) || showWorkflow
  const workflowClosed =
    !isAlive(WORKFLOW) && (sessions.find((x) => x.phase === WORKFLOW)?.ended_at ?? null) !== null

  /** The route (decision 017): its steps that have had a session, and the latest one. */
  const routeSteps = ROUTE_STEPS.filter((p) => hasSession(p))
  /** The ticket session (decision 021): the whole route in one conversation. */
  const hasTicketSession = hasSession(TICKET)
  // Its verdicts, « started » rows included: the side panel's phases.
  const [routeVerdicts, setRouteVerdicts] = useState<{ id: number; step: string; verdict: string; at: string }[]>([])
  useEffect(() => {
    if (!id || !hasTicketSession || typeof window.atelier.routeVerdicts !== 'function') return
    const read = (): void => void window.atelier.routeVerdicts(id).then(setRouteVerdicts)
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [id, hasTicketSession])
  const currentStep = (sessions.filter((x) => isRouteStep(x.phase)).at(-1)?.phase ?? null) as RouteStep | null
  const stepAlive = (currentStep !== null && isAlive(currentStep)) || isAlive(TICKET)
  /** Has the work started, by the route or by an old workflow? */
  const hasWork = hasWorkflow || routeSteps.length > 0 || hasTicketSession


  // The session tabs: the cleanup, then the workflow once launched.
  const sessionTabs: SessionPhase[] = [
    ...phaseTabs,
    ...(hasWorkflow && !stowed.includes(WORKFLOW) ? [WORKFLOW] : []),
    // The route's steps, one tab each, once they have had a session.
    ...routeSteps.filter((p) => !stowed.includes(p)),
    ...(hasTicketSession && !stowed.includes(TICKET) ? [TICKET] : []),
    // The demo, once it has had a session: the queue opens it.
    ...(hasSession(DEMO) && !stowed.includes(DEMO) ? [DEMO] : []),
  ]
  const hasTabs = sessionTabs.length > 0 || shells.length > 0

  /**
   * Launch the workflow: the main process prepares the worktree and opens the
   * session; the terminal mounts AFTERWARDS and reattaches to it. Mounted
   * before, it would have opened a second one.
   */
  const startWorkflow = (workflow?: string): void => {
    if (!id || launching) return
    setFailure(null)
    setLaunching(true)
    setStowed((l) => l.filter((x) => x !== WORKFLOW && x !== TICKET && !isRouteStep(x)))
    setSessionTab(hasSession(WORKFLOW) ? WORKFLOW : TICKET)
    setSessionVisible(true)
    void window.atelier.startWorkflow(id, workflow).then(async (r) => {
      setLaunching(false)
      if (!r.ok) {
        setFailure(r.reason)
        return
      }
      setShowWorkflow(true)
      const t = await window.atelier.ticket(id)
      if (t?.worktree) setWorktree({ path: t.worktree, branch: t.branch })
    })
  }

  /**
   * Is the session block on screen?
   *
   * Not for the cleanup: it runs alone, in a few seconds, and you watch the
   * ticket fill up, not its console. Its terminal icon, in the tracking panel,
   * reopens it for whoever wants to watch. The workflow shows as soon as it is
   * launched: its terminal is where it works, and where it hands back control.
   */
  const sessionBlockShown =
    sessionVisible &&
    hasTabs &&
    (viewRequested || shells.length > 0 || hasWork || launching)

  // Opening a session's tab is ENOUGH to get it back. Resuming runs nothing:
  // it reopens its conversation at its prompt, and the kickoff is only set
  // for a new session. One more button for that protected against nothing.
  const isShell = typeof sessionTab === 'string' && sessionTab.startsWith('shell')
  const mode = isShell ? 'terminal' : (modes[sessionTab as SessionPhase] ?? 'readable')
  const terminalShown =
    isShell ||
    // The workflow does not reopen on its own once closed: mounting its terminal
    // would resume it, and a ticket « à vérifier » would restart without being
    // asked. We show it alive, open, or when we clicked to resume.
    (sessionTab === TICKET
      ? // The ticket session reopens on its own when the ticket is on screen
        // (Theo, 2026-10-12): mounting its terminal resumes its conversation,
        // and you talk to it without a click.
        isAlive(TICKET) || hasTicketSession
      : sessionTab === DEMO || isRouteStep(sessionTab)
      ? // A demo, a route step, never reopen from the screen: only while alive.
        // A finished step is read in its readable view; « Lancer » resumes the route.
        isAlive(sessionTab as SessionPhase)
      : sessionTab === WORKFLOW
      ? !launching && (isAlive(WORKFLOW) || showWorkflow || (hasSession(WORKFLOW) && !workflowClosed))
      : (sessionTab === CLEANUP && started) ||
        isAlive(sessionTab as SessionPhase) ||
        hasSession(sessionTab as SessionPhase))

  // Stable across renders: the terminal remounts if its props change identity,
  // and an inline function changes every time.
  const rememberSession = useCallback(
    (s: string, wt: string, branch: string) => {
      if (sessionTab === CLEANUP) setSession(s)
      // The worktree is born when the session that needs it opens, not before:
      // that session hands it back to us.
      if (wt) setWorktree({ path: wt, branch })
    },
    [sessionTab],
  )

  /** What is already answered in a turn. */
  const answered = (qid: string): Record<number, string> => answers[qid] ?? {}

  /** A complete turn sends itself: the agent is waiting, there is nothing to confirm. */
  const sendAnswers = (a: Ask): void => {
    if (!id) return
    const r = answered(a.qid)
    const text = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(id, a.qid, text)
    setAsks((l) => l.filter((x) => x.qid !== a.qid))
    setAnswers((m) => {
      const n = { ...m }
      delete n[a.qid]
      return n
    })
  }

  /** Show or hide the session block, for as long as we stay on it. */
  const toggleSession = (): void => setSessionVisible((v) => !v)

  /** Let the sheet slide down, and only then disappear. */
  const exit = (then: () => void): void => {
    setClosing(true)
    setTimeout(then, 220)
  }

  /**
   * A ticket never started is not a ticket.
   *
   * No title, no text, no session: there is nothing left to reread and it would
   * clutter the board. We delete it on leaving — with its folder, which is of no
   * use to anyone any more.
   */
  const isEmpty =
    title.trim() === '' &&
    file.trim().replace(/^#\s*$/, '') === '' &&
    sessions.length === 0

  // Leaving stops nothing: the session goes on.
  const leave = (): void => {
    if (closing) return
    if (!id) return exit(onClose)
    if (isEmpty) void window.atelier.deleteTicket(id)
    else void window.atelier.touchTicket(id, title, counted.done, counted.total)
    exit(onClose)
  }


  /**
   * Stop the confirmed session. A stopped workflow moves the ticket to
   * « à vérifier »; the demo and the cleanup keep what they did.
   */
  const stopSession = (): void => {
    const p = stopRequest
    setStopRequest(null)
    if (!p || !id) return
    if (p === WORKFLOW) setShowWorkflow(false)
    void window.atelier.closeTerminal(keyOf(p))
  }
  // The workflow starts once the ticket is cleaned up, and only once.
  // The route resumes from « Lancer » once it waits on you (a question in the
  // ticket, a stop, two failed rounds): never while a step works.
  const canLaunch =
    phase !== 'raw' &&
    !hasWorkflow &&
    !stepAlive &&
    (routeSteps.length === 0 || boardState?.state === 'waitingOnYou')
  // Stopping means cutting: the button only exists while the session runs, and
  // it asks for confirmation, saying what will be cut. « Terminer » suggested a
  // clean finish; it closed the session mid-work.
  // In the header and the palette: the workflow. In the session bar: the tab's
  // session, WHATEVER ITS STATE — busy, idle, or waiting on you with a
  // question. A waiting session is still running.
  const canStop = isAlive(WORKFLOW) || stepAlive
  /** What « Arrêter » cuts from the header: the workflow, or the route's working step. */
  const workPhase: SessionPhase = stepAlive && currentStep ? currentStep : WORKFLOW
  /** The session whose stop is being confirmed, or null. */
  const [stopRequest, setStopRequest] = useState<SessionPhase | null>(null)
  const workflowLabel = wf?.name || workflowName || SESSION_NAMES[WORKFLOW]
  const sessionName = (p: SessionPhase): string => (p === WORKFLOW ? workflowLabel : SESSION_NAMES[p])

  /** What stopping will cut, spelled out, from the real state. */
  const stopTarget = stopRequest ?? workPhase
  const stopConsequences: string[] = [
    ...(isBusy(stopTarget) ? [t('ticketCapture.stop.busy')] : []),
    ...(stopTarget === WORKFLOW && (boardState?.subagents ?? 0) > 0
      ? [t('ticketCapture.stop.subagents', { count: boardState!.subagents })]
      : []),
    ...(asks.some((a) => waitingPhase(a) === stopTarget)
      ? [t('ticketCapture.stop.unanswered')]
      : []),
  ]

  /** Open a session's block (from the properties), or hide it if already there. */
  const toggleTerminal = (p: SessionPhase): void => {
    if (sessionBlockShown && sessionTab === p) {
      setSessionVisible(false)
      return
    }
    setViewRequested(true)
    setStowed((l) => l.filter((x) => x !== p))
    setSessionTab(p)
    setSessionVisible(true)
  }

  /**
   * A session's state, in the design language's closed vocabulary: waiting on
   * you (a question), working (itself or one of its subagents), open and idle,
   * closed after its work, stopped midway, or not born.
   */
  const sessionState = (p: SessionPhase): StateName => {
    if (asks.some((a) => filedUnder(a) === p)) return 'waitingOnYou'
    if (isBusy(p) || ((p === WORKFLOW || p === TICKET || isRouteStep(p)) && isAlive(p) && (boardState?.subagents ?? 0) > 0)) return 'active'
    if (isAlive(p)) return 'pending'
    if (p === CLEANUP) return phase !== 'raw' ? 'done' : hasSession(p) ? 'stopped' : 'pending'
    if (!hasSession(p)) return 'pending'
    if (p === DEMO || p === TICKET || isRouteStep(p)) return 'done'
    return workflowClosed ? 'done' : 'stopped'
  }
  const SESSION_LABELS: Partial<Record<StateName, string>> = {
    pending: t('ticketCapture.sessionStates.idle'),
    done: t('ticketCapture.sessionStates.closed'),
  }

  // ── The header's figures, like a PR page ──────────────────────────────────
  const workflowSession = sessions.filter((x) => x.phase === WORKFLOW || x.phase === TICKET || isRouteStep(x.phase)).at(-1)
  const workflowContext = useContextWindow(workflowSession?.id ?? '')
  const usage = useSessionUsage(workflowSession?.id ?? '')
  /** What the model read or wrote for the first time, excluding cache rereads. */
  const freshTokens = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
  const tabContext = useContextWindow(isShellTab(sessionTab) ? '' : tabSessionId)
  const [branchInfo, setBranchInfo] = useState<Awaited<ReturnType<Window['atelier']['repoBranch']>>>(null)
  useEffect(() => {
    if (!worktree?.path) return
    let alive = true
    const poll = (): void => {
      void window.atelier.repoBranch(worktree.path).then((b) => alive && setBranchInfo(b))
    }
    poll()
    const t = setInterval(poll, 6000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [worktree?.path])
  // The work duration: the workflow session's, from its opening to its closing
  // (or to now if it is still alive).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!workflowSession || workflowSession.ended_at) return
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [workflowSession?.id, workflowSession?.ended_at])
  const workDuration = workflowSession
    ? Date.parse(workflowSession.ended_at ?? '') - Date.parse(workflowSession.started_at) ||
      now - Date.parse(workflowSession.started_at)
    : null

  const stats: { key: string; content: React.ReactNode; title: string }[] = [
    ...(branchInfo && branchInfo.commits > 0
      ? [
          {
            key: 'commits',
            content: (
              <span className="inline-flex items-center gap-1">
                <GitCommitHorizontal className="size-3 text-trait" aria-hidden />
                {t('ticketCapture.stats.commits', { count: branchInfo.commits })}
              </span>
            ),
            title: t('ticketCapture.stats.since', { base: branchInfo.base }),
          },
        ]
      : []),
    ...(branchInfo && (branchInfo.additions > 0 || branchInfo.deletions > 0)
      ? [
          {
            key: 'diff',
            content: (
              // The diff's green and red, as on a GitHub PR: the only exception
              // to the state colours (langage.md, « Diff » pattern).
              <span className="inline-flex gap-1">
                <span className="text-[var(--diff-ajout-texte)]">+{branchInfo.additions}</span>
                <span className="text-[var(--diff-retrait-texte)]">−{branchInfo.deletions}</span>
              </span>
            ),
            title: t('ticketCapture.stats.diff', { base: branchInfo.base }),
          },
        ]
      : []),
    ...(workDuration !== null && Number.isFinite(workDuration) && workDuration > 0
      ? [
          {
            key: 'duree',
            content: (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-trait" aria-hidden />
                {formatDuration(workDuration)}
              </span>
            ),
            title: t('ticketCapture.stats.duration'),
          },
        ]
      : []),
    // The TOTAL consumed by the session, subagents included; the context
    // window stays in the gauge of the session tab bar.
    ...(usage && usage.total > 0
      ? [
          {
            key: 'jetons',
            content: t('ticketCapture.stats.tokens', { tokens: formatTokens(usage.total) }),
            title:
              t('ticketCapture.stats.tokensMain', { tokens: formatTokens(freshTokens(usage.main)) }) +
              (usage.subagentCount > 0
                ? ', ' +
                  t('ticketCapture.stats.tokensSubagents', {
                    tokens: formatTokens(freshTokens(usage.subagents)),
                    count: usage.subagentCount,
                  })
                : '') +
              ' · ' +
              t('ticketCapture.stats.tokensCache', {
                tokens: formatTokens(usage.main.cacheRead + usage.subagents.cacheRead),
              }),
          },
        ]
      : []),
    ...(workflowContext && workflowContext.cost > 0
      ? [{ key: 'cout', content: dollars(workflowContext.cost), title: t('ticketCapture.stats.cost') }]
      : []),
  ]

  // ── The demo (decision 015) ───────────────────────────────────────────────
  const demoFacts = boardState?.demo ?? null
  const hasDemo = !!demoFacts && demoFacts.state !== 'none'

  // ── The views that appear on their own ────────────────────────────────────
  // A preview a session puts up, the journal when coding starts, the demo when
  // it gets queued: each opens once, without coming to the front.
  // Once closed, it does not come back alone — the toolbar and « + » reopen it.
  const previewIds = previews.map((a) => a.id).join(',')
  useEffect(() => {
    if (!previewsLoaded) return
    const existing = new Set(previews.map((a) => `view:${a.id}`))
    setDisp((d0) => {
      let d = pruneViews(d0, (v) => !v.startsWith('view:') || existing.has(v))
      for (const v of existing) d = autoOpen(d, v)
      if (wf?.journal) d = autoOpen(d, 'journal')
      if (hasDemo) d = autoOpen(d, 'demo')
      return JSON.stringify(d) === JSON.stringify(d0) ? d0 : d
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewsLoaded, previewIds, !!wf?.journal, hasDemo])

  /** Go back to the initial layout, without bringing back what was closed. */
  const resetLayout = (): void => setDisp((d) => ({ ...initialLayout(), known: d.known }))
  /** Does a view still exist? A preview may have been deleted. */
  const viewExists = (v: View): boolean => !v.startsWith('view:') || previews.some((a) => `view:${a.id}` === v)
  const demoRunning = demoFacts?.state === 'running' || demoFacts?.state === 'idle'
  // It can be launched by hand once the ticket has its worktree; it then jumps
  // the queue, without cutting the one running.
  const canLaunchDemo = !!worktree && !demoRunning
  const startDemo = (): void => {
    if (!id) return
    show('demo')
    void window.atelier.startDemo(id).then((r) => !r.ok && setFailure(r.reason))
  }

  // ── The PR (decision 015) ─────────────────────────────────────────────────
  // To review, demo passed — or a ticket from before the demo, which has none —,
  // and no PR yet: that is the ticket's main action.
  const canShip =
    !!id && !!worktree && !pr && boardState?.state === 'toReview' && (demoFacts?.state === 'passed' || !hasDemo)
  const prButton = (
    <Button size="sm" className="h-7" onClick={() => setPrDialogOpen(true)} title={t('ticketCapture.pr.buttonTitle')}>
      <GitPullRequest className="size-3.5" />
      {t('ticketCapture.pr.button')}
    </Button>
  )

  // ── The questions: a banner below the header, wherever you are ────────────
  const turn = asks[0]
  const questionCount = asks.reduce((n, a) => n + a.questions.length, 0)
  const answeredInTurn = turn ? turn.questions.filter((_, i) => answered(turn.qid)[i]).length : 0
  const turnComplete = !!turn && answeredInTurn === turn.questions.length
  const nextQuestion = turn ? turn.questions.findIndex((_, i) => !answered(turn.qid)[i]) : -1
  const banner = turn ? (
    <Banner
      title={t('ticketCapture.questions.waiting', { count: questionCount })}
      detail={
        turnComplete
          ? t('ticketCapture.questions.allAnswered')
          : (turn.questions[nextQuestion]?.question ?? '') +
            (turn.questions.length > 1
              ? ' ' + t('ticketCapture.questions.progress', { answered: answeredInTurn, total: turn.questions.length })
              : '')
      }
      action={
        turnComplete ? (
          <Button size="sm" className="h-7" onClick={() => sendAnswers(turn)}>
            {t('ticketCapture.questions.send')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={() => setOpenAsk({ qid: turn.qid, i: Math.max(0, nextQuestion) })}
          >
            {t('ticketCapture.questions.answer')}
          </Button>
        )
      }
    />
  ) : demoFacts?.state === 'waitingOnYou' ? (
    /* The demo blocked, or failed twice: the ticket waits on you, and we say
       on which step — without having to open the tab to find out. */
    <Banner
      title={
        demoFacts.step?.status === 'failed' ? t('ticketCapture.demo.failedTwice') : t('ticketCapture.demo.blocked')
      }
      detail={
        demoFacts.summary
          ? demoFacts.summary
          : demoFacts.step
          ? t('ticketCapture.demo.step', { n: demoFacts.step.n, text: demoFacts.step.note || demoFacts.step.action })
          : demoFacts.reason
      }
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => show('demo')}>
          {t('ticketCapture.demo.see')}
        </Button>
      }
    />
  ) : stepWaiting ? (
    /* A step stopped on a question only you can settle: what it asks, and the answer. */
    <Banner
      title={t('stepAnswer.banner', { step: t(`stepAnswer.step.${stepWaiting.step as 'plan'}`) })}
      detail={stepWaiting.note.split('\n')[0]}
      action={
        <Button size="sm" className="h-7" onClick={() => setAnsweringStep(true)}>
          {t('stepAnswer.answer')}
        </Button>
      }
    />
  ) : demoFacts?.state === 'idle' ? (
    <Banner
      title={t('ticketCapture.demo.stoppedTitle')}
      detail={t('ticketCapture.demo.stoppedDetail')}
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => toggleTerminal(hasTicketSession ? TICKET : DEMO)}>
          {t('ticketCapture.demo.seeSession')}
        </Button>
      }
    />
  ) : null

  // ── The current actions, on the right of the header ───────────────────────
  const canCleanup = phase === 'raw' && !hasSession(CLEANUP) && !isAlive(CLEANUP)
  const otherWorkflows = workflowNames.slice(1)
  const launchButton = (
    <div className="flex items-center">
      <Button
        size="sm"
        className={cn('h-7', otherWorkflows.length > 0 && !launching && 'rounded-r-none')}
        onClick={() => startWorkflow()}
        disabled={launching || !project}
        title={t('ticketCapture.launch.title', { name: workflowName })}
      >
        <Play className="size-3 fill-current" />
        {launching ? t('ticketCapture.launch.preparing') : t('ticketCapture.launch.button')}
        {!launching && workflowName && <span className="lueur font-normal">{workflowName}</span>}
      </Button>
      {/* The other workflows the project checked: the default stays one click. */}
      {otherWorkflows.length > 0 && !launching && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-7 rounded-l-none border-l border-l-background/20 px-1.5"
              disabled={!project}
              aria-label={t('ticketCapture.launch.others')}
              title={t('ticketCapture.launch.others')}
            >
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {otherWorkflows.map((n) => (
              <DropdownMenuItem key={n} onSelect={() => startWorkflow(n)}>
                <Play className="size-3" />
                {t('ticketCapture.palette.launch', { name: n })}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
  const stopButton = (p: SessionPhase): React.ReactNode => (
    <Button
      size="sm"
      variant="ghost"
      className="h-7 shrink-0 whitespace-nowrap px-2 text-note"
      title={t('ticketCapture.stop.tooltip', { name: sessionName(p), after: AFTER_STOP[p] })}
      aria-label={t('ticketCapture.stop.button')}
      onClick={() => setStopRequest(p)}
    >
      <Square className="size-2.5 fill-current" />
      {/* In the narrow session bar, the icon only (the tooltip says the rest). */}
      <span className="@max-[640px]:hidden">{t('ticketCapture.stop.button')}</span>
    </Button>
  )
  const workDir = worktree?.path ?? project?.path ?? ''


  const headerBar = (
    <header className="shrink-0 border-b">
      <div className="flex h-11 items-center gap-2 pl-2 pr-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          onClick={leave}
          title={started ? t('ticketCapture.header.closeKeepsSession') : t('ticketCapture.header.closeEsc')}
          aria-label={t('ticketCapture.close')}
        >
          <X className="size-4" />
        </Button>
        <Ident className="text-ui" title={t('ticketCapture.header.ticketId')}>
          {shortId(project?.name ?? onResume.project.split('/').pop() ?? '', ticketNumber)}
        </Ident>
        <h1 className="min-w-0 flex-1 truncate text-page font-medium" title={title}>
          {title.trim() || <span className="text-muted-foreground">{m.hint}</span>}
        </h1>
        <div className="flex shrink-0 items-center gap-1.5">
          {canCleanup && (
            <Button size="sm" className="h-7" onClick={startCleanup} disabled={!project}>
              <Play className="size-3 fill-current" />
              {t('ticketCapture.cleanup')}
            </Button>
          )}
          {canLaunch && launchButton}
          {canShip && prButton}
          {canStop && !sessionBlockShown && stopButton(workPhase)}
          {hasTabs && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-note"
              onClick={toggleSession}
              title={sessionBlockShown ? t('ticketCapture.hideSession') : t('ticketCapture.showSession')}
            >
              {sessionBlockShown ? t('ticketCapture.hideSession') : t('ticketCapture.session')}
              <Shortcut keys="⌘J" />
            </Button>
          )}
          {workDir && <OpenMenu path={workDir} />}
        </div>
      </div>
      {/* The facts row: the board state, the type, the project, the branch,
          the progress, then the figures when they exist. One line, like a
          GitHub PR's subtitle. */}
      <div className="flex h-7 min-w-0 items-center gap-3 overflow-hidden pb-1 pl-[46px] pr-4 text-note text-muted-foreground">
        {pr ? (
          /* Shipped: the ticket has left the columns, what counts is the PR's
             state, reread from GitHub. The number opens the PR in the browser. */
          <>
            <StateLabel state={prStateOf(pr.state).state} label={prStateOf(pr.state).word} />
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-1 font-mono text-foreground hover:underline"
              title={t('ticketCapture.pr.openOnGithub', { url: pr.url })}
            >
              <GitPullRequest className="size-3 text-trait" aria-hidden />#{pr.number}
            </a>
          </>
        ) : (
          <StateLabel state={boardState?.state ?? 'todo'} />
        )}
        <TypeMenu
          type={type}
          initial={onResume.type}
          onChange={(t) => {
            if (!id || t === type) return
            setType(t)
            void window.atelier.setTicketType(id, t)
          }}
        />
        {project && (
          <span className="shrink-0 truncate" title={project.slug}>
            {project.name}
          </span>
        )}
        {worktree?.branch && (
          <span className="flex min-w-0 items-center gap-0.5">
            <GitBranch className="size-3 shrink-0 text-trait" aria-hidden />
            <Copyable text={worktree.branch} className="max-w-[320px]" />
          </span>
        )}
        {boardState?.progress && <StageProgress p={boardState.progress} />}
        {stats.length > 0 && <span className="h-3 w-px shrink-0 bg-border" aria-hidden />}
        {stats.map((c, i) => (
          <span key={c.key} className="flex shrink-0 items-center gap-2">
            {i > 0 && (
              <span className="text-trait" aria-hidden>
                ·
              </span>
            )}
            <span className="font-mono tabular-nums" title={c.title}>
              {c.content}
            </span>
          </span>
        ))}
      </div>
    </header>
  )

  /**
   * The properties panel, on the right (the top bar's button collapses it).
   * What the header does not say, and nothing it does say: the sessions and
   * their access, the subagents, the base, the worktree. The workflow stage is
   * in the header (the progress), its name in the session tab, the repo in the
   * project's tooltip. Linear style: grey label, value, mono for the machine.
   */

  const propertiesPanel = rightPanel ? (
    <aside className="flex w-[264px] shrink-0 flex-col overflow-y-auto border-l bg-surface-panneau">
      <PropertyGroup title={t('ticketCapture.properties.sessions')}>
        {([
          CLEANUP,
          ...(hasTicketSession ? [TICKET] : routeSteps.length > 0 ? routeSteps : [WORKFLOW]),
          ...(hasSession(DEMO) ? [DEMO] : []),
        ] as SessionPhase[]).map((p) => {
          const openable =
            p === WORKFLOW ? hasWorkflow : p === DEMO || p === TICKET || isRouteStep(p) ? true : phase === 'raw' || hasSession(p)
          const shown = sessionBlockShown && sessionTab === p
          const e = sessionState(p)
          return (
            <Property key={p} name={SESSION_NAMES[p]}>
              <StateLabel state={e} label={SESSION_LABELS[e]} muted />
              <span className="flex-1" />
              <button
                onClick={() => openable && toggleTerminal(p)}
                disabled={!openable}
                title={
                  shown
                    ? `${t('ticketCapture.hideSession')}  ⌘J`
                    : openable
                      ? `${t('ticketCapture.showSession')}  ⌘J`
                      : t('ticketCapture.noSessionYet')
                }
                aria-pressed={shown}
                className={cn(
                  'flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent',
                  shown && 'bg-accent text-foreground',
                )}
              >
                <TerminalIcon className="size-3.5" />
              </button>
            </Property>
          )
        })}
        {/* The ticket session's phases: the overview stays when the session is hidden. A ticket
            carried by jarvis:ticket has no route verdicts: its phases live in its readable view. */}
        {hasTicketSession && routeVerdicts.some((v) => ['plan', 'implement', 'review', 'foundation'].includes(v.step)) && (
          <div className="ml-2 border-l pl-1.5">
            {phaseStatesOf(routeVerdicts, demoFacts).map((x) => (
              <Property key={x.label} name={x.label}>
                <StateLabel state={x.state} label={x.word} muted />
              </Property>
            ))}
          </div>
        )}
        {boardState && boardState.subagents > 0 && (
          <Property name={t('ticketCapture.properties.subagents')} mono>
            {boardState.subagents}
          </Property>
        )}
      </PropertyGroup>
      <PropertyGroup title={t('ticketCapture.properties.mockup')}>
        <Property name={t('ticketCapture.tools.figma')} title={figmaLink || undefined}>
          <FigmaLinkField
            link={figmaLink}
            onOpen={() => show('figma')}
            onChange={(l) => {
              if (!id) return
              setFigmaLink(l)
              void window.atelier.linkTicketFigma(id, l)
              if (l) show('figma')
            }}
          />
        </Property>
      </PropertyGroup>
      <PropertyGroup title={t('ticketCapture.properties.repository')}>
        {branchInfo && (
          <Property name={t('ticketCapture.properties.base')} mono>
            {branchInfo.base}
          </Property>
        )}
        {worktree && (
          <Property name={t('ticketCapture.properties.worktree')} mono title={worktree.path}>
            <Copyable text={worktree.path} className="-mx-1">
              {worktree.path.replace(/^\/Users\/[^/]+/, '~')}
            </Copyable>
          </Property>
        )}
        <Property name={t('ticketCapture.session')} mono>
          {session ? (
            <Copyable text={session} className="-mx-1">
              {session.slice(0, 8)}
            </Copyable>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </Property>
      </PropertyGroup>
      {failure && (
        <PropertyGroup>
          <Property name={t('ticketCapture.properties.error')}>
            <span className="text-etat-danger-texte">{failure}</span>
          </Property>
        </PropertyGroup>
      )}
    </aside>
  ) : null

  // Escape closes, like a dialog — without being one. ⌘J toggles the session,
  // as in every editor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // An open dialog closes first: Escape must not leave the ticket.
      // The ticket's own dialogs are read from its state; the others — creation
      // opened on top with ⌘N, the palette — from the DOM, where they still are
      // at the moment Escape closes them.
      const meta = e.metaKey || e.ctrlKey
      // ⌘W closes a tab, never the window: Electron's default menu would close
      // it if we let it through, dialog open or not.
      if (meta && !e.altKey && e.key.toLowerCase() === 'w') e.preventDefault()
      if (stopRequest !== null || openAsk) return
      if (document.querySelector('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]')) return
      // An open menu (« + », Ouvrir, the type) closes first: Escape must not
      // leave the ticket over it.
      if (e.defaultPrevented || document.querySelector('[data-slot="dropdown-menu-content"], [data-slot="select-content"]'))
        return
      if (meta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w') {
        setDisp((d) => closeView(d, active(d)))
        return
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        setDisp((d) => reopenView(d, viewExists))
        return
      }
      if (meta && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault()
        setDisp(toggleSplit)
        return
      }
      // ⌥1…⌥6: the documents. Not in a field, where ⌥ types a character.
      if (e.altKey && !meta && /^Digit[1-6]$/.test(e.code) && !editable(e.target)) {
        e.preventDefault()
        show(DOCUMENTS[Number(e.code.slice(5)) - 1])
        return
      }
      if (e.key === 'Escape') leave()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        toggleSession()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /**
   * A stopped session SAYS so, in both readings, with the action to restart:
   * you don't have to switch to Terminal to understand it no longer works.
   */
  const stopNotice = (() => {
    if (!id || isShell) return null
    const p = sessionTab as SessionPhase
    if (p === WORKFLOW && launching) return null
    // A finished demo is not resumed: the next one is a new session.
    if (p === DEMO) return null
    if (p === WORKFLOW && workflowClosed && !showWorkflow)
      return {
        state: 'done' as StateName,
        text: t('ticketCapture.notice.workflowDone'),
        buttonLabel: t('ticketCapture.notice.resumeConversation'),
        run: () => {
          // The dead terminal is still in memory: remove it, so the remount
          // resumes the session.
          void window.atelier.closeTerminal(keyOf(WORKFLOW)).then(() => {
            setShowWorkflow(true)
            setRestartCount((n) => n + 1)
          })
        },
      }
    if (terminalShown && !isAlive(p))
      return {
        state: 'stopped' as StateName,
        text: t('ticketCapture.notice.stopped'),
        buttonLabel: t('ticketCapture.notice.restart'),
        run: () => {
          void window.atelier.closeTerminal(keyOf(sessionTab))
          setRestartCount((n) => n + 1)
        },
      }
    return null
  })()

  /** The ticket, the plan or the journal, at reading width. */
  const readingPane = (tab: 'ticket' | 'plan' | 'journal'): React.ReactNode => (
    <ScrollArea className="min-h-0 w-full flex-1">
      {/* The reading width, not the window's. */}
      <div className="mesure min-w-0 px-6 py-5">
        {wf && (tab === 'plan' || tab === 'journal') ? (
          /* The WORKFLOW's documents, read-only: the atelier reads
             them, it does not rewrite them (decision 011). */
          (() => {
            const doc = tab === 'plan' ? wf.plan : wf.journal
            if (!doc)
              return (
                <p className="text-ui text-muted-foreground">
                  {tab === 'plan'
                    ? t('ticketCapture.reading.noPlan')
                    : t('ticketCapture.reading.noJournal')}
                </p>
              )
            return (
              <>
                <p className="mb-4 flex items-center gap-2 text-note text-muted-foreground">
                  <Copyable text={doc.path} className="-mx-1">
                    {doc.path.replace(/^\/Users\/[^/]+/, '~')}
                  </Copyable>
                  {wf.journal?.isCopy && tab === 'journal' && (
                    <span>{t('ticketCapture.reading.journalCopy')}</span>
                  )}
                </p>
                <Document
                  key={tab}
                  /* A journal is one line per event, with no blank
                     line: in Markdown, they would merge into one
                     paragraph. */
                  text={
                    tab === 'journal'
                      ? doc.text.replace(/\n(?=[^\n])/g, '\n\n')
                      : doc.text
                  }
                  readOnly
                  onChange={() => {}}
                />
              </>
            )
          })()
        ) : tab === 'plan' && routePlan.trim() ? (
          <Document key="plan" text={routePlan} readOnly onChange={() => {}} />
        ) : tab === 'plan' || tab === 'journal' ? (
          <p className="text-ui text-muted-foreground">
            {phase === 'raw'
              ? t('ticketCapture.reading.planAfterCleanup')
              : t('ticketCapture.reading.planLaunch', { name: workflowLabel })}
          </p>
        ) : body.trim() === '' ? (
          isBusy(CLEANUP) ? (
            <WritingPlaceholder label={t('ticketCapture.reading.cleaningUp')} />

          ) : (
            <p className="text-ui text-muted-foreground">
              {hasSession(CLEANUP) || isAlive(CLEANUP)
                ? t('ticketCapture.reading.cleanupIdle')
                : t('ticketCapture.reading.cleanupStart')}
            </p>
          )
        ) : (
          <Document
            text={body}
            placeholder={t('ticketCapture.reading.placeholder')}
            onFocusChange={setEditing}
            onChange={(md) => {
              /* WE STITCH THE TITLE BACK. The editor only gets the
                 BODY — the title lives in the header. Writing the
                 body alone erased the ticket's first line. */
              const full = join(title, md)
              ours.current = full
              if (id) void window.atelier.writeTicket(id, full)
            }}
          />
        )}
      </div>
    </ScrollArea>
  )

  // ── The views, the tabs, the toolbar (#24) ──────────────────────────────
  const devices = previews.filter(isDevice)
  const pages = previews.filter((a) => !isDevice(a))
  const stacks = project?.scopes.flatMap((x) => x.stacks.map((h) => h.stack)) ?? []
  const mobile = isMobileProject(stacks, previews)
  const web = isWebProject(stacks, previews)
  const designs = figmaChoices(figmaLink, projectFigmaFiles, figmaAccounts)

  /** What it takes to show a view: its name, its icon, whether it stays mounted. */
  const viewDef = (v: View): ViewDef => {
    if ((DOCUMENTS as readonly string[]).includes(v)) {
      const d = v as TicketDocument
      const dimmed =
        d === 'plan' ? !wf?.plan && !routePlan.trim() : d === 'journal' ? !wf?.journal : d === 'demo' ? !hasDemo : false
      return {
        id: v,
        name: DOCUMENT_NAMES[d],
        Icon: DOCUMENT_ICONS[d],
        shortcut: documentShortcut(d),
        category: 'document',
        dimmed,
        badge:
          d === 'demo' && demoFacts && demoFacts.state !== 'none' && demoFacts.state !== 'upcoming' ? (
            <StateLabel state={DEMO_TAB_STATES[demoFacts.state]} showWord={false} muted />
          ) : undefined,
      }
    }
    if (v === 'figma') return { id: v, name: t('ticketCapture.tools.figma'), Icon: Frame, category: 'tool', keepMounted: true }
    if (v === 'browser')
      return { id: v, name: t('ticketCapture.tools.browser'), Icon: Globe, category: 'tool', keepMounted: true }
    if (v === 'simulator') return { id: v, name: t('ticketCapture.tools.simulator'), Icon: Smartphone, category: 'tool' }
    const a = previews.find((x) => `view:${x.id}` === v)
    return {
      id: v,
      name: a ? a.title || hostOf(a.url) : t('ticketCapture.tools.page'),
      Icon: a && isDevice(a) ? Smartphone : Globe,
      category: 'preview',
      keepMounted: true,
    }
  }

  /** What a view shows. */
  const viewContent = (v: View): React.ReactNode => {
    if (v === 'ticket' || v === 'plan' || v === 'journal') return readingPane(v)
    if (v === 'changes') return <Changes cwd={workDir} />
    if (v === 'files') return <RepoTree cwd={workDir} />
    if (v === 'demo') return id ? <Demo ticket={id} canLaunch={canLaunchDemo} /> : null
    if (v === 'figma') return <FigmaView choices={designs} ticket={id ?? ''} accounts={figmaAccounts} />
    if (v === 'browser') return <Browser url={browserAddress} ticket={id ?? ''} />
    if (v === 'simulator')
      return (
        <div className="flex flex-1 items-center justify-center p-6">
          <p className="max-w-[60ch] text-center text-ui text-muted-foreground">
            {t('ticketCapture.tools.noDevice')}
          </p>
        </div>
      )
    const a = previews.find((x) => `view:${x.id}` === v)
    return a ? (
      <Browser url={a.url} ticket={id ?? ''} />
    ) : (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-ui text-muted-foreground">{t('ticketCapture.tools.pageGone')}</p>
      </div>
    )
  }

  const simulatorView: View = devices.at(-1) ? `view:${devices.at(-1)!.id}` : 'simulator'
  const browserView: View = pages.at(-1) ? `view:${pages.at(-1)!.id}` : 'browser'
  const openSet = new Set(openViews(disp))
  const isInFront = (v: View): boolean => visible(disp, v)

  /**
   * A view's right-click menu, WebStorm style. On a tab, you can also close
   * its neighbours; from the sidebar, not. An entry that would close the last
   * tab, or would have nothing to do, is greyed out.
   */
  const viewMenu = (v: View, fromTab: boolean): MenuEntry[][] => {
    const isSplit = disp.panes.length === 2
    const isOpen = paneOf(disp, v) >= 0
    const closeNeighborsEntry = (q: 'others' | 'right' | 'left'): MenuEntry => ({
      key: q,
      name:
        q === 'others'
          ? t('ticketCapture.menu.closeOthers')
          : q === 'right'
            ? t('ticketCapture.menu.closeRight')
            : t('ticketCapture.menu.closeLeft'),
      Icon: q === 'others' ? ListX : q === 'right' ? ArrowRightToLine : ArrowLeftToLine,
      disabled: neighbors(disp, v, q).length === 0,
      run: () => setDisp((d) => closeNeighbors(d, v, q)),
    })
    return [
      [
        { key: 'fermer', name: t('ticketCapture.close'), Icon: X, shortcut: '⌘W', disabled: !closable(disp, v), run: () => setDisp((d) => closeView(d, v)) },
        ...(fromTab ? [closeNeighborsEntry('others'), closeNeighborsEntry('right'), closeNeighborsEntry('left')] : []),
      ],
      isSplit
        ? [
            {
              key: 'deplacer',
              name: t('ticketCapture.menu.moveToOther'),
              Icon: ArrowLeftRight,
              disabled: !isOpen,
              run: () => setDisp((d) => moveToOtherPane(d, v)),
            },
            { key: 'fusionner', name: t('ticketCapture.menu.merge'), Icon: Square, shortcut: '⌘\\', run: () => setDisp(toggleSplit) },
          ]
        : [
            {
              key: 'scinder',
              name: t('ticketCapture.splitRight'),
              Icon: Columns2,
              shortcut: '⌘\\',
              disabled: splitView(disp, v, 'right') === disp,
              run: () => setDisp((d) => splitView(d, v, 'right')),
            },
          ],
      [
        {
          key: 'rouvrir',
          name: t('ticketCapture.menu.reopen'),
          Icon: Undo2,
          shortcut: '⌘⇧T',
          disabled: reopenView(disp, viewExists) === disp,
          run: () => setDisp((d) => reopenView(d, viewExists)),
        },
        { key: 'disposition', name: t('ticketCapture.resetLayout'), Icon: RotateCcw, run: resetLayout },
      ],
    ]
  }

  const documentBar: Tool[] = DOCUMENTS.map((d) => ({
    key: d,
    name: DOCUMENT_NAMES[d],
    Icon: DOCUMENT_ICONS[d],
    shortcut: documentShortcut(d),
    isOpen: openSet.has(d),
    inFront: isInFront(d),
    open: () => show(d),
    view: d,
    menu: viewMenu(d, false),
  }))
  const toolBar: Tool[] = [
    ...(mobile
      ? [
          {
            key: 'simulator',
            name: t('ticketCapture.tools.simulator'),
            Icon: Smartphone,
            isOpen: openSet.has('simulator') || devices.some((a) => openSet.has(`view:${a.id}`)),
            inFront: isInFront(simulatorView),
            open: () => show(simulatorView),
            view: simulatorView,
            menu: viewMenu(simulatorView, false),
          },
        ]
      : []),
    ...(web
      ? [
          {
            key: 'browser',
            name: t('ticketCapture.tools.browser'),
            Icon: Globe,
            isOpen: openSet.has('browser') || pages.some((a) => openSet.has(`view:${a.id}`)),
            inFront: isInFront(browserView),
            open: () => show(browserView),
            view: browserView,
            menu: viewMenu(browserView, false),
          },
        ]
      : []),
    ...(designs.length > 0
      ? [
          {
            key: 'figma',
            name: t('ticketCapture.tools.figma'),
            Icon: Frame,
            isOpen: openSet.has('figma'),
            inFront: isInFront('figma'),
            open: () => show('figma'),
            view: 'figma',
            menu: viewMenu('figma', false),
          },
        ]
      : []),
  ]

  /** Every view that can be opened, for the « + » menu. */
  const allViews: ViewDef[] = [
    ...DOCUMENTS.map(viewDef),
    ...(designs.length > 0 ? [viewDef('figma')] : []),
    ...(web ? [viewDef('browser')] : []),
    ...(mobile && devices.length === 0 ? [viewDef('simulator')] : []),
    ...previews.map((a) => viewDef(`view:${a.id}`)),
  ]

  const tabPane = (i: number): React.ReactNode => (
    <TabPane
      pane={disp.panes[i]}
      focus={disp.focus === i}
      isSplit={disp.panes.length === 2}
      defs={viewDef}
      allViews={allViews}
      openViews={openSet}
      closable={(v) => closable(disp, v)}
      dragging={dragging}
      setDragging={setDragging}
      activate={(v) => setDisp((d) => activatePane(d, i, v))}
      open={(v) => setDisp((d) => openView(d, v, i))}
      close={(v) => setDisp((d) => closeView(d, v))}
      place={(v, k) => setDisp((d) => placeView(d, v, i, k))}
      split={(v, side) => setDisp((d) => splitView(d, v, side))}
      toggleSplit={() => setDisp(toggleSplit)}
      reset={resetLayout}
      menu={(v) => viewMenu(v, true)}
      content={viewContent}
      contentClassName={writing ? 'volet-ecrit' : ''}
    />
  )

  // ── The ticket's actions, offered to ⌘K ──────────────────────────────────
  const ticketIdent = shortId(project?.name ?? onResume.project.split('/').pop() ?? '', ticketNumber)
  const paletteContext = useRef<TicketContext>({ ident: '', worktree: '', actions: [] })
  paletteContext.current = {
    ident: ticketIdent,
    worktree: workDir,
    actions: [
      ...(canCleanup && project
        ? [{ id: 'propre', name: t('ticketCapture.cleanup'), icon: 'cleanup' as const, run: startCleanup }]
        : []),
      ...(canLaunch
        ? [
            { id: 'lancer', name: t('ticketCapture.palette.launch', { name: workflowName }), icon: 'launch' as const, run: () => startWorkflow() },
            ...otherWorkflows.map((n) => ({
              id: `lancer-${n}`,
              name: t('ticketCapture.palette.launchOther', { name: n }),
              icon: 'launch' as const,
              run: () => startWorkflow(n),
            })),
          ]
        : []),
      ...(canStop
        ? [{ id: 'arreter', name: t('ticketCapture.palette.stopWorkflow'), icon: 'stop' as const, run: () => setStopRequest(workPhase) }]
        : []),
      ...(canShip
        ? [{ id: 'pr', name: t('ticketCapture.palette.ship'), icon: 'pr' as const, run: () => setPrDialogOpen(true) }]
        : []),
      ...(pr
        ? [{ id: 'voir-pr', name: t('ticketCapture.palette.openPr', { number: pr.number }), icon: 'pr' as const, run: () => window.open(pr.url) }]
        : []),
      ...(canLaunchDemo && hasWork
        ? [{ id: 'demo', name: t('ticketCapture.palette.launchDemo'), icon: 'launch' as const, run: startDemo }]
        : []),
      ...(turn
        ? [
            {
              id: 'repondre',
              name: t('ticketCapture.palette.answer', { count: questionCount }),
              icon: 'answer' as const,
              run: () => setOpenAsk({ qid: turn.qid, i: Math.max(0, nextQuestion) }),
            },
          ]
        : []),
      ...(hasTabs
        ? [
            {
              id: 'session',
              name: sessionBlockShown ? t('ticketCapture.hideSession') : t('ticketCapture.showSession'),
              icon: 'session' as const,
              shortcut: '⌘J',
              run: toggleSession,
            },
          ]
        : []),
      // The views, with their shortcut, then the layout.
      ...DOCUMENTS.map((d) => ({
        id: `vue-${d}`,
        name: OPEN_DOCUMENT_LABELS[d],
        icon: 'view' as const,
        shortcut: documentShortcut(d),
        run: () => show(d),
      })),
      ...toolBar.map((o) => ({
        id: `outil-${o.key}`,
        name:
          o.key === 'figma'
            ? t('ticketCapture.palette.openFigma')
            : t('ticketCapture.palette.openTool', { name: o.name.toLowerCase() }),
        icon: 'view' as const,
        run: o.open,
      })),
      ...(closable(disp, active(disp))
        ? [
            {
              id: 'fermer-onglet',
              name: t('ticketCapture.palette.closeTab', { name: viewDef(active(disp)).name }),
              icon: 'close' as const,
              shortcut: '⌘W',
              run: () => setDisp((d) => closeView(d, active(d))),
            },
          ]
        : []),
      ...(disp.closed.some(viewExists)
        ? [
            {
              id: 'rouvrir-onglet',
              name: t('ticketCapture.palette.reopenTab'),
              icon: 'view' as const,
              shortcut: '⌘⇧T',
              run: () => setDisp((d) => reopenView(d, viewExists)),
            },
          ]
        : []),
      {
        id: 'scinder',
        name: disp.panes.length === 2 ? t('ticketCapture.palette.gather') : t('ticketCapture.splitRight'),
        icon: 'split' as const,
        shortcut: '⌘\\',
        run: () => setDisp(toggleSplit),
      },
      { id: 'disposition', name: t('ticketCapture.resetLayout'), icon: 'layout' as const, run: resetLayout },
      ...(worktree?.branch
        ? [
            {
              id: 'branche',
              name: t('ticketCapture.palette.copyBranch'),
              icon: 'copy' as const,
              run: () => window.atelier.copyToClipboard(worktree.branch),
            },
          ]
        : []),
    ],
  }
  useEffect(() => {
    registerTicket(() => paletteContext.current)
    return () => registerTicket(null)
  }, [])

  return (
    /* A workbench, not an object set down: everything is flush, the areas
       share a rule, and the room goes to the content rather than margins. */
    <div
      role="dialog"
      aria-label={t('ticketCapture.dialog')}
      className={`absolute inset-0 z-30 flex bg-background ${
        closing ? 'animate-[part_.14s_ease-in_forwards]' : 'animate-[voile_.16s_ease-out]'
      }`}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {headerBar}
        {banner}

        <ResizablePanelGroup
          orientation={sideBySide ? 'horizontal' : 'vertical'}
          /* The key forces a remount when the axis changes: otherwise the
             group keeps the sizes of the old direction. */
          key={sideBySide ? 'side' : 'bottom'}
          className="min-h-0 flex-1"
        >
          <ResizablePanel
            defaultSize={sessionBlockShown ? (sideBySide ? '50' : '52') : '100'}
            minSize="20"
            className="min-h-0 overflow-hidden"
          >
            <div className="flex h-full min-h-0 overflow-hidden">
              {/* One or two tab panes (#24), and below them the dock of the
                  ticket's views. The sidebar never changes: what depends on
                  the ticket lives here. The dock has its own strip, below the
                  content: it never hides a line, even scrolled to the end.
                  Modifs and Fichiers are tabs like « Files changed » on a PR:
                  you consult them, you don't keep them open all the time. */}

              <div ref={setWorkArea} className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-0 min-w-0 flex-1 bg-background"
                onLayoutChanged={(l, meta) => {
                  if (meta.isUserInteraction && typeof l.gauche === 'number' && disp.panes.length === 2)
                    setDisp((d) => resizePanes(d, l.gauche))
                }}
              >
                <ResizablePanel
                  id="gauche"
                  defaultSize={disp.panes.length === 2 ? String(disp.size) : '100'}
                  minSize="20"
                  className="min-h-0 min-w-0 overflow-hidden"
                >
                  {tabPane(0)}
                </ResizablePanel>
                {disp.panes.length === 2 && (
                  <>
                    <ResizableHandle />
                    <ResizablePanel
                      id="droite"
                      defaultSize={String(100 - disp.size)}
                      minSize="20"
                      className="min-h-0 min-w-0 overflow-hidden"
                    >
                      {tabPane(1)}
                    </ResizablePanel>
                  </>
                )}
              </ResizablePanelGroup>
              <div className={cn('flex shrink-0 justify-center px-2', dockCompact ? 'py-1' : 'pt-1.5 pb-2.5')}>
                <Dock documents={documentBar} tools={toolBar} setDragging={setDragging} compact={dockCompact} />
              </div>
              </div>
              {!sideBySide && propertiesPanel}
            </div>
          </ResizablePanel>

          {sessionBlockShown && (
            <>
              <ResizableHandle />
              <ResizablePanel
                defaultSize={sideBySide ? '50' : '48'}
                minSize="15"
                className="min-h-0 overflow-hidden"
              >
                <div className="flex h-full flex-col overflow-hidden bg-surface-panneau">
                  {/* The session tab bar: one tab per session, its state with
                      the design language's component; then the gauge,
                      Lisible / Terminal, Arrêter and the menu. A tab never
                      wraps: it truncates, and the row scrolls if it
                      overflows. On the right, when room runs out (container
                      queries on the bar), the gauge switches to a percentage,
                      then the labels to icons. */}
                  <div className="@container flex h-9 shrink-0 items-stretch bg-surface-cadre pr-1.5 shadow-[inset_0_-1px_0_var(--border)]">
                    <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
                    {sessionTabs.map((p) => {
                      const e = sessionState(p)
                      return (
                        <SessionTab
                          key={p}
                          isActive={sessionTab === p}
                          onSelect={() => setSessionTab(p)}
                          name={p === WORKFLOW ? workflowLabel : SESSION_NAMES[p]}
                          icon={<StateLabel state={e} showWord={false} label={SESSION_LABELS[e]} muted />}
                          mono={p === WORKFLOW}
                          dimmed={!hasSession(p)}
                          closeTitle={t('ticketCapture.sessionBar.removeTab')}
                          onClose={() => {
                            // We STOW the tab, we don't close the session: it
                            // goes on, and the properties bring it back.
                            setStowed((l) => [...l, p])
                            if (sessionTab === p) {
                              const other = sessionTabs.find((x) => x !== p)
                              if (other) setSessionTab(other)
                              else if (shells.length > 0) setSessionTab(`shell${shells[0]}`)
                            }
                          }}
                        />
                      )
                    })}

                    {shells.map((n) => (
                      <SessionTab
                        key={n}
                        isActive={sessionTab === `shell${n}`}
                        onSelect={() => setSessionTab(`shell${n}`)}
                        name={t('ticketCapture.sessionBar.terminal', { n })}
                        icon={<TerminalIcon className="size-3.5 text-trait" />}
                        closeTitle={t('ticketCapture.sessionBar.closeTerminal')}
                        onClose={() => {
                          void window.atelier.closeTerminal(shellKey(id ?? '', n))
                          setShells((l) => l.filter((x) => x !== n))
                          if (sessionTab === `shell${n}`) {
                            const other = shells.find((x) => x !== n)
                            if (other) setSessionTab(`shell${other}`)
                            else if (sessionTabs.length > 0) setSessionTab(sessionTabs[0])
                          }
                        }}
                      />
                    ))}

                    {/* A shell in the ticket's worktree, for what is done by
                        hand — an install, a test, a bit of git. */}
                    <button
                      onClick={() => {
                        const n = (shells.at(-1) ?? 0) + 1
                        setShells((l) => [...l, n])
                        setSessionTab(`shell${n}`)
                      }}
                      title={t('ticketCapture.sessionBar.newTerminalTitle')}
                      aria-label={t('ticketCapture.sessionBar.newTerminal')}
                      className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Plus className="size-3.5" />
                    </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 pl-2">
                      {/* The ticket session's readable view carries it as its life bar: one place for the number. */}
                      {!isShell && !(mode === 'readable' && sessionTab === 'ticket') && <ContextGauge c={tabContext} />}

                      {/* Lisible or Terminal: the same session, plain or raw.
                          Toggling does not touch the terminal, which stays
                          mounted underneath. A shell only has its terminal. */}
                      {!isShell && (
                        <div className="flex h-7 items-center rounded-md border p-0.5 text-note">
                          {(
                            [
                              { id: 'readable', name: t('ticketCapture.sessionBar.readable'), Icon: AlignLeft },
                              { id: 'terminal', name: t('ticketCapture.sessionBar.terminalMode'), Icon: TerminalIcon },
                            ] as const
                          ).map((x) => (
                            <button
                              key={x.id}
                              title={x.name}
                              aria-label={x.name}
                              onClick={() =>
                                setModes((s) => ({ ...s, [sessionTab as SessionPhase]: x.id }))
                              }
                              aria-pressed={mode === x.id}
                              className={cn(
                                'flex h-full items-center whitespace-nowrap rounded px-2 transition-colors @max-[640px]:px-1.5',
                                mode === x.id
                                  ? 'bg-accent font-medium text-foreground'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              <x.Icon className="hidden size-3.5 @max-[640px]:block" />
                              <span className="@max-[640px]:hidden">{x.name}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {!isShell &&
                        isAlive(sessionTab as SessionPhase) &&
                        stopButton(sessionTab as SessionPhase)}

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          title={t('ticketCapture.sessionBar.viewMenu')}
                          aria-label={t('ticketCapture.sessionBar.viewMenu')}
                          className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuLabel className="text-note font-normal text-muted-foreground">
                            {t('ticketCapture.sessionBar.layout')}
                          </DropdownMenuLabel>
                          {(
                            [
                              { id: 'auto', name: t('ticketCapture.sessionBar.auto'), icon: Maximize2 },
                              { id: 'bottom', name: t('ticketCapture.sessionBar.bottom'), icon: PanelBottom },
                              { id: 'right', name: t('ticketCapture.sessionBar.right'), icon: PanelRight },
                            ] as const
                          ).map((d) => (
                            <DropdownMenuItem
                              key={d.id}
                              onSelect={() => {
                                setPlacement(d.id)
                                localStorage.setItem('atelier.dispo', d.id)
                              }}
                              className="flex items-center justify-between gap-3"
                            >
                              <span className="flex items-center gap-2">
                                <d.icon className="size-3.5" />
                                {d.name}
                                {d.id === 'auto' && (
                                  <span className="text-note text-muted-foreground">
                                    {wide ? t('ticketCapture.sessionBar.autoBeside') : t('ticketCapture.sessionBar.autoBelow')}
                                  </span>
                                )}
                              </span>
                              {placement === d.id && <Check className="size-3.5 shrink-0" />}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={toggleSession}>
                            <EyeOff className="size-3.5" />
                            {t('ticketCapture.hideSession')}
                            <Shortcut keys="⌘J" className="ml-auto" />
                          </DropdownMenuItem>
                          {/* A resumed session replays the role it had at
                              start: starting over is the ONLY way to make it
                              hear a corrected role. */}
                          {!isShell && sessionTab !== DEMO && (
                            <DropdownMenuItem
                              onSelect={() => {
                                const p = sessionTab as SessionPhase
                                void window.atelier.forgetSession(id ?? '', p).then(() => {
                                  setSession('')
                                  setRestartCount((n) => n + 1)
                                })
                              }}
                            >
                              <RotateCcw className="size-3.5" />
                              {t('ticketCapture.sessionBar.startOver')}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {stopNotice && (
                    <div className="flex h-9 shrink-0 items-center gap-2.5 border-b px-4">
                      <StateIcon state={stopNotice.state} muted />
                      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
                        {stopNotice.text}
                      </span>
                      <Button size="sm" variant="outline" className="h-7" onClick={stopNotice.run}>
                        <RotateCcw className="size-3" />
                        {stopNotice.buttonLabel}
                      </Button>
                    </div>
                  )}

                  {/* One OR the other, full width: we toggle, we don't crop. */}
                  <div className="relative min-h-0 min-w-0 flex-1">
                    {id && !terminalShown && !stopNotice && (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        {sessionTab === DEMO ? (
                          <p className="text-ui text-muted-foreground">
                            {t('ticketCapture.empty.demoClosed')}
                          </p>
                        ) : sessionTab === WORKFLOW || isRouteStep(sessionTab) ? (
                          <p className="text-ui text-muted-foreground">
                            {launching
                              ? t('ticketCapture.empty.preparingWorktree')
                              : isRouteStep(sessionTab) && hasSession(sessionTab)
                                ? t('ticketCapture.empty.stepDone')
                                : t('ticketCapture.empty.noSession')}
                          </p>
                        ) : (
                          <>
                            <p className="max-w-[44ch] text-ui text-muted-foreground">
                              {project
                                ? t('ticketCapture.empty.noCleanup')
                                : t('ticketCapture.empty.chooseRepo')}
                            </p>
                            {phase === 'raw' && (
                              <Button size="sm" onClick={startCleanup} disabled={!project}>
                                {t('ticketCapture.cleanup')}
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                    {/* The readable view COVERS the terminal, which stays
                        mounted underneath: unmounting it would detach the
                        pseudo-terminal on every toggle. */}
                    {id && terminalShown && (
                      <div className="h-full">
                        <Terminal
                          key={`${keyOf(sessionTab)}:${restartCount}`}
                          id={keyOf(sessionTab)}
                          cwd={workDir}
                          slug={project?.slug ?? ''}
                          // The one from opening: the main process rereads the
                          // type from the database, and a change here would remount the terminal.
                          type={onResume.type}
                          active={!!project}
                          session={sessionTab === CLEANUP ? session || undefined : undefined}
                          onSession={rememberSession}
                        />
                      </div>
                    )}
                    {id &&
                      !isShell &&
                      mode === 'readable' &&
                      (terminalShown || hasSession(sessionTab as SessionPhase)) && (
                        <div className="absolute inset-0 z-10">
                          <ReadableView
                            ticket={id}
                            phase={sessionTab as SessionPhase}
                            working={isBusy(sessionTab as SessionPhase)}
                          />
                        </div>
                      )}
                  </div>
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>

      {sideBySide && propertiesPanel}

      {/* One question, alone, with all the room. Keeping an answer opens the
          next one in the turn: you answer in one go. */}
      {openAsk &&
        (() => {
          const a = asks.find((x) => x.qid === openAsk.qid)
          const q = a?.questions[openAsk.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${openAsk.i}`}
              q={q}
              position={openAsk.i + 1}
              total={a.questions.length}
              answer={answered(a.qid)[openAsk.i] ?? ''}
              onAnswer={(r) => {
                const answeredSoFar = { ...(answers[a.qid] ?? {}), [openAsk.i]: r }
                setAnswers((x) => ({ ...x, [a.qid]: answeredSoFar }))
                const nextIndex = a.questions.findIndex((_, i) => !answeredSoFar[i])
                setTimeout(() => setOpenAsk(nextIndex >= 0 ? { qid: a.qid, i: nextIndex } : null), 0)
              }}
              onClose={() => setOpenAsk(null)}
            />
          )
        })()}

      {id && answeringStep && stepWaiting && (
        <StepAnswerDialog
          step={stepWaiting.step}
          note={stepWaiting.note}
          onClose={() => setAnsweringStep(false)}
          onSend={async (text) => {
            const r = await window.atelier.routeAnswer(id, text)
            if (!r.ok) return
            setAnsweringStep(false)
            setStepWaiting(null)
            // The step starts again, told the person may have answered in the ticket.
            startWorkflow()
          }}
        />
      )}

      {id && (
        <PrDialog
          ticket={id}
          open={prDialogOpen}
          onClose={() => setPrDialogOpen(false)}
          onOpened={(r) => {
            setPrDialogOpen(false)
            setPr({ number: r.number, url: r.url, state: r.state })
          }}
        />
      )}

      {/* Stopping cuts work that may be in progress: we say what, beforehand. */}
      <AlertDialog open={stopRequest !== null} onOpenChange={(o) => !o && setStopRequest(null)}>
        <AlertDialogContent onKeyDown={submitOnCmdEnter(stopSession)}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('ticketCapture.stop.title', { name: sessionName(stopTarget) })}</AlertDialogTitle>
            <AlertDialogDescription>{AFTER_STOP[stopTarget]}</AlertDialogDescription>
          </AlertDialogHeader>
          {stopConsequences.length > 0 && (
            <ul className="flex flex-col gap-1 text-ui">
              {stopConsequences.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <CornerDownRight className="mt-[3px] size-3.5 shrink-0 text-trait" aria-hidden />
                  <span className="first-letter:uppercase">{c}</span>
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-ui">
              {t('ticketCapture.stop.keepRunning')}
              <Shortcut keys="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            <AlertDialogAction className="h-7 text-ui" onClick={stopSession}>
              {t('ticketCapture.stop.button')}
              <Shortcut keys="⌘↵" />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

const isShellTab = (o: string): boolean => o.startsWith('shell')

/** One line icon per document, the same in the toolbar, « + » and ⌘K. */
const DOCUMENT_ICONS: Record<TicketDocument, LucideIcon> = {
  ticket: FileText,
  plan: ListChecks,
  journal: ScrollText,
  changes: GitCompareArrows,
  files: FolderTree,
  demo: CirclePlay,
}

/** The name of the ⌘K command that opens each document. */
const OPEN_DOCUMENT_LABELS: Record<TicketDocument, string> = {
  ticket: t('ticketCapture.openDocument.ticket'),
  plan: t('ticketCapture.openDocument.plan'),
  journal: t('ticketCapture.openDocument.journal'),
  changes: t('ticketCapture.openDocument.changes'),
  files: t('ticketCapture.openDocument.files'),
  demo: t('ticketCapture.openDocument.demo'),
}

/** A field you type in: ⌥ composes a character there, it must not switch tabs. */
const editable = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/**
 * The ticket's Figma screen, in its properties: its name (a click opens the
 * Figma tab), a pencil to change it. Enter saves, Escape cancels, an empty
 * field clears it.
 */
function FigmaLinkField({
  link,
  onOpen,
  onChange,
}: {
  link: string
  onOpen: () => void
  onChange: (l: string) => void
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(link)
  if (!isFigmaAvailable()) return <span className="text-note text-muted-foreground">{t('ticketCapture.figmaField.restart')}</span>
  if (editing) {
    const valid = draft.trim() === '' || isFigmaLink(draft)
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setEditing(false)
          }
          if (e.key === 'Enter' && valid) {
            onChange(draft.trim())
            setEditing(false)
          }
        }}
        onBlur={() => setEditing(false)}
        placeholder="https://www.figma.com/design/…"
        aria-label={t('ticketCapture.figmaField.inputLabel')}
        aria-invalid={!valid || undefined}
        className="h-6 min-w-0 flex-1 rounded border bg-background px-1.5 font-mono text-note outline-none focus:ring-1 focus:ring-ring/40 aria-invalid:border-etat-danger"
      />
    )
  }
  return (
    <>
      {link ? (
        <button
          onClick={onOpen}
          className="-mx-1 min-w-0 truncate rounded px-1 text-left hover:bg-accent"
          title={t('ticketCapture.figmaField.openTab')}
        >
          {nameFromLink(link)}
        </button>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
      <span className="flex-1" />
      <button
        onClick={() => {
          setDraft(link)
          setEditing(true)
        }}
        title={link ? t('ticketCapture.figmaField.change') : t('ticketCapture.figmaField.link')}
        aria-label={t('ticketCapture.figmaField.label')}
        className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <PenLine className="size-3.5" />
      </button>
    </>
  )
}

/** The Démo tab's icon: where the demo stands, without the word (it is in the header). */
const DEMO_TAB_STATES: Record<Exclude<NonNullable<BoardStatus['demo']>['state'], 'none' | 'upcoming'>, StateName> = {
  toTest: 'waitingOnYou',
  queued: 'pending',
  running: 'active',
  idle: 'waitingOnYou',
  backToCode: 'error',
  passed: 'done',
  waitingOnYou: 'waitingOnYou',
}

/**
 * A tab: a word, and if needed an icon (a session's state), a badge
 * (`+81 −3`) and a cross on hover. The active one reads by the ink rule under
 * the word; a tab without content is dimmed, not hidden.
 */
function SessionTab({
  isActive,
  onSelect,
  name,
  icon,
  badge,
  dimmed,
  mono,
  onClose,
  closeTitle,
}: {
  isActive: boolean
  onSelect: () => void
  name: string
  icon?: React.ReactNode
  badge?: string
  dimmed?: boolean
  mono?: boolean
  /** stow this tab, if allowed */
  onClose?: () => void
  closeTitle?: string
}): React.JSX.Element {
  // The active rule lives on the CONTAINER, not on the button: with the cross
  // beside it, it stopped short of it and looked offset.
  return (
    <div
      className={cn(
        'group/onglet flex shrink-0 items-center px-0.5 pb-px first:pl-1',
        isActive && 'bg-surface-panneau shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)] first:shadow-[inset_-1px_0_0_var(--border)]',
      )}
    >
      <button
        onClick={onSelect}
        aria-current={isActive}
        title={name}
        className={cn(
          'flex h-7 min-w-0 max-w-[180px] items-center gap-1.5 whitespace-nowrap rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
          isActive ? 'font-medium text-foreground' : dimmed ? 'text-muted-foreground/60' : 'text-muted-foreground',
          onClose && 'pr-1',
        )}
      >
        {icon}
        <span className={cn('min-w-0 truncate', mono && 'font-mono text-note')}>{name}</span>
        {badge && <span className="font-mono text-note font-normal text-muted-foreground">{badge}</span>}
        {onClose && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            title={closeTitle}
            className="rounded p-0.5 text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover/onglet:opacity-100"
          >
            <X className="size-3" />
          </span>
        )}
      </button>
    </div>
  )
}

/** The ticket's type, changed by hand: a neutral icon, a word, no colour. */
function TypeMenu({
  type,
  initial,
  onChange,
}: {
  type: TicketType
  initial: TicketType
  onChange: (t: TicketType) => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="-mx-1 flex shrink-0 items-center gap-1 rounded px-1 text-note text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        title={
          type !== initial
            ? t('ticketCapture.typeMenu.changeFrom', { type: model(initial).name.toLowerCase() })
            : t('ticketCapture.typeMenu.change')
        }
      >
        <TypeIcon type={type} />
        {model(type).name}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {TEMPLATES.map((t) => {
          return (
            <DropdownMenuItem key={t.id} onSelect={() => onChange(t.id)}>
              <TypeIcon type={t.id} />
              {t.name}
              {t.id === type && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** « Ouvrir »: the ticket's folder in the default editor, another one, the Finder, or its path copied. */
function OpenMenu({ path }: { path: string }): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 px-2 text-note" title={t('ticketCapture.openMenu.title')}>
          <SquareArrowOutUpRight className="size-3.5" />
          {t('ticketCapture.openMenu.button')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="truncate font-mono text-note font-normal text-muted-foreground">
          {path.replace(/^\/Users\/[^/]+/, '~')}
        </DropdownMenuLabel>
        <OpenWithItems path={path} />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(path)}>
          <FolderOpen className="size-3.5" />
          {t('ticketCapture.openMenu.reveal')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(path)}>
          <Clipboard className="size-3.5" />
          {t('ticketCapture.openMenu.copyPath')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The ticket being written: breathing lines rather than a spinner — they say
 * « it is being written », which is exactly what is happening.
 */
function WritingPlaceholder({ label }: { label: string }): React.JSX.Element {
  const widths = ['92%', '78%', '85%', '45%', '88%', '66%']
  return (
    <div className="flex flex-col gap-5">
      <StateLabel state="active" label={label} large />
      <div className="flex flex-col gap-3 text-muted-foreground">
        {widths.map((l, i) => (
          <div key={i} className="ligne-fantome" style={{ width: l, animationDelay: `${i * 160}ms` }} />
        ))}
      </div>
    </div>
  )
}
