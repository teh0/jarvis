import { HomeShell, SALON_GO, type SalonGo } from './HomeShell'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { toast } from 'sonner'
import type { HomeData, HomeMission } from '../../shared/home'
import type { Project, RepoLink } from '../../shared/types'
import { t } from '../../shared/i18n'
import { DesktopWindow, TitleMark } from '@/components/bureau/window'
import { Dot } from './ChatThread'
import { DESKTOP_ICON, DESKTOP_LABEL, ProjectSquare } from '@/components/bureau/projectSquare'
import { WindowCard } from '@/components/bureau/windowCard'
import { DesktopToast } from '@/components/bureau/toast'
import { AppIcon } from '@/components/bureau/appIcon'
import { AiGauge } from '@/components/bureau/aiGauge'
import { LogoCells } from '@/components/bureau/logoCells'
import Shade from './Shade'
import { NowWidget, WeekWidget } from '@/components/bureau/weekWidget'
import { WidgetLayer } from '@/components/bureau/widgetFrame'
import { TokensWidget } from '@/components/bureau/tokensWidget'
import { EmptyState } from '@/components/bureau/pane'
import { BAR, MAX_DESKS, TOP, appWindow, clampPlace, contentOf, desktopSurface, frameOf, isProjectTool, missionWindow, newWindow, pageWindow, projectWindow, releasedPlace, ticketWindow, snapFor, useWindows, type AppId, type Area, type Content, type Mode, type ProjectEntry, type ProjectTool, type Snap, type Win, type WindowPlace } from '@/components/bureau/windows'
import { type Statut } from '@/components/bureau/missionHeader'
import { isMuted, play, setMuted } from '@/components/bureau/sounds'
import { useSkin, type Skin } from '@/components/theme'
import { ArrowLeft, ArrowRight, ChartBar, Grid, Keyboard, Layers, Maximize2, Minus, Notification, NotificationOff, Plus, Rocket, Screen, Search, X } from '@/components/design/icons'
import { Shortcut } from '@/components/design/misc'
import { MenuHead } from '@/components/bureau/menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import ProjectWindow from './ProjectWindow'
import Chat from './Chat'
import TaskManager from './TaskManager'
import Trash, { TrashIcon } from './Trash'
import TicketWindow from './TicketWindow'
import Browser from './Browser'
import TaskbarPlayer from './TaskbarPlayer'
import { DeviceStart } from './DeviceStart'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'


/** A mission's status on the desktop, from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function statutOf(m: HomeMission, waiting: boolean): Statut {
  if (waiting || m.state === 'asks') return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.state === 'working' || m.status === 'running') return 'actif'
  return 'disponible'
}

/**
 * Jarvis's desktop (langage.md, « Jarvis OS », 2026-10-25: « Toile grise, un accent »): the grey scene, every project
 * a drawn square at the top left, double-clicked into its window — its missions as contacts —; the trash; the bar at
 * the bottom with the « Jarvis » menu, a name per open window, the player and the clock. What waits on you is said
 * once where it is: the amber count on the project's square, the amber line under the window's name, the toast.
 */
export default function Desktop({
  projects,
  links,
  onSearch,
  renderApp,
  removeProject,
}: {
  projects: Project[]
  /** what GitHub says of each project's repo, by slug */
  links: Map<string, RepoLink>
  onSearch: () => void
  /** one of Jarvis's screens, drawn in an application window: settings, design system, a project's tool */
  renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode
  /** « Retirer de Jarvis », from a project's window */
  removeProject: (project: Project) => void
}): React.JSX.Element {
  const [home, setHome] = useState<HomeData | null>(null)
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.home().then((d) => alive && setHome(d)).catch(() => undefined)
    read()
    const timer = setInterval(read, 4000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  const { all, wins, active, open: openAt, patch, raise, close, rename, cycle, desk, desks, goTo, addDesk, moveTo, toggleDesktop } = useWindows()
  // Jarvis's version, at the head of its menu: read once, from what the footer knows.
  const [version, setVersion] = useState('')
  useEffect(() => {
    void window.atelier.footer?.().then((f) => setVersion(f.version ? `v${f.version}` : '')).catch(() => undefined)
  }, [])
  // The « Jarvis » menu, held open by us: the « + » on a project's row starts a mission and closes it itself.
  const [menuOpen, setMenuOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  // The trash full or empty (Theo, 2026-10-24): whether some finished work's folder can go, counted without measuring.
  const [trash, setTrash] = useState(0)
  useEffect(() => {
    const read = (): void => void window.atelier.purgeCount?.().then(setTrash).catch(() => undefined)
    read()
    const timer = setInterval(read, 30_000)
    window.addEventListener('jarvis:trash-changed', read)
    return () => {
      clearInterval(timer)
      window.removeEventListener('jarvis:trash-changed', read)
    }
  }, [])
  // The work area, measured: where windows live, between the top strip and the taskbar.
  const work = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<Area>({ w: 0, h: 0 })
  useEffect(() => {
    const el = work.current
    if (!el) return
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // A window opens where it is offered — or where it was left, if it is remembered (windows.ts, rule 4).
  const openWindow = (id: string, offered: WindowPlace): void => openAt(id, offered, area)
  // Where the dragged window would snap, drawn before it is dropped, right under it.
  const [preview, setPreview] = useState<{ id: string; snap: Snap } | null>(null)
  // The window the keyboard just brought to the front, and the press that did (its key): its frame flashes a rule
  // for 600 ms so the eye finds it (window.tsx, `flash`). Never on a click: the pointer is already there.
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null)
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(null), 600)
    return () => clearTimeout(timer)
  }, [flash])
  const focusByKey = (id: string | null): void => {
    if (id) setFlash({ id, n: Date.now() })
  }
  // A window closes: gone from the desktop, its page's address forgotten with it.
  const closeWindow = (w: Win, c: Content | null = contentOf(w.id)): void => {
    close(w.id)
    if (c && (c.kind === 'page' || c.kind === 'ticket')) setPages(({ [w.id]: _, ...rest }) => rest)
  }
  // The keyboard (langage.md, « Raccourcis »): ⌘↑ maximise or restore, ⌘← ⌘→ a half, ⌘↓ or ⌘M reduce, ⌘W close,
  // ⌘` the next window (⇧⌘` the previous), ⌃Tab the switcher.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable="true"]')) return
      if (e.metaKey && e.shiftKey && e.key === 'Escape') {
        e.preventDefault()
        openTasks()
        return
      }
      // ⌃Tab, as Alt+Tab: held, a panel of the desktop's windows; each Tab moves the choice; letting ⌃ go brings it up.
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault()
        const n = wins.length
        if (n > 1) setSwitching((k) => (k === null ? 1 : (k + (e.shiftKey ? n - 1 : 1)) % n))
        return
      }
      if (e.key === 'F3') {
        e.preventDefault()
        setOverview((o) => !o)
        return
      }
      if (e.key === 'Escape' && overview) {
        setOverview(false)
        return
      }
      // The desktops (rule 3): ⌃1 to ⌃4 one of them, ⌃← ⌃→ the one beside.
      if (e.ctrlKey && !e.metaKey && /^[1-4]$/.test(e.key)) {
        e.preventDefault()
        goTo(Number(e.key))
        return
      }
      if (e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault()
        goTo(desk + (e.key === 'ArrowLeft' ? -1 : 1))
        return
      }
      // ⌘D: show the desktop, then bring the windows back.
      if (e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        toggleDesktop()
        return
      }
      if (!e.metaKey || e.ctrlKey || e.altKey) return
      // ⌘` goes round the desktop's windows on screen; ⇧⌘` the other way.
      if (e.code === 'Backquote') {
        e.preventDefault()
        focusByKey(cycle(e.shiftKey))
        return
      }
      if (e.shiftKey) return
      // ⌘W and ⌘M act on the focused window; with none, they do nothing — the Mac's own lights still close and reduce
      // Jarvis itself. Handled here, Electron's default menu doesn't get them.
      const w = wins.find((x) => x.id === active && !x.minimised)
      if (e.key.toLowerCase() === 'w' || e.key.toLowerCase() === 'm') {
        e.preventDefault()
        if (!w) return
        if (e.key.toLowerCase() === 'w') closeWindow(w)
        else patch(w.id, { minimised: true })
        return
      }
      if (!w) return
      const to: Partial<Record<string, Mode | 'min'>> = { ArrowUp: w.mode === 'normal' ? 'max' : 'normal', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'min' }
      const m = to[e.key]
      if (!m) return
      e.preventDefault()
      patch(w.id, m === 'min' ? { minimised: true } : { mode: m })
    }
    const onUp = (e: KeyboardEvent): void => {
      if (e.key !== 'Control') return
      setSwitching((k) => {
        if (k !== null) {
          const order = [...wins].sort((a, b) => b.z - a.z)
          const w = order[k]
          if (w) {
            raise(w.id)
            focusByKey(w.id)
          }
        }
        return null
      })
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
    }
  })

  // What starts waiting on you, told once: a toast rises over the bar — the project's square, the verb, one line —,
  // a click opens the mission; one short chime for what arrived together. Not for what already waited when Jarvis
  // opened: only what changes.
  const told = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!home) return
    const key = (w: HomeData['waiting'][number]): string => `${w.mission}:${w.kind}:${w.detail}`
    const now = new Set(home.waiting.map(key))
    if (told.current === null) {
      told.current = now
      return
    }
    const fresh = home.waiting.filter((w) => !told.current?.has(key(w)))
    if (fresh.length) play('message')
    for (const w of fresh) showWaiting(w)
    told.current = now
  }, [home])
  /** The toast for one thing that waits on you: its verb, its mission, what it is about. */
  const showWaiting = (w: HomeData['waiting'][number]): void =>
    void toast.custom(
      (id) => (
        <DesktopToast
          square={<ProjectSquare project={w.project} name={w.projectName} size={28} />}
          title={`${t(`bureau.verb.${w.kind}`)} · ${w.label}`}
          tone="attention"
          line={w.kind === 'release' ? t('bureau.toastRelease', { detail: w.detail }) : w.kind === 'demo' ? t('bureau.toastTest') : w.detail || t('bureau.toastQuestion')}
          onOpen={() => {
            toast.dismiss(id)
            openMission(w.project, w.session)
          }}
          onClose={() => toast.dismiss(id)}
        />
      ),
      { duration: 8000, unstyled: true },
    )
  // A handle for a script that drives Jarvis in development (scripts/capture.mjs, `window.jarvisDemo`): a toast on
  // demand, to look at it. Nothing of the app's own goes through it.
  useEffect(() => {
    const w = window as unknown as { jarvisDemo?: { showWaiting: typeof showWaiting } }
    w.jarvisDemo = { showWaiting }
    return () => {
      delete w.jarvisDemo
    }
  })

  const waitingIn = (project: string): number => (home?.waiting ?? []).filter((w) => w.project === project).length
  const isWaiting = (m: HomeMission): boolean => (home?.waiting ?? []).some((w) => w.mission === m.id)
  const [widgetLayer, setWidgetLayer] = useState<HTMLDivElement | null>(null)
  // Something works: the mark on the floor pulses quicker.
  const liveBusy = (home?.missions ?? []).some((m) => statutOf(m, isWaiting(m)) === 'actif')
  // A maximised window hides the desktop: its living cells stop until it shows again.
  const covered = wins.some((w) => !w.minimised && w.mode === 'max')

  // A project's window: one per project, 960 × 640 in the middle of the work area, where it was left afterwards.
  // Under the Jarvis skin, Jarvis is Discord's (HomeShell.tsx): a project, a mission, a tool open in its rail and its
  // column, never in a window — the menu, a toast, the palette land there too.
  const salon = (go: SalonGo): boolean => {
    if (skin !== 'jarvis') return false
    window.dispatchEvent(new CustomEvent<SalonGo>(SALON_GO, { detail: go }))
    return true
  }
  const openProject = (project: string): void => void (salon({ project }) || openWindow(projectWindow(project), { x: Math.max(0, area.w / 2 - 480), y: Math.max(0, area.h / 2 - 320), w: Math.min(960, area.w), h: Math.min(640, area.h) }))
  // Where each project's window is open — its missions, or one of its tools —, remembered with the windows.
  const [entries, setEntries] = useState<Record<string, ProjectEntry>>(() => {
    try {
      return JSON.parse(localStorage.getItem('jarvis.bureau.entries') ?? '{}') as Record<string, ProjectEntry>
    } catch {
      return {}
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('jarvis.bureau.entries', JSON.stringify(entries))
    } catch {
      /* not remembered */
    }
  }, [entries])
  const setEntry = (project: string, entry: ProjectEntry): void => setEntries((x) => ({ ...x, [projectWindow(project)]: entry }))
  // A project whose setup isn't over has no missions yet: it opens on its setup assistant, where it was left.
  const open = (project: string): void => {
    if (salon({ project })) return
    void window.atelier
      .foundation(project)
      .then((r) => (r.source === 'repo' && r.foundation ? openProject(project) : openApp('setup', project)))
      .catch(() => openProject(project))
  }
  // A mission's conversation, beside its project's messenger (rule 3: Jarvis places it, the rest of the work area).
  const besideMessenger = (project: string): { x: number; y: number; w: number; h: number } => {
    const m = wins.find((w) => w.id === projectWindow(project) && !w.minimised)
    const x = m ? Math.min(m.place.x + m.place.w + 12, area.w - 520) : 120
    return { x, y: 0, w: Math.max(520, area.w - x - 290), h: area.h }
  }
  const openMission = (project: string, session: string): void => void (salon({ project, session }) || openWindow(missionWindow(project, session), besideMessenger(project)))
  const [fresh, setFresh] = useState(0)
  const startMission = (project: string): void => {
    if (salon({ project, fresh: true })) return
    const n = Date.now()
    setFresh(n)
    openWindow(newWindow(project, n), besideMessenger(project))
  }
  // One of Jarvis's screens as an application window, centred in the work area. A project's tool is an entry of the
  // project's window: asked for, that window opens on it.
  const openApp = (app: AppId, project = ''): void => {
    if (project && (isProjectTool(app) || app === 'setup') && salon({ project, tool: app as ProjectTool | 'setup' })) return
    if (project && isProjectTool(app)) {
      setEntry(project, app)
      return openProject(project)
    }
    openWindow(
      appWindow(app, project),
      // The installer at an installer's size (880 × 600): one page at a time needs no more.
      app === 'trash'
        ? { x: Math.max(0, area.w - 760), y: Math.max(0, area.h - 480), w: 700, h: 420 }
        : app === 'setup' || app === 'revise'
        ? // Wide enough for its steps, the conversation of the setup and what it has found (Theo, 2026-10-26).
          { x: Math.max(0, area.w / 2 - Math.min(1240, area.w) / 2), y: Math.max(0, area.h / 2 - Math.min(780, area.h) / 2), w: Math.min(1240, area.w), h: Math.min(780, area.h) }
        : { x: Math.max(0, area.w / 2 - 420), y: 24, w: 840, h: Math.max(420, area.h - 80) },
    )
  }
  // The web pages and the device: each window's address (and a page's title), remembered with the windows.
  const [pages, setPages] = useState<Record<string, { url: string; title?: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('jarvis.bureau.pages') ?? '{}') as Record<string, { url: string; title?: string }>
    } catch {
      return {}
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('jarvis.bureau.pages', JSON.stringify(pages))
    } catch {
      /* not remembered */
    }
  }, [pages])
  const setPage = (id: string, p: Partial<{ url: string; title: string }>): void => setPages((x) => ({ ...x, [id]: { ...(x[id] ?? { url: '' }), ...p } }))
  // A web page in its window, as a browser's tab: the same address comes back to its window, another opens a new one,
  // stepped from the last. Empty, from the menu: a blank page, its address bar ready.
  const openPage = (url: string, project = ''): void => {
    const same = url ? all.find((w) => w.id.startsWith('w:') && contentOf(w.id)?.project === project && pages[w.id]?.url === url) : undefined
    if (same) return raise(same.id)
    const id = pageWindow(project, Date.now())
    const k = wins.filter((w) => w.id.startsWith('w:')).length
    setPage(id, { url })
    openWindow(id, { x: Math.max(0, area.w / 2 - 460) + k * 28, y: 16 + k * 26, w: Math.min(980, area.w), h: Math.max(420, area.h - 60) })
  }
  // The device (serve-sim, serve-emu): one window, a phone's shape on the right of the work area.
  const showDevice = (url = ''): void => {
    const id = appWindow('device')
    if (url) setPage(id, { url })
    openWindow(id, { x: Math.max(0, area.w - 440), y: 0, w: 420, h: Math.min(area.h, 860) })
  }
  // A ticket's property sheet: beside its mission's window, a little lower each time, its name kept for its title.
  const openTicket = (project: string, session: string, ticket: string, label: string): void => {
    if (salon({ project, session })) return
    const id = ticketWindow(project, session, ticket)
    setPage(id, { url: '', title: label })
    const k = wins.filter((w) => w.id.startsWith('t:')).length
    openWindow(id, { x: Math.max(0, area.w - 700) - k * 26, y: 24 + k * 26, w: 660, h: Math.max(420, area.h - 80) })
  }
  const hostOf = (u: string): string => {
    try {
      return new URL(u).host
    } catch {
      return u
    }
  }
  const pageTitle = (id: string): string => pages[id]?.title || (pages[id]?.url ? hostOf(pages[id].url) : t('bureau.app.browser'))
  // The task manager: a smaller window, top right of the work area. Also ⌘⇧Échap, as Windows' Ctrl+Shift+Esc.
  const openTasks = (): void => openWindow(appWindow('tasks'), { x: Math.max(0, area.w - 640), y: 12, w: 600, h: 460 })
  // The desktop's gestures, for what lives outside it: a session's page, a link, the search.
  const surface = useRef({ openPage, showDevice, openTicket, open, openMission, startMission, openApp, openTasks })
  surface.current = { openPage, showDevice, openTicket, open, openMission, startMission, openApp, openTasks }
  useEffect(() => {
    desktopSurface.current = {
      openUrl: (u, project) => surface.current.openPage(u, project),
      showDevice: (u) => surface.current.showDevice(u),
      openTicket: (project, session, ticket, label) => surface.current.openTicket(project, session, ticket, label),
      openProject: (project) => surface.current.open(project),
      openMission: (project, session) => surface.current.openMission(project, session),
      startMission: (project) => surface.current.startMission(project),
      openApp: (app, project) => (app === 'tasks' ? surface.current.openTasks() : surface.current.openApp(app, project)),
    }
    return () => {
      desktopSurface.current = null
    }
  }, [])
  // « Réorganiser en cascade »: every window of the desktop back to its size, stepped from the top left.
  const cascade = (): void =>
    wins
      .filter((w) => !w.minimised)
      .sort((a, b) => a.z - b.z)
      .forEach((w, i) => patch(w.id, { mode: 'normal', place: clampPlace({ ...w.place, x: 110 + i * 34, y: 8 + i * 30 }, area) }))
  // The overview (F3): every window of every desktop at a glance.
  const [overview, setOverview] = useState(false)
  // The ⌃Tab switcher: which window of the desktop is picked while ⌃ is held, null when closed.
  const [switching, setSwitching] = useState<number | null>(null)
  // A mission's title for its window and its taskbar button: as Jarvis lists it.
  const missionOf = (session: string): HomeMission | undefined => (home?.missions ?? []).find((m) => m.session === session)

  /**
   * What a window is, in a few words, for the overview and the ⌃Tab switcher: its name, its project, and for a mission
   * its state in one word of the closed vocabulary — amber only when it waits on you.
   */
  const describe = (w: Win): { title: string; sub: string; p?: Project; state?: { word: string; dot: 'attention' | 'active' | 'success' | 'neutral' } } => {
    const c = contentOf(w.id)
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    if (!c) return { title: w.id, sub: '' }
    if (c.kind === 'app') return { title: t(`bureau.app.${c.app}`), sub: p?.name ?? 'Jarvis', p }
    if (c.kind === 'page') return { title: pageTitle(w.id), sub: pages[w.id]?.url || p?.name || '', p }
    if (c.kind === 'ticket') return { title: pages[w.id]?.title || t('bureau.ticket'), sub: p?.name ?? '', p }
    if (c.kind === 'project') return { title: p?.name ?? '', sub: waitingIn(c.project) > 0 ? t('bureau.waitingCount', { count: waitingIn(c.project) }) : '', p }
    if (c.kind === 'new') return { title: t('bureau.newMissionShort'), sub: p?.name ?? '', p }
    const m = missionOf(c.session)
    const statut = m ? statutOf(m, isWaiting(m)) : 'disponible'
    const state =
      statut === 'attention'
        ? { word: t('mission.state.waiting'), dot: 'attention' as const }
        : statut === 'actif'
          ? { word: t('mission.state.running'), dot: 'active' as const }
          : statut === 'termine'
            ? { word: t('mission.state.done'), dot: 'success' as const }
            : { word: t('mission.state.discussion'), dot: 'neutral' as const }
    return { title: m?.title || t('bureau.discussion'), sub: p?.name ?? '', p, state }
  }
  /** A window's card (windowCard.tsx), described: the switcher and the overview draw it. */
  const cardOf = (w: Win, onPick: () => void, picked = false, floating = false): React.JSX.Element => {
    const { title, sub, p, state } = describe(w)
    return <WindowCard key={w.id} title={title} sub={sub} project={p ? { path: p.path, name: p.name } : undefined} state={state} picked={picked} floating={floating} onPick={onPick} />
  }

  /** Whether a mission's brain, or one of a project's, is at work: the blue line under the window's name. */
  const runs = (m: HomeMission | undefined): boolean => !!m && statutOf(m, isWaiting(m)) === 'actif'
  const runsIn = (project: string): boolean => (home?.missions ?? []).some((m) => m.project === project && runs(m))

  /**
   * A window's tab in the bar (Theo, 2026-10-25: « les onglets ne font pas trop onglet »): 34 px, its icon at 16 px —
   * the project's square, else the screen's Carbon icon — and its name; the one that is up sits on a lifted surface
   * with its rule and 6 px corners, its name at 500, the others plain; a 2 px line at its foot says once what it holds — blue, a
   * session runs; amber, breathing, it waits on you (bureau.css, `.bureau-tache`).
   */
  const TaskButton = ({ w, on }: { w: Win; on: boolean }): React.JSX.Element | null => {
    const c = contentOf(w.id)
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    if (!c) return null
    const m = c.kind === 'mission' ? missionOf(c.session) : undefined
    const name =
      c.kind === 'page'
        ? pageTitle(w.id)
        : c.kind === 'ticket'
          ? pages[w.id]?.title || t('bureau.ticket')
          : c.kind === 'app'
            ? `${t(`bureau.app.${c.app}`)}${p ? ` · ${p.name}` : ''}`
            : c.kind === 'project'
              ? p?.name ?? ''
              : c.kind === 'mission'
                ? m?.title || t('bureau.discussion')
                : t('bureau.newMissionShort')
    if ((c.kind === 'project' || c.kind === 'mission' || c.kind === 'new') && !p) return null
    const waiting = p ? (c.kind === 'project' ? waitingIn(p.path) > 0 : m ? isWaiting(m) || m.state === 'asks' : false) : false
    const live = p ? (c.kind === 'project' ? runsIn(p.path) : runs(m)) : false
    const icon =
      c.kind === 'app' ? (
        <AppIcon app={c.app} className="size-4" />
      ) : c.kind === 'page' ? (
        <AppIcon app="browser" className="size-4" />
      ) : c.kind === 'ticket' ? (
        <AppIcon app="ticket" className="size-4" />
      ) : p ? (
        <ProjectSquare project={p.path} name={p.name} size={16} />
      ) : null
    return (
      <button
        type="button"
        className="bureau-tache flex h-[34px] max-w-60 min-w-0 items-center gap-2 px-3 text-body"
        data-on={on ? '' : undefined}
        data-live={live && !waiting ? '' : undefined}
        data-flash={waiting ? '' : undefined}
        onClick={() => (on ? patch(w.id, { minimised: true }) : raise(w.id))}
      >
        {icon}
        <span className="truncate">{name}</span>
      </button>
    )
  }

  // The wallpaper, the desktop's right click under the XP skin alone, remembered; the Jarvis skin is the scene, its
  // near-black floor (jarvis.css, `--bureau-fond-ecran`) and Jarvis's mark in cells at its centre (logoCells.tsx), nothing to choose.
  const WALLS = ['colline', 'cases', 'ciel', 'aurore', 'uni'] as const
  const { skin } = useSkin()
  const wallKey = (s: Skin): string => (s === 'jarvis' ? 'jarvis.bureau.wall.jarvis' : 'jarvis.bureau.wall')
  const readWall = (s: Skin): string => {
    try {
      return localStorage.getItem(wallKey(s)) ?? (s === 'jarvis' ? 'cases' : 'colline')
    } catch {
      return s === 'jarvis' ? 'cases' : 'colline'
    }
  }
  const [walls, setWalls] = useState<Record<Skin, string>>(() => ({ xp: readWall('xp'), jarvis: readWall('jarvis') }))
  const wall = skin === 'jarvis' ? 'scene' : walls[skin]
  const chooseWall = (w: string): void => {
    setWalls((all) => ({ ...all, [skin]: w }))
    try {
      localStorage.setItem(wallKey(skin), w)
    } catch {
      /* not remembered */
    }
  }
  // An image chosen on the Mac, brought to the screen's size and kept in this browser's storage (a few hundred kB).
  const wallInput = useRef<HTMLInputElement>(null)
  const [wallImage, setWallImage] = useState<string>(() => {
    try {
      return localStorage.getItem('jarvis.bureau.wallImage') ?? ''
    } catch {
      return ''
    }
  })
  const takeWallImage = (file: File): void => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, (window.screen.width * window.devicePixelRatio) / img.width)
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      const data = c.toDataURL('image/jpeg', 0.86)
      URL.revokeObjectURL(url)
      setWallImage(data)
      try {
        localStorage.setItem('jarvis.bureau.wallImage', data)
      } catch {
        /* too big to remember: shown until Jarvis restarts */
      }
      chooseWall('image')
    }
    img.src = url
  }

  /**
   * A taskbar button's right click, as Windows 7's jump lists: what it holds at hand — a project's missions under
   * way and a new one, a mission's project —, then the window's own gestures.
   */
  const jumpList = (w: Win): React.ReactNode => {
    const c = contentOf(w.id)
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    const missions = p ? (home?.missions ?? []).filter((m) => m.project === p.path && m.status !== 'done').slice(0, 6) : []
    return (
      <>
        {c?.kind === 'project' && p && (
          <>
            {missions.length > 0 && <ContextMenuLabel>{t('bureau.gadget')}</ContextMenuLabel>}
            {missions.map((m) => (
              <ContextMenuItem key={m.id} onSelect={() => openMission(p.path, m.session)}>
                <Dot state={isWaiting(m) ? 'attention' : runs(m) ? 'active' : 'neutral'} className="mx-[5px]" />
                <span className="min-w-0 flex-1 truncate">{m.title || t('bureau.discussion')}</span>
                {isWaiting(m) && <span className="ml-auto shrink-0 pl-4 font-mono text-small font-normal text-[var(--bureau-attention-texte)]">{t('bureau.waits')}</span>}
              </ContextMenuItem>
            ))}
            {missions.length > 0 && <ContextMenuSeparator />}
            <ContextMenuItem onSelect={() => startMission(p.path)}>
              <Rocket />
              {t('bureau.jump.newMission')}
            </ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        {(c?.kind === 'mission' || c?.kind === 'new') && p && (
          <>
            <ContextMenuItem onSelect={() => open(p.path)}>
              <ProjectSquare project={p.path} name={p.name} size={16} />
              {t('bureau.jump.missionsOf', { name: p.name })}
            </ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        <ContextMenuItem onSelect={() => (w.minimised ? raise(w.id) : patch(w.id, { minimised: true }))}>
          {w.minimised ? <Maximize2 /> : <Minus />}
          {w.minimised ? t('bureau.jump.restore') : t('bureau.minimise')}
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => close(w.id)}>
          <X />
          {t('bureau.jump.closeWindow')}
        </ContextMenuItem>
      </>
    )
  }

  const live = (home?.missions ?? [])
    .filter((m) => m.status !== 'done')
    .map((m) => ({ m, waiting: isWaiting(m) }))
    .sort((a, b) => Number(b.waiting || b.m.state === 'asks') - Number(a.waiting || a.m.state === 'asks'))

  return (
    <div
      className="bureau light absolute inset-0 z-40 overflow-hidden select-none"
      data-wall={wall === 'scene' || (wall === 'image' && !wallImage) ? undefined : wall}
      style={wall === 'image' && wallImage ? { background: `var(--bureau-fond-uni) url(${wallImage}) center / cover no-repeat` } : undefined}
    >
      {/* The Jarvis skin's background (Theo, 2026-10-26: « le logo en blanc centré, composé de cellules qui pulsent »,
          « parmi un amas de cellules partout sur le bureau, toutes les cellules doivent vivre »). */}
      {skin === 'jarvis' && false && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-0" style={{ bottom: BAR }}>
          {/* The living terrain everywhere, as the home page of 2026-10-22 (Shade.tsx, flat, no figure); the white mark
              on its grid at the centre. */}
          <Shade activity={liveBusy ? 1 : 0} busy={liveBusy} waiting={false} clearCentre={false} paused={covered} />
          <LogoCells busy={liveBusy} paused={covered} />
        </div>
      )}
      <input
        ref={wallInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) takeWallImage(f)
          e.target.value = ''
        }}
      />
      {/* The top strip (Theo, 2026-10-23: « un header pour que les fenêtres agrandies n'aillent pas au-delà, sous les
          trois boutons d'Apple »): the Mac's buttons on its left, nothing else — the logo lives in the bar's « Jarvis »
          button. It drags the app's window; windows stop under it. */}
      <header className="bureau-haut absolute inset-x-0 top-0 z-[950]" style={{ height: TOP, WebkitAppRegion: 'drag' } as React.CSSProperties} />

      {/* The desktop's own right click, on its background (behind the icons, the gadget and the windows). */}
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="absolute inset-x-0" style={{ top: TOP, bottom: BAR }} />
        </ContextMenuTrigger>
        <ContextMenuContent className="w-max min-w-[260px]">
          <ContextMenuLabel>{t('bureau.projects')}</ContextMenuLabel>
          {projects.map((p) => (
            <ContextMenuItem key={p.path} onSelect={() => startMission(p.path)}>
              <ProjectSquare project={p.path} name={p.name} size={16} />
              {t('bureau.newMissionIn', { name: p.name })}
            </ContextMenuItem>
          ))}
          <ContextMenuItem onSelect={() => openApp('setup')}>
            <Plus />
            {t('bureau.addProject')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuLabel>{t('bureau.tools')}</ContextMenuLabel>
          <ContextMenuItem onSelect={() => openPage('')}>
            <AppIcon app="browser" />
            {t('bureau.app.browser')}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => showDevice()}>
            <AppIcon app="device" />
            {t('bureau.app.device')}
          </ContextMenuItem>
          <ContextMenuItem onSelect={openTasks}>
            <AppIcon app="tasks" />
            {t('bureau.app.tasks')}
            <Shortcut keys="⌘⇧⎋" className="ml-auto pl-4" />
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuLabel>{t('bureau.windows')}</ContextMenuLabel>
          <ContextMenuItem onSelect={() => setOverview(true)}>
            <Grid />
            {t('bureau.overview')}
            <Shortcut keys="F3" className="ml-auto pl-4" />
          </ContextMenuItem>
          <ContextMenuItem onSelect={toggleDesktop}>
            <Screen />
            {t('bureau.showDesktop')}
            <Shortcut keys="⌘D" className="ml-auto pl-4" />
          </ContextMenuItem>
          <ContextMenuItem onSelect={cascade}>
            <Layers />
            {t('bureau.cascade')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => openApp('settings')}>
            <AppIcon app="settings" />
            {t('bureau.app.settings')}
          </ContextMenuItem>
          {skin === 'xp' && (
            <>
              <ContextMenuSeparator />
              <ContextMenuLabel>{t('bureau.wallpaper')}</ContextMenuLabel>
              {WALLS.map((x) => (
                <ContextMenuItem key={x} onSelect={() => chooseWall(x)}>
                  <span className="w-4 text-center">{wall === x ? '●' : ''}</span>
                  {t(`bureau.wall.${x}`)}
                </ContextMenuItem>
              ))}
              {/* An image of one's own (the real Bliss, a photo): it stays on this Mac, Jarvis never ships it. */}
              <ContextMenuItem onSelect={() => wallInput.current?.click()}>
                <span className="w-4 text-center">{wall === 'image' ? '●' : ''}</span>
                {t('bureau.wallImage')}
              </ContextMenuItem>
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>

      {/* The home as Discord's (Theo, 2026-10-27, HomeShell.tsx): the projects in a rail, the home's column, what waits on
          you, who works right now; the windows open over it. The other skins keep their desktop. */}
      {skin === 'jarvis' ? (
        <div className="absolute inset-x-0 z-[3]" style={{ top: TOP, bottom: BAR }}>
          <HomeShell
            projects={projects}
            home={home}
            trash={trash}
            onAdd={() => openApp('setup')}
            onSearch={onSearch}
            onSettings={() => openApp('settings')}
            onConsumption={() => openApp('consumption')}
            onTrash={() => openApp('trash')}
            renderTool={(tool, p, close) => renderApp(tool, p, close)}
          />
        </div>
      ) : (
        <>
      {/* The projects, a 48 px square each, in a column at the top left; what waits on you counts itself on the
          square's corner, once; the name under it in white. « Ajouter un projet » is a dashed square like the others. */}
      {/* The one widget (Theo, 2026-10-26): this week, every project at once, at the top right, under the windows. */}
      {false && (
        // The widgets (Theo, 2026-10-26: « pouvoir les placer comme on veut sur le bureau »): never moved, in a column
        // at the top right; once moved, each in the layer over the desktop at its place (widgetFrame.tsx).
        <div ref={setWidgetLayer} className="pointer-events-none absolute inset-x-0 z-[3]" style={{ top: TOP, bottom: BAR }}>
          <WidgetLayer.Provider value={widgetLayer}>
            <div className="absolute top-8 right-4 flex flex-col gap-3">
              <NowWidget home={home} onOpen={openMission} />
              <WeekWidget home={home} onProject={openProject} />
              <TokensWidget home={home} onDetail={() => openApp('consumption')} />
            </div>
          </WidgetLayer.Provider>
        </div>
      )}
      <nav className="absolute top-12 left-4 grid gap-2" aria-label={t('bureau.projects')}>
        {projects.map((p) => (
          <button
            key={p.path}
            type="button"
            className={DESKTOP_ICON}
            data-selected={selected === p.path ? '' : undefined}
            onClick={() => setSelected(p.path)}
            onDoubleClick={() => open(p.path)}
            onKeyDown={(e) => e.key === 'Enter' && open(p.path)}
          >
            <ProjectSquare project={p.path} name={p.name} count={waitingIn(p.path)} />
            <span className={cn(DESKTOP_LABEL, 'text-[var(--bureau-ink-strong)]')}>{p.name}</span>
          </button>
        ))}
        <button type="button" className={cn(DESKTOP_ICON, 'text-[var(--bureau-ink-muted)]')} onDoubleClick={() => openApp('setup')} onKeyDown={(e) => e.key === 'Enter' && openApp('setup')}>
          <span className="grid size-12 place-items-center rounded-[var(--bureau-r-icone)] border border-dashed border-[var(--bureau-filet-fort)]">
            <Plus className="size-4" />
          </span>
          <span className={cn(DESKTOP_LABEL, 'whitespace-normal')}>{t('bureau.addProject')}</span>
        </button>
      </nav>

      {/* The trash, bottom right as people put it: the folders of finished work that can go. */}
      <button
        type="button"
        className={cn(DESKTOP_ICON, 'absolute right-4 z-[4]')}
        style={{ bottom: BAR + 8 }}
        data-selected={selected === 'trash' ? '' : undefined}
        onClick={() => setSelected('trash')}
        onDoubleClick={() => openApp('trash')}
        onKeyDown={(e) => e.key === 'Enter' && openApp('trash')}
        title={trash > 0 ? t('bureau.trashFull', { count: trash }) : t('bureau.trashEmpty')}
      >
        <TrashIcon full={trash > 0} />
        <span className={cn(DESKTOP_LABEL, 'text-[var(--bureau-ink-strong)]')}>{t('trash.name')}</span>
      </button>

        </>
      )}

      {/* The work area: the open windows live here, between the top strip and the bar, bounded to it. */}
      <div ref={work} className="pointer-events-none absolute inset-x-0" style={{ top: TOP, bottom: BAR }}>
        {/* Where the dragged window will snap (windows.ts, rule 3): a 1 px rule in the active hue on a faint fond,
            in 120 ms, moving with the zone the pointer is in — under the windows, as the ground it will take. */}
        {preview && area.w > 0 && (
          <div
            className="bureau-aimant"
            style={(() => {
              const f = frameOf({ mode: preview.snap, place: { x: 0, y: 0, w: 0, h: 0 } }, area)
              // The dragged window's own z: drawn before it, the preview sits just under it, over the others.
              return { left: f.x, top: f.y, width: f.w, height: f.h, zIndex: wins.find((w) => w.id === preview.id)?.z ?? 1 }
            })()}
          />
        )}
        {area.w > 0 &&
          wins.map((w) => {
            const c = contentOf(w.id)
            const p = c ? projects.find((x) => x.path === c.project) : undefined
            // An app window may belong to no project (the settings, the design system).
            if (!c || w.minimised || (!p && !((c.kind === 'app' || c.kind === 'page') && !c.project))) return null
            if (!p && c.kind !== 'app' && c.kind !== 'page') return null
            const name = p?.name ?? ''
            const title =
              c.kind === 'ticket'
                ? `${pages[w.id]?.title || t('bureau.ticket')} - ${name}`
                : c.kind === 'page'
                ? `${pageTitle(w.id)}${name ? ` - ${name}` : ''}`
                : c.kind === 'app'
                ? name
                  ? `${t(`bureau.app.${c.app}`)} - ${name}`
                  : t(`bureau.app.${c.app}`)
                : c.kind === 'project'
                  ? name
                  : c.kind === 'mission'
                    ? `${missionOf(c.session)?.title || t('bureau.discussion')} - ${name}`
                    : t('bureau.newMission', { name })
            return (
              <DesktopWindow
                key={w.id}
                title={title}
                frame={frameOf(w, area)}
                mode={w.mode}
                z={w.z}
                active={active === w.id}
                flash={flash?.id === w.id ? flash.n : 0}
                onRaise={() => active !== w.id && raise(w.id)}
                onGrab={(px, py) => {
                  // A snapped window lets go (rule 2): back to its own size, its title bar under the pointer.
                  if (w.mode !== 'normal') patch(w.id, { mode: 'normal', place: releasedPlace(w.place, { x: px, y: py }, area) })
                }}
                onDrag={(px, py) => {
                  const snap = snapFor({ x: px, y: py }, area)
                  setPreview(snap ? { id: w.id, snap } : null)
                }}
                onDragStop={(x, y, px, py) => {
                  setPreview(null)
                  const m = snapFor({ x: px, y: py }, area)
                  patch(w.id, m ? { mode: m } : { mode: 'normal', place: clampPlace({ ...w.place, x, y }, area) })
                }}
                // Resized, a snapped window lets go too (rule 2): the size it was given is its own now.
                onResizeStop={(place) => patch(w.id, { mode: 'normal', place: clampPlace(place, area) })}
                onMinimise={() => patch(w.id, { minimised: true })}
                onToggleMax={() => patch(w.id, { mode: w.mode === 'normal' ? 'max' : 'normal' })}
                onClose={() => closeWindow(w, c)}
                menu={
                  <>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: w.mode === 'normal' ? 'max' : 'normal' })}>
                      <Maximize2 />
                      {w.mode === 'normal' ? t('bureau.maximise') : t('bureau.restore')}
                      <Shortcut keys="⌘↑" className="ml-auto pl-4" />
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: 'left' })}>
                      <ArrowLeft />
                      {t('bureau.snapLeft')}
                      <Shortcut keys="⌘←" className="ml-auto pl-4" />
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: 'right' })}>
                      <ArrowRight />
                      {t('bureau.snapRight')}
                      <Shortcut keys="⌘→" className="ml-auto pl-4" />
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { minimised: true })}>
                      <Minus />
                      {t('bureau.minimise')}
                      <Shortcut keys="⌘M" className="ml-auto pl-4" />
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    {Array.from({ length: Math.min(MAX_DESKS, desks + 1) }, (_, i) => i + 1)
                      .filter((n) => n !== desk)
                      .map((n) => (
                        <ContextMenuItem
                          key={n}
                          onSelect={() => {
                            if (n > desks) addDesk()
                            moveTo(w.id, n)
                          }}
                        >
                          <Screen />
                          {n > desks ? t('bureau.sendToNew') : t('bureau.sendTo', { n })}
                        </ContextMenuItem>
                      ))}
                    <ContextMenuSeparator />
                    <ContextMenuItem onSelect={() => closeWindow(w, c)}>
                      <X />
                      {t('bureau.close')}
                      <Shortcut keys="⌘W" className="ml-auto pl-4" />
                    </ContextMenuItem>
                  </>
                }
              >
                {c.kind === 'ticket' && p ? (
                  <TicketWindow project={p} session={c.session} ticket={c.ticket} />
                ) : c.kind === 'app' && c.app === 'trash' ? (
                  <Trash />
                ) : c.kind === 'app' && c.app === 'consumption' ? (
                  // The detailed page is to come (Theo, 2026-10-26: « ne dev pas cette page tout de suite »): it says so.
                  <EmptyState icon={ChartBar}>{t('bureau.tokens.soon')}</EmptyState>
                ) : c.kind === 'app' && c.app === 'tasks' ? (
                  <TaskManager onOpen={openMission} />
                ) : c.kind === 'page' || (c.kind === 'app' && c.app === 'device') ? (
                  c.kind === 'app' && !pages[w.id]?.url ? (
                    <div className="flex min-h-0 flex-1">
                      <DeviceStart onStarted={(u) => setPage(w.id, { url: u })} />
                    </div>
                  ) : (
                    <Browser
                      url={pages[w.id]?.url ?? ''}
                      ticket={`discussion:${c.project}`.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)}
                      onNavigate={(u) => setPage(w.id, { url: u })}
                      onTitle={c.kind === 'page' ? (title) => setPage(w.id, { title }) : undefined}
                    />
                  )
                ) : c.kind === 'app' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{renderApp(c.app, p, () => close(w.id))}</div>
                ) : !p || c.kind === 'ticket' ? null : c.kind === 'project' ? (
                  <ProjectWindow
                    project={p}
                    link={links.get(p.slug)}
                    entry={entries[w.id] ?? 'overview'}
                    onEntry={(e) => setEntry(p.path, e)}
                    onOpen={(session) => openMission(p.path, session)}
                    onStart={() => startMission(p.path)}
                    renderTool={(tool) => renderApp(tool, p, () => close(w.id))}
                    onRemove={() => {
                      close(w.id)
                      removeProject(p)
                    }}
                  />
                ) : (
                  <Chat
                    projects={projects}
                    target={c.kind === 'mission' ? { project: p.path, session: c.session, fresh: false, n: 0 } : { project: p.path, session: null, fresh: c.n === fresh, n: c.n }}
                    // A new mission's window becomes its mission's once the session exists.
                    onSession={(session) => {
                      if (c.kind === 'new' && session) rename(w.id, missionWindow(p.path, session))
                    }}
                  />
                )}
              </DesktopWindow>
            )
          })}
      </div>

      {/* The overview (F3): every desktop's windows as cards, a click brings one up — on its desktop. */}
      {overview && (
        <div className="absolute inset-0 z-[960] overflow-y-auto bg-[var(--bureau-voile-fort)] px-10 pt-16 pb-14 backdrop-blur-[3px]" onClick={() => setOverview(false)}>
          <div className="mx-auto flex max-w-[1100px] flex-col gap-8" onClick={(e) => e.stopPropagation()}>
            {Array.from({ length: desks }, (_, i) => i + 1).map((n) => {
              const here = all.filter((w) => w.desk === n)
              return (
                <section key={n} className="flex flex-col gap-3">
                  <h2 className="flex items-center gap-2.5 text-heading font-semibold text-[var(--bureau-sur-fond)] [text-shadow:var(--bureau-ombre-texte-fond)]">
                    {t('bureau.deskName', { n })}
                    {n === desk && <span className="font-mono text-small font-normal opacity-80">{t('bureau.deskCurrent')}</span>}
                  </h2>
                  {here.length === 0 ? (
                    <p className="text-small text-[var(--bureau-sur-fond)]/75">{t('bureau.deskEmpty')}</p>
                  ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
                      {here.map((w) =>
                        cardOf(
                          w,
                          () => {
                            raise(w.id)
                            setOverview(false)
                          },
                          false,
                          true,
                        ),
                      )}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}

      {/* The ⌃Tab switcher: a centred panel as a menu (8 px of air, the window's surface, the menu's shadow), the
          desktop's windows as cards of 224 px, the picked one on the lifted surface with its ring. */}
      {switching !== null && (
        <div className="pointer-events-none absolute inset-0 z-[970] grid place-items-center">
          <div className="flex max-w-[90%] gap-2 rounded-[var(--bureau-r-menu)] border border-[var(--bureau-bord)] bg-[var(--bureau-fenetre)] p-2 shadow-[var(--bureau-ombre-menu)]">
            {[...wins]
              .sort((a, b) => b.z - a.z)
              .map((w, k) => (
                <div key={w.id} className="w-56">
                  {cardOf(w, () => undefined, k === switching)}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* The bar: 44 px, the window's surface, a rule on top. Left, « Jarvis » and its menu; middle, a tab per open
          window; right, the desks as key caps, the player, the bell, the week's quota, the clock. 10 px between. */}
      <footer className="bureau-taches absolute inset-x-0 bottom-0 z-[900] flex items-center gap-2.5 px-2.5" style={{ height: BAR }}>
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <button type="button" className="bureau-demarrer flex h-[34px] items-center gap-2.5 px-2.5 text-body font-medium text-[var(--bureau-ink-strong)]">
              <TitleMark size={18} />
              Jarvis
            </button>
          </DropdownMenuTrigger>
          {/* The menu (langage.md « Le bureau »; menu.tsx): its head, then the projects with their square, their « + »
              under the pointer and what waits in them; the missions under way; the tools; the windows; the system. A
              Carbon icon on every line, the shortcut on a key cap at the right; it widens to its longest line. */}
          <DropdownMenuContent side="top" align="start" sideOffset={6} className="bureau-demarrer-menu w-max min-w-[320px] max-w-[360px]">
            <MenuHead version={version} />
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('bureau.projects')}</DropdownMenuLabel>
            {projects.map((p) => (
              <DropdownMenuItem key={p.path} onSelect={() => open(p.path)} className="group/projet pr-1.5">
                <ProjectSquare project={p.path} name={p.name} size={20} />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {waitingIn(p.path) > 0 && (
                  <span className="shrink-0 font-mono text-small font-normal text-[var(--bureau-attention-texte)]">{t('bureau.waitingCount', { count: waitingIn(p.path) })}</span>
                )}
                <button
                  type="button"
                  title={t('bureau.newMissionIn', { name: p.name })}
                  aria-label={t('bureau.newMissionIn', { name: p.name })}
                  className="grid size-6 shrink-0 place-items-center rounded-[var(--bureau-r-controle)] text-[var(--bureau-ink-muted)] opacity-0 transition-[opacity,background-color] duration-120 group-focus/projet:opacity-100 group-hover/projet:opacity-100 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)] focus-visible:opacity-100"
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                    startMission(p.path)
                  }}
                >
                  <Plus className="size-4" />
                </button>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={() => openApp('setup')}>
              <Plus />
              {t('bureau.addProject')}
            </DropdownMenuItem>
            {live.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{t('bureau.gadget')}</DropdownMenuLabel>
                {live.slice(0, 5).map(({ m, waiting }) => (
                  <DropdownMenuItem key={m.id} onSelect={() => openMission(m.project, m.session)}>
                    <Dot state={waiting ? 'attention' : runs(m) ? 'active' : 'neutral'} className="mx-[5px]" />
                    <span className="min-w-0 flex-1 truncate">{m.title || t('bureau.discussion')}</span>
                    <span className={cn('shrink-0 pl-4 font-mono text-small font-normal', waiting ? 'text-[var(--bureau-attention-texte)]' : 'text-[var(--bureau-ink-faint)]')}>{waiting ? t('bureau.waits') : m.projectName}</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('bureau.tools')}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onSearch}>
              <Search />
              {t('bureau.search')}
              <Shortcut keys="⌘K" className="ml-auto pl-4" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openPage('')}>
              <AppIcon app="browser" />
              {t('bureau.app.browser')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => showDevice()}>
              <AppIcon app="device" />
              {t('bureau.app.device')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={openTasks}>
              <AppIcon app="tasks" />
              {t('bureau.app.tasks')}
              <Shortcut keys="⌘⇧⎋" className="ml-auto pl-4" />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('bureau.windows')}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setOverview(true)}>
              <Grid />
              {t('bureau.overview')}
              <Shortcut keys="F3" className="ml-auto pl-4" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={toggleDesktop}>
              <Screen />
              {t('bureau.showDesktop')}
              <Shortcut keys="⌘D" className="ml-auto pl-4" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={cascade}>
              <Layers />
              {t('bureau.cascade')}
            </DropdownMenuItem>
            {/* The shortcuts to learn (langage.md, « Raccourcis »): a line each, the keys on their caps at the end. */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Keyboard />
                {t('bureau.shortcuts')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent sideOffset={8} className="w-max min-w-[300px]">
                <DropdownMenuLabel>{t('bureau.shortcuts')}</DropdownMenuLabel>
                {(
                  [
                    [t('bureau.search'), '⌘K'],
                    [t('bureau.maximiseOrRestore'), '⌘↑'],
                    [`${t('bureau.snapLeft')} · ${t('bureau.snapRight')}`, '⌘← ⌘→'],
                    [t('bureau.minimise'), '⌘M ⌘↓'],
                    [t('bureau.close'), '⌘W'],
                    [t('bureau.nextWindow'), '⌘`'],
                    [t('bureau.previousWindow'), '⇧⌘`'],
                    [t('bureau.switcher'), '⌃Tab'],
                    [t('bureau.changeDesk'), '⌃1…4 ⌃← ⌃→'],
                    [t('bureau.overview'), 'F3'],
                    [t('bureau.showDesktop'), '⌘D'],
                    [t('bureau.app.tasks'), '⌘⇧⎋'],
                  ] as const
                ).map(([label, keys]) => (
                  <div key={keys} className="flex h-8 items-center gap-4 px-2.5 text-body whitespace-nowrap text-[var(--bureau-ink)]">
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <Shortcut keys={keys} />
                  </div>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('bureau.systemGroup')}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => openApp('settings')}>
              <AppIcon app="settings" />
              {t('bureau.app.settings')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openApp('system')}>
              <AppIcon app="system" />
              {t('bureau.app.system')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openApp('trash')}>
              <AppIcon app="trash" />
              {t('bureau.app.trash')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="bureau-onglets flex min-w-0 flex-1 gap-0.5 overflow-hidden">
          {wins.map((w) => (
            <ContextMenu key={w.id}>
              {/* Its preview over it: the window in a card, a click brings it up. */}
              <HoverCard openDelay={450} closeDelay={80}>
                <ContextMenuTrigger asChild>
                  <HoverCardTrigger asChild>
                    <span className="bureau-onglet flex min-w-0">
                      <TaskButton w={w} on={active === w.id && !w.minimised} />
                    </span>
                  </HoverCardTrigger>
                </ContextMenuTrigger>
                <HoverCardContent side="top" sideOffset={10} className="w-64 bg-[var(--bureau-apercu)] p-2">
                  {cardOf(w, () => raise(w.id))}
                </HoverCardContent>
              </HoverCard>
              <ContextMenuContent className="w-max min-w-[240px]">{jumpList(w)}</ContextMenuContent>
            </ContextMenu>
          ))}
        </div>
        {/* The desks, as a pager of key caps: each one's number in mono, a dot under one that holds windows; ⌃1 to ⌃4. */}
        <div className="flex h-full items-center gap-1" role="tablist" aria-label={t('bureau.desks')}>
          {Array.from({ length: desks }, (_, i) => i + 1).map((n) => {
            const count = all.filter((w) => w.desk === n).length
            return (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={n === desk}
                title={t('bureau.deskTitle', { n, count })}
                onClick={() => goTo(n)}
                className="bureau-touche relative h-[22px] min-w-[22px] transition-colors duration-120 hover:text-[var(--bureau-ink)]"
                data-on={n === desk ? '' : undefined}
              >
                {n}
                {count > 0 && <span className="absolute right-[3px] bottom-[3px] size-[3px] rounded-full bg-current opacity-70" />}
              </button>
            )
          })}
          {desks < MAX_DESKS && (
            <button type="button" title={t('bureau.addDesk')} aria-label={t('bureau.addDesk')} onClick={addDesk} className="grid size-[22px] place-items-center rounded-[var(--bureau-r-controle)] text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-ink)]">
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
        {/* What plays, left of the clock. */}
        <TaskbarPlayer />
        <div className="bureau-zone flex h-full items-center gap-1 pl-2.5 text-small text-[var(--bureau-ink-muted)]">
          <SoundToggle />
          <AiGauge />
          <Clock />
        </div>
        {/* « Afficher le bureau »: the thin strip at the very end of the bar; ⌘D. */}
        <button type="button" title={`${t('bureau.showDesktop')} (⌘D)`} aria-label={t('bureau.showDesktop')} onClick={toggleDesktop} className="h-7 w-1.5 border-l border-[var(--bureau-taches-bord)] bg-[image:var(--bureau-afficher-bureau)] hover:bg-[var(--bureau-survol)]" />
      </footer>
    </div>
  )
}

/** The bar's bell: the one chime for what starts waiting on you, on or off, remembered; turned on, it rings to say so. */
function SoundToggle(): React.JSX.Element {
  const [muted, setMutedState] = useState(isMuted)
  return (
    <button
      type="button"
      className="grid size-7 place-items-center rounded-[var(--bureau-r-controle)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--bureau-ink)]"
      title={muted ? t('bureau.soundOff') : t('bureau.soundOn')}
      aria-label={muted ? t('bureau.soundOff') : t('bureau.soundOn')}
      aria-pressed={!muted}
      onClick={() => {
        setMuted(!muted)
        setMutedState(!muted)
        if (muted) play('message')
      }}
    >
      {muted ? <NotificationOff className="size-4" /> : <Notification className="size-4" />}
    </button>
  )
}

/** The bar's clock, in mono. */
function Clock(): React.JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000)
    return () => clearInterval(timer)
  }, [])
  return <time className="flex h-7 items-center px-1.5 font-mono text-body tabular-nums text-[var(--bureau-ink)]">{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
}
