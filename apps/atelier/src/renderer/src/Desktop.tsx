import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { toast } from 'sonner'
import type { HomeData, HomeMission } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { DesktopWindow, TitleMark } from '@/components/bureau/window'
import { BAR, MAX_DESKS, TOP, appWindow, clamp, contentOf, desktopSurface, frameOf, missionWindow, newWindow, pageWindow, projectWindow, ticketWindow, snapAt, useWindows, type AppId, type Area, type Mode, type Win } from '@/components/bureau/windows'
import { MissionPicture, type Statut } from '@/components/bureau/missionPicture'
import { MissionIcon } from '@/components/bureau/missionIcon'
import { Og, type OgName } from '@/components/bureau/og'
import { isMuted, play, setMuted } from '@/components/bureau/sounds'
import { StickyNote, useStickies } from '@/components/bureau/stickies'
import { WallCells } from '@/components/bureau/wallCells'
import { useSkin, type Skin } from '@/components/theme'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import ProjectMessenger from './ProjectMessenger'
import Chat from './Chat'
import TaskManager from './TaskManager'
import Trash, { TrashIcon } from './Trash'
import TicketWindow from './TicketWindow'
import Browser from './Browser'
import { DeviceStart } from './DeviceStart'
import { nameOf, resetIn } from './lib/plan'
import { useProjectIcon } from '@/components/design/projectIcon'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'


/** A mission's status on the desktop, from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function statutOf(m: HomeMission, waiting: boolean): Statut {
  if (waiting || m.state === 'asks') return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.state === 'working' || m.status === 'running') return 'actif'
  return 'disponible'
}

/** Each application's icon, in its title bar, its taskbar button, its menu line (Fugue, components/bureau/og.tsx). */
const APP_ICON: Record<AppId, OgName> = {
  settings: 'gear',
  system: 'palette',
  tasks: 'system-monitor',
  foundation: 'building',
  memory: 'brain',
  figma: 'layers',
  secrets: 'key',
  mcp: 'plug',
  device: 'mobile-phone',
  setup: 'wand-magic',
  revise: 'wand-magic',
  trash: 'bin',
}

/**
 * Jarvis's desktop (Theo, 2026-10-23: « un vieux bureau de travail, un projet = une icône sur le bureau », « un widget
 * à l'ancienne avec les missions en cours »): every project an icon, double-clicked into its messenger window — its
 * missions as contacts —; the gadget with every mission under way, what waits on you first; a taskbar with the
 * « jarvis » menu, the open windows, the tray and its clock. What waits on you shows wherever you are (rule 2): the
 * icon's badge, the gadget, the window's button blinking.
 */
export default function Desktop({
  projects,
  onSearch,
  renderApp,
}: {
  projects: Project[]
  onSearch: () => void
  /** one of Jarvis's screens, drawn in an application window: settings, design system, a project's page */
  renderApp: (app: AppId, project: Project | undefined, close: () => void) => React.ReactNode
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
  const { all, wins, active, open: openWindow, patch, raise, close, rename, desk, desks, goTo, addDesk, moveTo, toggleDesktop } = useWindows()
  const [selected, setSelected] = useState<string | null>(null)
  // The notification centre (Windows 10's action centre): what waits on you, open from the taskbar's button.
  const [center, setCenter] = useState(false)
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
  const stickies = useStickies()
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
  // Where a dragged window would snap, drawn before it is dropped.
  const [preview, setPreview] = useState<Mode | null>(null)
  // The keyboard (rule 3): ⌘↑ maximise or restore, ⌘← ⌘→ a half, ⌘↓ reduce, Ctrl+Tab the next window.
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
      if (e.key === 'Escape' && center) {
        setCenter(false)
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
      if (!e.metaKey || !active) return
      const w = wins.find((x) => x.id === active)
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
          if (w) raise(w.id)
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

  // What starts waiting on you, told as Messenger did (rule 2): a notification rises over the clock, a click opens the
  // mission; a yes for production — work held up — is a wizz too: its window shakes, if open. Not for what already
  // waited when Jarvis opened: only what changes.
  const told = useRef<Set<string> | null>(null)
  const [shaking, setShaking] = useState<string | null>(null)
  useEffect(() => {
    if (!home) return
    const key = (w: HomeData['waiting'][number]): string => `${w.mission}:${w.kind}:${w.detail}`
    const now = new Set(home.waiting.map(key))
    if (told.current === null) {
      told.current = now
      return
    }
    const fresh = home.waiting.filter((w) => !told.current?.has(key(w)))
    // One sound for what arrived together: the wizz when work is held up, else the chime.
    if (fresh.length) play(fresh.some((w) => w.kind === 'release') ? 'wizz' : 'message')
    for (const w of fresh) {
      const m = home.missions.find((x) => x.id === w.mission)
      toast.custom(
        (id) => (
          <MsnToast
            title={w.label}
            line={w.kind === 'release' ? t('bureau.toastRelease', { detail: w.detail }) : w.kind === 'demo' ? t('bureau.toastTest') : w.detail || t('bureau.toastQuestion')}
            m={m}
            onOpen={() => {
              toast.dismiss(id)
              openMission(w.project, w.session)
            }}
            onClose={() => toast.dismiss(id)}
          />
        ),
        { duration: 10_000 },
      )
      if (w.kind === 'release') {
        const win = missionWindow(w.project, w.session)
        if (all.some((x) => x.id === win)) {
          setShaking(win)
          setTimeout(() => setShaking((s) => (s === win ? null : s)), 800)
        }
      }
    }
    told.current = now
  }, [home])

  const waitingIn = (project: string): number => (home?.waiting ?? []).filter((w) => w.project === project).length
  const isWaiting = (m: HomeMission): boolean => (home?.waiting ?? []).some((w) => w.mission === m.id)

  // A project's messenger: one window per project, cascaded from the icons.
  const openMessenger = (project: string): void => openWindow(projectWindow(project), { x: 120 + wins.length * 32, y: 12 + wins.length * 28, w: 320, h: 540 })
  // A project whose setup isn't over has no missions yet: it opens on its setup assistant, where it was left.
  const open = (project: string): void =>
    void window.atelier
      .foundation(project)
      .then((r) => (r.source === 'repo' && r.foundation ? openMessenger(project) : openApp('setup', project)))
      .catch(() => openMessenger(project))
  // A mission's conversation, beside its project's messenger (rule 3: Jarvis places it, the rest of the work area).
  const besideMessenger = (project: string): { x: number; y: number; w: number; h: number } => {
    const m = wins.find((w) => w.id === projectWindow(project) && !w.minimised)
    const x = m ? Math.min(m.place.x + m.place.w + 12, area.w - 520) : 120
    return { x, y: 0, w: Math.max(520, area.w - x - 290), h: area.h }
  }
  const openMission = (project: string, session: string): void => openWindow(missionWindow(project, session), besideMessenger(project))
  const [fresh, setFresh] = useState(0)
  const startMission = (project: string): void => {
    const n = Date.now()
    setFresh(n)
    openWindow(newWindow(project, n), besideMessenger(project))
  }
  // One of Jarvis's screens as an application window, centred in the work area.
  const openApp = (app: AppId, project = ''): void =>
    openWindow(
      appWindow(app, project),
      // The setup assistant at a setup's size: one page at a time needs no more.
      app === 'trash'
        ? { x: Math.max(0, area.w - 760), y: Math.max(0, area.h - 480), w: 700, h: 420 }
        : app === 'setup' || app === 'revise'
        ? { x: Math.max(0, area.w / 2 - 460), y: Math.max(0, area.h / 2 - 320), w: 920, h: Math.min(640, area.h) }
        : { x: Math.max(0, area.w / 2 - 420), y: 24, w: 840, h: Math.max(420, area.h - 80) },
    )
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
      .forEach((w, i) => patch(w.id, { mode: 'normal', place: clamp({ ...w.place, x: 110 + i * 34, y: 8 + i * 30 }, area) }))
  // The overview (F3): every window of every desktop at a glance.
  const [overview, setOverview] = useState(false)
  // The ⌃Tab switcher: which window of the desktop is picked while ⌃ is held, null when closed.
  const [switching, setSwitching] = useState<number | null>(null)
  // A mission's title for its window and its taskbar button: as Jarvis lists it.
  const missionOf = (session: string): HomeMission | undefined => (home?.missions ?? []).find((m) => m.session === session)

  /** What a window is, in a few words, for the overview and the ⌃Tab switcher: its name, a line, its mission's picture. */
  const describe = (w: Win): { title: string; sub: string; m?: HomeMission } => {
    const c = contentOf(w.id)
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    if (!c) return { title: w.id, sub: '' }
    if (c.kind === 'app') return { title: t(`bureau.app.${c.app}`), sub: p?.name ?? 'Jarvis' }
    if (c.kind === 'page') return { title: pageTitle(w.id), sub: pages[w.id]?.url || p?.name || '' }
    if (c.kind === 'ticket') return { title: pages[w.id]?.title || t('bureau.ticket'), sub: p?.name ?? '' }
    if (c.kind === 'project') return { title: t('bureau.missionsOf', { name: p?.name ?? '' }), sub: t('bureau.waitingCount', { count: waitingIn(c.project) }) }
    if (c.kind === 'new') return { title: t('bureau.newMissionShort'), sub: p?.name ?? '' }
    const m = missionOf(c.session)
    return { title: m?.title || t('bureau.discussion'), sub: `${p?.name ?? ''} · ${m ? t(`messenger.statut.${statutOf(m, isWaiting(m))}`) : ''}`, m }
  }
  /**
   * A window's icon: a mission's picture, else its application's; whatever belongs to a project wears the project's
   * logo in its corner, the landmark among many windows (Theo, 2026-10-23: « par-dessus une icône de mission le logo du
   * projet, pour qu'on ait un bon repère visuel »).
   */
  const iconOf = (w: Win, size = 16): React.ReactNode => {
    const c = contentOf(w.id)
    const m = c?.kind === 'mission' ? missionOf(c.session) : undefined
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    const statut = m ? statutOf(m, isWaiting(m)) : undefined
    // A mission is its project's logo with its state in the corner (Theo, 2026-10-24: « le carré, c'est assez abstrait »).
    if (m && statut && p) return <MissionIcon project={p.path} name={p.name} statut={statut} size={size} />
    const base = <Og name={c?.kind === 'app' ? APP_ICON[c.app] : c?.kind === 'page' ? 'globe' : c?.kind === 'ticket' ? 'ticket' : c?.kind === 'new' ? 'balloon--plus' : 'balloons'} size={size} />
    if (!p || c?.kind === 'project') return base
    return (
      <span className="relative inline-flex shrink-0 pr-1 pb-1">
        {base}
        <ProjectBadge project={p.path} name={p.name} size={Math.round(size * 0.62)} />
      </span>
    )
  }
  const cardOf = (w: Win, onPick: () => void, picked = false): React.JSX.Element => {
    const { title, sub, m } = describe(w)
    const statut = m ? statutOf(m, isWaiting(m)) : undefined
    return (
      <button
        key={w.id}
        type="button"
        onClick={onPick}
        className={cn(
          'bureau-fenetre flex w-full min-w-0 flex-col overflow-hidden text-left transition-transform hover:-translate-y-0.5 hover:shadow-[var(--bureau-ombre-fenetre-levee)]',
          picked && 'outline outline-3 outline-offset-2 outline-[var(--bureau-sur-fond)]',
        )}
      >
        <span className="bureau-titre flex h-6 items-center gap-1.5 px-2 text-[11px] font-semibold">
          {iconOf(w, 14)}
          <span className="truncate">{title}</span>
        </span>
        <span className="flex items-center gap-2.5 px-3 py-3">
          {m && statut ? <MissionIcon project={m.project} name={m.projectName} statut={statut} size={40} /> : <MissionPicture logo size={40} statut="termine" />}
          <span className="min-w-0 truncate text-[12px] text-[var(--bureau-encre-douce)]">{sub}</span>
        </span>
      </button>
    )
  }

  /** A window's button in the taskbar: its picture and name; it blinks while what it holds waits on you. */
  const TaskButton = ({ w, on }: { w: Win; on: boolean }): React.JSX.Element | null => {
    const c = contentOf(w.id)
    const p = c ? projects.find((x) => x.path === c.project) : undefined
    if (c?.kind === 'app' || c?.kind === 'page' || c?.kind === 'ticket')
      return (
        <button
          type="button"
          className="bureau-tache flex h-full max-w-48 min-w-0 items-center gap-1.5 px-2.5 text-[12px]"
          data-on={on ? '' : undefined}
          onClick={() => (on ? patch(w.id, { minimised: true }) : raise(w.id))}
        >
          {iconOf(w)}
          <span className="truncate">{c.kind === 'page' ? pageTitle(w.id) : c.kind === 'ticket' ? pages[w.id]?.title || t('bureau.ticket') : `${t(`bureau.app.${c.app}`)}${p ? ` - ${p.name}` : ''}`}</span>
        </button>
      )
    if (!c || !p) return null
    const m = c.kind === 'mission' ? missionOf(c.session) : undefined
    const waiting = c.kind === 'project' ? waitingIn(p.path) > 0 : m ? isWaiting(m) || m.state === 'asks' : false
    return (
      <button
        type="button"
        className="bureau-tache flex h-full max-w-48 min-w-0 items-center gap-1.5 px-2.5 text-[12px]"
        data-on={on ? '' : undefined}
        data-flash={waiting && !on ? '' : undefined}
        onClick={() => (on ? patch(w.id, { minimised: true }) : raise(w.id))}
      >
        {c.kind === 'project' ? <ProjectBadge project={p.path} name={p.name} size={16} inline /> : iconOf(w)}
        <span className="truncate">{c.kind === 'project' ? p.name : c.kind === 'mission' ? m?.title || t('bureau.discussion') : t('bureau.newMissionShort')}</span>
      </button>
    )
  }

  // The wallpaper, the desktop's right click; remembered for each skin, each with its own by default: the hill for
  // XP, the living cells for Jarvis.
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
  const wall = walls[skin]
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
            {missions.map((m) => (
              <ContextMenuItem key={m.id} onSelect={() => openMission(p.path, m.session)}>
                <MissionIcon project={m.project} name={m.projectName} statut={statutOf(m, isWaiting(m))} size={16} />
                <span className="truncate">{m.title || t('bureau.discussion')}</span>
              </ContextMenuItem>
            ))}
            {missions.length > 0 && <ContextMenuSeparator />}
            <ContextMenuItem onSelect={() => startMission(p.path)}><Og name="balloon--plus" /> {t('bureau.jump.newMission')}</ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        {(c?.kind === 'mission' || c?.kind === 'new') && p && (
          <>
            <ContextMenuItem onSelect={() => open(p.path)}><Og name="balloons" /> {t('bureau.jump.missionsOf', { name: p.name })}</ContextMenuItem>
            <ContextMenuSeparator />
          </>
        )}
        <ContextMenuItem onSelect={() => (w.minimised ? raise(w.id) : patch(w.id, { minimised: true }))}>{w.minimised ? t('bureau.jump.restore') : t('bureau.minimise')}</ContextMenuItem>
        <ContextMenuItem onSelect={() => close(w.id)}>{t('bureau.jump.closeWindow')}</ContextMenuItem>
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
      data-wall={wall === 'image' && !wallImage ? undefined : wall}
      style={wall === 'image' && wallImage ? { background: `var(--bureau-fond-uni) url(${wallImage}) center / cover no-repeat` } : undefined}
    >
      {/* Under everything: the living cells, brightening now and then while an agent works. */}
      {wall === 'cases' && <WallCells working={live.some(({ m, waiting }) => statutOf(m, waiting) === 'actif')} />}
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
      {/* The top bar (Theo, 2026-10-23: « un header pour que les fenêtres agrandies n'aillent pas au-delà, sous les
          trois boutons d'Apple »): the Mac's buttons on its left, Jarvis in the middle, nothing else (the search lives in the
          « jarvis » menu, as Vista's lived in its Start menu: Theo, 2026-10-24). It
          drags the app's window; windows stop under it. */}
      <header
        className="bureau-haut absolute inset-x-0 top-0 z-[950] flex items-center justify-center"
        style={{ height: TOP, WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--bureau-encre-haut)]">
          <TitleMark />
          Jarvis
        </span>
      </header>

      {/* The desktop's own right click, on its background (behind the icons, the gadget and the windows). */}
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="absolute inset-x-0" style={{ top: TOP, bottom: BAR }} />
        </ContextMenuTrigger>
        <ContextMenuContent className="w-60 text-[12px]">
          {projects.map((p) => (
            <ContextMenuItem key={p.path} onSelect={() => startMission(p.path)}>
              <Og name="balloon--plus" /> {t('bureau.newMissionIn', { name: p.name })}
            </ContextMenuItem>
          ))}
          <ContextMenuItem onSelect={() => openApp('setup')}><Og name="folder--plus" /> {t('bureau.addProject')}</ContextMenuItem>
          <ContextMenuItem onSelect={() => stickies.add(desk, Math.max(0, area.w / 2 - 105 + stickies.list.length * 18), 40 + stickies.list.length * 18)}>
            <Og name="sticky-note--plus" /> {t('bureau.stickyNew')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => openPage('')}><Og name="globe" /> {t('bureau.app.browser')}</ContextMenuItem>
          <ContextMenuItem onSelect={() => showDevice()}><Og name="mobile-phone" /> {t('bureau.app.device')}</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => setOverview(true)}>
            <Og name="applications-stack" /> {t('bureau.overview')} <span className="ml-auto opacity-60">F3</span>
          </ContextMenuItem>
          <ContextMenuItem onSelect={toggleDesktop}>
            <Og name="desktop" /> {t('bureau.showDesktop')} <span className="ml-auto opacity-60">⌘D</span>
          </ContextMenuItem>
          <ContextMenuItem onSelect={cascade}><Og name="application-tile-horizontal" /> {t('bureau.cascade')}</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={openTasks}>
            <Og name="system-monitor" /> {t('bureau.app.tasks')} <span className="ml-auto opacity-60">⌘⇧Échap</span>
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => openApp('settings')}><Og name="gear" /> {t('bureau.app.settings')}</ContextMenuItem>
          <ContextMenuSeparator />
          <div className="px-2 py-1 text-[11px] text-[var(--bureau-encre-pale)]">{t('bureau.wallpaper')}</div>
          {WALLS.map((x) => (
            <ContextMenuItem key={x} onSelect={() => chooseWall(x)}>
              <span className="w-3 text-center">{wall === x ? '●' : ''}</span>
              {t(`bureau.wall.${x}`)}
            </ContextMenuItem>
          ))}
          {/* An image of one's own (the real Bliss, a photo): it stays on this Mac, Jarvis never ships it. */}
          <ContextMenuItem onSelect={() => wallInput.current?.click()}>
            <span className="w-3 text-center">{wall === 'image' ? '●' : ''}</span>
            {t('bureau.wallImage')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* The projects, one icon each. */}
      <nav className="absolute top-12 left-3 grid gap-3.5" aria-label={t('bureau.projects')}>
        {projects.map((p) => {
          const n = waitingIn(p.path)
          return (
            <button
              key={p.path}
              type="button"
              className="bureau-icone relative grid w-[88px] justify-items-center gap-1 px-1 py-1.5 text-center"
              data-selected={selected === p.path ? '' : undefined}
              onClick={() => setSelected(p.path)}
              onDoubleClick={() => open(p.path)}
              onKeyDown={(e) => e.key === 'Enter' && open(p.path)}
            >
              <DesktopIcon project={p.path} name={p.name} />
              {n > 0 && <span className="bureau-pastille absolute top-0.5 right-3 z-[2] grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold">{n}</span>}
              <span className="text-[12px] leading-tight">{p.name}</span>
            </button>
          )
        })}
        <button type="button" className="bureau-icone grid w-[88px] justify-items-center gap-1 px-1 py-1.5 text-center opacity-90" onDoubleClick={() => openApp('setup')} onKeyDown={(e) => e.key === 'Enter' && openApp('setup')}>
          <span className="grid size-10 place-items-center rounded-[var(--bureau-r-carte)] border-2 border-dashed border-[var(--bureau-sur-fond)]/70 text-[22px] leading-none">+</span>
          <span className="text-[12px] leading-tight">{t('bureau.addProject')}</span>
        </button>
      </nav>

      {/* The trash, bottom right as people put it: the folders of finished work that can go. */}
      <button
        type="button"
        className="bureau-icone absolute right-4 bottom-[46px] z-[4] grid w-[88px] justify-items-center gap-1 px-1 py-1.5 text-center"
        data-selected={selected === 'trash' ? '' : undefined}
        onClick={() => setSelected('trash')}
        onDoubleClick={() => openApp('trash')}
        onKeyDown={(e) => e.key === 'Enter' && openApp('trash')}
        title={trash > 0 ? t('bureau.trashFull', { count: trash }) : t('bureau.trashEmpty')}
      >
        <TrashIcon full={trash > 0} />
        <span className="text-[12px] leading-tight">{t('trash.name')}</span>
      </button>

      {/* The notification centre, Windows 10's action centre (decision: Jarvis OS, 2026-10-25): a panel on the right
          over the work area, what waits on you first with its verb, then what works, then what rests; at its foot the
          quick actions. The taskbar's button opens it, Escape or a click outside closes it. */}
      {center && (
        <div className="absolute inset-x-0 z-[950]" style={{ top: TOP, bottom: BAR }} onClick={() => setCenter(false)}>
          <aside className="bureau-centre absolute inset-y-0 right-0 flex w-[380px] flex-col" aria-label={t('bureau.center.title')} onClick={(e) => e.stopPropagation()}>
            <header className="flex h-10 shrink-0 items-center px-4 text-[12.5px] font-semibold">
              {t('bureau.center.title')}
              <button type="button" className="ml-auto text-[11.5px] font-normal text-[var(--bureau-encre-pale)] hover:text-[var(--bureau-encre)]" onClick={() => setCenter(false)}>{t('bureau.center.close')}</button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
              <CentreSection title={t('bureau.center.waiting')} count={(home?.waiting ?? []).length} empty={t('bureau.center.empty')}>
                {(home?.waiting ?? []).map((w) => (
                  <button key={`${w.mission}:${w.kind}:${w.label}`} type="button" className="bureau-centre-ligne grid w-full grid-cols-[64px_minmax(0,1fr)] items-start gap-2.5 px-2.5 py-2 text-left" onClick={() => (setCenter(false), openMission(w.project, w.session))}>
                    <span className="bureau-verbe">{t(`bureau.center.verb.${w.kind}`)}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-semibold">{w.label}</span>
                      <span className="block truncate text-[11.5px] text-[var(--bureau-encre-douce)]">{w.projectName}{w.detail ? ` · ${w.detail}` : ''}</span>
                    </span>
                  </button>
                ))}
              </CentreSection>
              <CentreSection title={t('bureau.center.working')} count={live.filter(({ m, waiting }) => !waiting && m.state === 'working').length}>
                {live.filter(({ m, waiting }) => !waiting && m.state === 'working').map(({ m }) => (
                  <button key={m.id} type="button" className="bureau-centre-ligne grid w-full grid-cols-[20px_minmax(0,1fr)] items-center gap-2.5 px-2.5 py-1.5 text-left" onClick={() => (setCenter(false), openMission(m.project, m.session))}>
                    <MissionIcon project={m.project} name={m.projectName} statut="actif" size={20} />
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px]">{m.title || t('mission.untitled')}</span>
                      <span className="block truncate text-[11.5px] text-[var(--bureau-encre-douce)]">{m.projectName} · {m.step ? t(`mission.step.${m.step}` as Parameters<typeof t>[0]) : t('bureau.working')} · {t('bureau.shippedOf', { n: m.shipped, total: m.total })}</span>
                    </span>
                  </button>
                ))}
              </CentreSection>
              <CentreSection title={t('bureau.center.idle')} count={live.filter(({ m, waiting }) => !waiting && m.state !== 'working').length}>
                {live.filter(({ m, waiting }) => !waiting && m.state !== 'working').map(({ m }) => (
                  <button key={m.id} type="button" className="bureau-centre-ligne grid w-full grid-cols-[20px_minmax(0,1fr)] items-center gap-2.5 px-2.5 py-1.5 text-left" onClick={() => (setCenter(false), openMission(m.project, m.session))}>
                    <MissionIcon project={m.project} name={m.projectName} statut={m.status === 'discussion' ? 'disponible' : 'termine'} size={20} />
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] text-[var(--bureau-encre-douce)]">{m.title || t('mission.untitled')}</span>
                      <span className="block truncate text-[11.5px] text-[var(--bureau-encre-pale)]">{m.projectName} · {t('bureau.shippedOf', { n: m.shipped, total: m.total })}</span>
                    </span>
                  </button>
                ))}
              </CentreSection>
            </div>
            {/* The quick actions, as Windows 10's tiles at the foot of its centre. */}
            <div className="grid shrink-0 grid-cols-4 gap-1.5 border-t border-[var(--bureau-filet)] p-2">
              {(
                [
                  ['applications-stack', t('bureau.taskView'), () => (setCenter(false), setOverview(true))],
                  ['desktop', t('bureau.showDesktop'), () => (setCenter(false), toggleDesktop())],
                  ['folder--plus', t('bureau.addProject'), () => (setCenter(false), openApp('setup'))],
                  ['gear', t('bureau.app.settings'), () => (setCenter(false), openApp('settings'))],
                ] as const
              ).map(([icon, label, run]) => (
                <button key={label} type="button" onClick={run} className="bureau-centre-action flex h-[64px] flex-col items-start justify-between p-2 text-left text-[11px] leading-tight">
                  <Og name={icon} size={18} />
                  <span className="line-clamp-2">{label}</span>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* The work area: the open windows live here, between the top strip and the taskbar, bounded to it. */}
      <div ref={work} className="pointer-events-none absolute inset-x-0" style={{ top: TOP, bottom: BAR }}>
        {stickies.list
          .filter((n) => n.desk === desk)
          .map((n) => (
            <StickyNote key={n.id} note={n} onPatch={(p) => stickies.patch(n.id, p)} onRemove={() => stickies.remove(n.id)} />
          ))}
        {preview && area.w > 0 && (
          <div
            className="absolute rounded-[var(--bureau-r-popup)] border-2 border-[var(--bureau-sur-fond)]/80 bg-[var(--bureau-aimant)] shadow-[var(--bureau-aimant-ombre)]"
            style={(() => {
              const f = frameOf({ mode: preview, place: { x: 0, y: 0, w: 0, h: 0 } }, area)
              return { left: f.x, top: f.y, width: f.w, height: f.h, zIndex: 800 }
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
                  ? t('bureau.missionsOf', { name })
                  : c.kind === 'mission'
                    ? `${missionOf(c.session)?.title || t('bureau.discussion')} - ${name}`
                    : t('bureau.newMission', { name })
            return (
              <DesktopWindow
                key={w.id}
                title={title}
                icon={iconOf(w)}
                frame={frameOf(w, area)}
                mode={w.mode}
                z={w.z}
                active={active === w.id}
                onRaise={() => active !== w.id && raise(w.id)}
                onDragStart={(px) => {
                  // A maximised or snapped window lets go: back to its own size, under the pointer.
                  if (w.mode !== 'normal') patch(w.id, { mode: 'normal', place: clamp({ ...w.place, x: px - w.place.w / 2, y: 0 }, area) })
                }}
                onDrag={(px, py) => setPreview(snapAt(px, py, area))}
                onDragStop={(x, y, px, py) => {
                  setPreview(null)
                  const m = snapAt(px, py, area)
                  patch(w.id, m ? { mode: m } : { mode: 'normal', place: clamp({ ...w.place, x, y }, area) })
                }}
                onResizeStop={(place) => patch(w.id, { place: clamp(place, area) })}
                onMinimise={() => patch(w.id, { minimised: true })}
                onToggleMax={() => patch(w.id, { mode: w.mode === 'normal' ? 'max' : 'normal' })}
                onClose={() => {
                  close(w.id)
                  if (c.kind === 'page' || c.kind === 'ticket') setPages(({ [w.id]: _, ...rest }) => rest)
                }}
                shaking={shaking === w.id}
                menu={
                  <>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: w.mode === 'normal' ? 'max' : 'normal' })}>
                      {w.mode === 'normal' ? t('bureau.maximise') : t('bureau.restore')} <span className="ml-auto opacity-60">⌘↑</span>
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: 'left' })}>
                      {t('bureau.snapLeft')} <span className="ml-auto opacity-60">⌘←</span>
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { mode: 'right' })}>
                      {t('bureau.snapRight')} <span className="ml-auto opacity-60">⌘→</span>
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => patch(w.id, { minimised: true })}>
                      {t('bureau.minimise')} <span className="ml-auto opacity-60">⌘↓</span>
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
                          {n > desks ? t('bureau.sendToNew') : t('bureau.sendTo', { n })}
                        </ContextMenuItem>
                      ))}
                    <ContextMenuSeparator />
                    <ContextMenuItem onSelect={() => close(w.id)}>{t('bureau.close')}</ContextMenuItem>
                  </>
                }
              >
                {c.kind === 'ticket' && p ? (
                  <TicketWindow project={p} session={c.session} ticket={c.ticket} />
                ) : c.kind === 'app' && c.app === 'trash' ? (
                  <Trash />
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
                  <ProjectMessenger project={p} onOpen={(session) => openMission(p.path, session)} onStart={() => startMission(p.path)} onFoundation={() => openApp('foundation', p.path)} />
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
                  <h2 className="flex items-center gap-2 text-[13px] font-semibold text-[var(--bureau-sur-fond)] [text-shadow:var(--bureau-ombre-texte-fond)]">
                    {t('bureau.deskName', { n })}
                    {n === desk && <span className="text-[11px] font-normal opacity-80">{t('bureau.deskCurrent')}</span>}
                  </h2>
                  {here.length === 0 ? (
                    <p className="text-[12px] text-[var(--bureau-sur-fond)]/75 italic">{t('bureau.deskEmpty')}</p>
                  ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
                      {here.map((w) =>
                        cardOf(w, () => {
                          raise(w.id)
                          setOverview(false)
                        }),
                      )}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}

      {/* The ⌃Tab switcher: the desktop's windows, the picked one framed in white. */}
      {switching !== null && (
        <div className="pointer-events-none absolute inset-0 z-[970] grid place-items-center">
          <div className="bureau-gadget flex max-w-[90%] gap-3 p-4">
            {[...wins]
              .sort((a, b) => b.z - a.z)
              .map((w, k) => (
                <div key={w.id} className="w-48">
                  {cardOf(w, () => undefined, k === switching)}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* The taskbar, Windows 10's (langage.md, « Jarvis OS »): the start button, the search field, the task view, the
          desktops, the open windows underlined, then the tray — sound, the week's AI quota, the clock on two lines, the
          notifications — and the sliver that shows the desktop. */}
      <footer className="bureau-taches absolute inset-x-0 bottom-0 z-[900] flex h-[40px] items-stretch">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="bureau-demarrer flex h-full w-12 shrink-0 items-center justify-center" title={t('bureau.startButton')} aria-label={t('bureau.startButton')}>
              <TitleMark light />
            </button>
          </DropdownMenuTrigger>
          {/* Windows 10's start menu: on the left the list — the projects, what waits on you first, then the missions
              under way —, on the right the tiles of the tools; at the bottom the shortcuts to learn. */}
          <DropdownMenuContent side="top" align="start" sideOffset={0} className="bureau-demarrer-menu w-[600px] overflow-hidden rounded-none border-[var(--bureau-demarrer-menu-bord)] bg-[var(--bureau-demarrer-menu-droite)] p-0 font-[family-name:var(--bureau-ui)] text-[var(--bureau-encre)]">
            <div className="grid grid-cols-[1fr_328px]">
              <div className="flex max-h-[520px] flex-col overflow-y-auto p-1.5">
                <span className="px-2 pt-1 pb-1 text-[11px] font-semibold text-[var(--bureau-encre-douce)]">{t('bureau.projects')}</span>
                {projects.map((p) => (
                  <DropdownMenuItem key={p.path} onSelect={() => open(p.path)} className="gap-2.5 rounded-none py-1.5">
                    <ProjectBadge project={p.path} name={p.name} size={28} inline />
                    <span className="flex min-w-0 flex-col">
                      <b className="truncate text-[12.5px] font-semibold">{p.name}</b>
                      <span className={cn('truncate text-[11px]', waitingIn(p.path) > 0 ? 'text-[var(--bureau-attention)]' : 'opacity-70')}>
                        {waitingIn(p.path) > 0 ? t('bureau.waitingCount', { count: waitingIn(p.path) }) : t('bureau.missionCount', { count: (home?.missions ?? []).filter((m) => m.project === p.path && m.status !== 'done').length })}
                      </span>
                    </span>
                  </DropdownMenuItem>
                ))}
                {live.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <span className="px-2 pt-0.5 pb-1 text-[11px] font-semibold text-[var(--bureau-encre-douce)]">{t('bureau.gadget')}</span>
                    {live.slice(0, 6).map(({ m, waiting }) => (
                      <DropdownMenuItem key={m.id} onSelect={() => openMission(m.project, m.session)} className="gap-2 rounded-none py-1">
                        <MissionIcon project={m.project} name={m.projectName} statut={statutOf(m, waiting)} size={20} />
                        <span className="min-w-0 truncate text-[12px]">{m.title || t('bureau.discussion')}</span>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
              </div>
              <div className="grid grid-cols-3 content-start gap-1.5 border-l border-[var(--bureau-demarrer-menu-droite-bord)] p-2">
                {(
                  [
                    ['globe', 'browser', () => openPage('')],
                    ['mobile-phone', 'device', () => showDevice()],
                    ['system-monitor', 'tasks', () => openTasks()],
                    ['palette', 'system', () => openApp('system')],
                    ['gear', 'settings', () => openApp('settings')],
                    ['folder--plus', 'setup', () => openApp('setup')],
                  ] as const
                ).map(([icon, app, run]) => (
                  <DropdownMenuItem key={app} onSelect={run} className="bureau-tuile flex h-[96px] flex-col items-start justify-between rounded-none p-2 text-[var(--bureau-sur-couleur)]">
                    <Og name={icon} size={28} />
                    <span className="text-[11.5px] leading-tight">{app === 'setup' ? t('bureau.addProject') : t(`bureau.app.${app}`)}</span>
                  </DropdownMenuItem>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 border-t border-[var(--bureau-demarrer-menu-droite-bord)] px-3 py-1.5 text-[11px] text-[var(--bureau-encre-pale)]">
              <span>{t('bureau.menuKeys')}</span>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* The search field, as Windows 10's: a click opens the palette (⌘K). */}
        <button type="button" onClick={onSearch} className="bureau-recherche-barre my-1.5 flex w-[250px] shrink-0 items-center gap-2 px-3 text-[12px]" title={`${t('bureau.search')} (⌘K)`}>
          <Og name="magnifier" size={14} />
          <span className="truncate">{t('bureau.search')}</span>
          <span className="ml-auto text-[10.5px] opacity-60">⌘K</span>
        </button>
        <button type="button" onClick={() => setOverview(true)} className="bureau-tache flex h-full w-12 shrink-0 items-center justify-center" title={`${t('bureau.taskView')} (F3)`} aria-label={t('bureau.taskView')}>
          <Og name="applications-stack" size={16} />
        </button>
        {/* The desktops, as a pager: each one's number and whether it holds windows; ⌃1 to ⌃4. */}
        <div className="flex items-center gap-0.5 px-1" role="tablist" aria-label={t('bureau.desks')}>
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
                className={cn('bureau-tache relative grid h-full w-7 place-items-center text-[11px] font-semibold', n === desk && 'bureau-tache-on')}
                data-on={n === desk ? '' : undefined}
              >
                {n}
                {count > 0 && <span className="absolute right-1 bottom-1.5 size-1 bg-[var(--bureau-sur-couleur)]/80" />}
              </button>
            )
          })}
          {desks < MAX_DESKS && (
            <button type="button" title={t('bureau.addDesk')} onClick={addDesk} className="bureau-tache grid h-full w-6 place-items-center text-[13px] text-[var(--bureau-sur-couleur)]/80">
              +
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 overflow-hidden">
          {wins.map((w) => (
            <ContextMenu key={w.id}>
              {/* Its preview over it, as Windows 7's Aero Peek: the window in a card, a click brings it up. */}
              <HoverCard openDelay={450} closeDelay={80}>
                <ContextMenuTrigger asChild>
                  <HoverCardTrigger asChild>
                    <span className="flex min-w-0">
                      <TaskButton w={w} on={active === w.id && !w.minimised} />
                    </span>
                  </HoverCardTrigger>
                </ContextMenuTrigger>
                <HoverCardContent side="top" sideOffset={8} className="w-60 rounded-[var(--bureau-r-popup)] border-[var(--bureau-bord-bleu)] bg-[var(--bureau-apercu)] p-2">
                  {cardOf(w, () => raise(w.id))}
                </HoverCardContent>
              </HoverCard>
              <ContextMenuContent className="w-60 text-[12px]">{jumpList(w)}</ContextMenuContent>
            </ContextMenu>
          ))}
        </div>
        <div className="bureau-zone flex h-full items-center gap-1 px-1.5 text-[12px]">
          <SoundToggle />
          <AiGauge />
          <Clock />
          {/* The notifications: the centre on the right, what waits on you first. */}
          <button
            type="button"
            className="bureau-tache grid h-full w-9 place-items-center"
            title={t('bureau.notifications')}
            aria-label={t('bureau.notifications')}
            aria-pressed={center}
            onClick={() => setCenter((c) => !c)}
          >
            <Og name="balloon" size={16} />
          </button>
        </div>
        {/* « Afficher le bureau »: the sliver at the very end of the taskbar; ⌘D. */}
        <button type="button" title={`${t('bureau.showDesktop')} (⌘D)`} aria-label={t('bureau.showDesktop')} onClick={toggleDesktop} className="h-full w-1.5 border-l border-[var(--bureau-taches-bord)] bg-[image:var(--bureau-afficher-bureau)] hover:bg-[var(--bureau-sur-couleur)]/20" />
      </footer>
    </div>
  )
}

/**
 * A project on the desktop (Theo, 2026-10-23: « les icônes de bureau peuvent être les icônes de projet »): its own
 * icon — the image chosen, else the app icon found in its repo — as an application's, rounded and lifted; a folder
 * with its initial when it has none.
 */
/** A project's logo, small, on a window's icon (or alone, `inline`): its image, else its initial on a folder's yellow. */
function ProjectBadge({ project, name, size, inline = false }: { project: string; name: string; size: number; inline?: boolean }): React.JSX.Element {
  const icon = useProjectIcon(project)
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-[var(--bureau-r-controle)] bg-[image:var(--bureau-badge)] font-bold text-[var(--bureau-lettre-projet-encre)] shadow-[var(--bureau-badge-ombre)]',
        !inline && 'absolute right-0 bottom-0',
      )}
      style={{ width: size, height: size, fontSize: Math.max(7, size * 0.62) }}
      aria-hidden
    >
      {icon ? <img src={icon.url} alt="" draggable={false} className="size-full object-cover" /> : name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function DesktopIcon({ project, name }: { project: string; name: string }): React.JSX.Element {
  const icon = useProjectIcon(project)
  if (icon)
    return (
      <img
        src={icon.url}
        alt=""
        draggable={false}
        className="size-12 rounded-[var(--bureau-r-icone)] object-cover shadow-[var(--bureau-ombre-icone)]"
      />
    )
  return (
    <span className="bureau-dossier">
      <span className="absolute inset-x-0 top-3 bottom-0 z-[1] grid place-items-center text-[15px] font-bold text-[var(--bureau-dossier-encre)] [text-shadow:none]">
        {name.slice(0, 1).toUpperCase()}
      </span>
    </span>
  )
}

type Plan = Awaited<ReturnType<Window['atelier']['footer']>>['plan']

/**
 * The AI's consumption in the tray, as an old laptop's battery (Theo, 2026-10-23: « rajouter dès maintenant la
 * consommation IA »): what is left of the week's Claude plan, amber then red as it runs low; a click details every window —
 * the five hours, the week, Fable — with what is used and when it starts over.
 */
/** The tray's speaker: the bureau's sounds on or off, remembered; turned on, it plays the chime to say so. */
function SoundToggle(): React.JSX.Element {
  const [muted, setMutedState] = useState(isMuted)
  return (
    <button
      type="button"
      className="grid size-5 place-items-center rounded-[var(--bureau-r-item)] hover:bg-[var(--bureau-sur-couleur)]/15"
      title={muted ? t('bureau.soundOff') : t('bureau.soundOn')}
      aria-label={muted ? t('bureau.soundOff') : t('bureau.soundOn')}
      aria-pressed={!muted}
      onClick={() => {
        setMuted(!muted)
        setMutedState(!muted)
        if (muted) play('message')
      }}
    >
      <Og name={muted ? 'speaker-volume-control-mute' : 'speaker-volume-control'} size={16} />
    </button>
  )
}

function AiGauge(): React.JSX.Element | null {
  const [plan, setPlan] = useState<Plan | null>(null)
  useEffect(() => {
    if (typeof window.atelier.footer !== 'function') return
    const read = (): void => void window.atelier.footer().then((d) => setPlan(d.plan)).catch(() => undefined)
    read()
    const timer = setInterval(read, 30_000)
    return () => clearInterval(timer)
  }, [])
  const week = plan?.find((x) => x.kind === 'weekly_all')
  if (!plan || !week) return null
  const tone = (s: string): string => (s === 'critical' ? 'bg-[image:var(--bureau-jauge-danger)]' : s === 'warning' ? 'bg-[image:var(--bureau-jauge-attention)]' : 'bg-[image:var(--bureau-jauge-ok)]')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-1.5 rounded-[var(--bureau-r-controle)] px-1 py-0.5 hover:bg-[var(--bureau-sur-couleur)]/15" title={t('bureau.aiTitle')}>
          <span className="relative h-3 w-6 rounded-[var(--bureau-r-item)] border border-[var(--bureau-sur-couleur)]/80 p-px after:absolute after:top-[3px] after:-right-[3px] after:h-1 after:w-[2px] after:rounded-r-[1px] after:bg-[var(--bureau-sur-couleur)]/80">
            {/* A battery holds what is left: the week's plan, emptying as it is used. */}
            <span className={cn('block h-full rounded-[1px]', tone(week.severity))} style={{ width: `${Math.max(0, 100 - week.percent)}%` }} />
          </span>
          <span className="tabular-nums">{t('bureau.aiLeft', { percent: Math.max(0, 100 - week.percent) })}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="light w-72 rounded-md border-[var(--bureau-bord-bleu)] p-0 font-[family-name:var(--bureau-ui)]">
        <div className="rounded-t-md bg-[image:var(--bureau-tete-bleue)] px-3 py-1.5 text-[12px] font-semibold text-[var(--bureau-sur-couleur)]">{t('bureau.aiTitle')}</div>
        <div className="grid gap-2.5 p-3">
          {plan.map((w) => (
            <div key={`${w.kind}:${w.label}`} className="grid gap-1">
              <span className="flex items-baseline gap-2 text-[12px]">
                <b className="font-semibold">{nameOf(w)}</b>
                <span className="ml-auto tabular-nums">{t('footer.used', { percent: w.percent })}</span>
              </span>
              <span className="bureau-progres block bg-[var(--bureau-jauge-creux)] shadow-none">
                <i className={tone(w.severity)} style={{ width: `${Math.min(100, w.percent)}%` }} />
              </span>
              {w.resetsAt && <span className="text-[11px] text-[var(--bureau-encre-douce)]">{t('bureau.aiReset', { reset: resetIn(w.resetsAt) })}</span>}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** The tray's clock. */
/** A section of the notification centre: its title with its count; its rows, or one grey line when it has none. */
function CentreSection({ title, count, empty, children }: { title: string; count: number; empty?: string; children: React.ReactNode }): React.JSX.Element | null {
  if (count === 0 && !empty) return null
  return (
    <section className="flex flex-col pt-2">
      <h3 className="flex items-baseline gap-2 px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-[var(--bureau-encre-douce)] uppercase">
        {title}
        <span className="font-normal tabular-nums">{count}</span>
      </h3>
      {count === 0 ? <p className="px-2.5 py-1.5 text-[12px] text-[var(--bureau-encre-pale)]">{empty}</p> : children}
    </section>
  )
}

function Clock(): React.JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000)
    return () => clearInterval(timer)
  }, [])
  // Windows 10's: the time over the date, right-aligned.
  return (
    <time className="flex flex-col items-end px-1.5 leading-tight tabular-nums">
      <span>{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
      <span className="text-[10.5px] opacity-80">{now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
    </time>
  )
}

/** A notification as Messenger's: a small window rising over the clock, its title bar blue; a click opens the mission. */
export function MsnToast({ title, line, m, picture, onOpen, onClose }: { title: string; line: string; m?: HomeMission; /** another picture than a mission's: the trash */ picture?: React.ReactNode; onOpen: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="bureau-tokens light w-[290px] overflow-hidden rounded-[var(--bureau-r-popup)] border border-[var(--bureau-bord-bleu)] bg-[var(--bureau-fenetre)] font-[family-name:var(--bureau-ui)] text-[12px] text-[var(--bureau-encre)] shadow-[var(--bureau-ombre-toast)]">
      <div className="flex h-5 items-center gap-1.5 bg-[image:var(--bureau-tete-bleue)] px-2 text-[11px] text-[var(--bureau-sur-couleur)]">
        <TitleMark light />
        Jarvis
        <button type="button" onClick={onClose} className="ml-auto px-1 text-[var(--bureau-sur-couleur)]/90 hover:text-[var(--bureau-sur-couleur)]" aria-label={t('bureau.close')}>
          ×
        </button>
      </div>
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[36px_minmax(0,1fr)] items-center gap-2.5 bg-[image:var(--bureau-toast-corps)] p-2.5 text-left">
        {picture ?? (m ? <MissionIcon project={m.project} name={m.projectName} statut="attention" size={36} /> : <MissionPicture statut="attention" cells={['attention']} size={36} />)}
        <span className="min-w-0">
          <b className="block truncate font-semibold">{title}</b>
          <span className="line-clamp-2 text-[var(--bureau-encre-douce)]">{line}</span>
        </span>
      </button>
    </div>
  )
}
