import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { HomeData, HomeMission } from '../../shared/home'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { DesktopWindow, TitleMark, type WindowPlace } from '@/components/bureau/window'
import { MissionPicture, type Cell, type Statut } from '@/components/bureau/missionPicture'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import ProjectMessenger from './ProjectMessenger'
import { nameOf, resetIn } from './Footer'
import { useProjectIcon } from '@/components/design/projectIcon'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Win = { id: string; project: string; place: WindowPlace; z: number; minimised: boolean; maximised: boolean }

/** A mission's status on the desktop, from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function statutOf(m: HomeMission, waiting: boolean): Statut {
  if (waiting || m.state === 'asks') return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.state === 'working' || m.status === 'running') return 'actif'
  return 'disponible'
}

/** Its track for the picture: shipped tickets full, the one at work or waiting in its tone, the rest to come. */
export function cellsOf(m: HomeMission, statut: Statut): Cell[] {
  const total = Math.max(1, m.total)
  return Array.from({ length: Math.min(9, total) }, (_, i): Cell => {
    if (i < m.shipped) return 'livre'
    if (i === m.shipped && statut === 'attention') return 'attention'
    if (i === m.shipped && statut === 'actif') return 'actif'
    return 'avenir'
  })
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
  onOpenMission,
  onStartMission,
  onFoundation,
  onNewProject,
  onSettings,
  onSystem,
}: {
  projects: Project[]
  onOpenMission: (project: string, session: string) => void
  onStartMission: (project: string) => void
  onFoundation: (project: string) => void
  onNewProject: () => void
  onSettings: () => void
  onSystem: () => void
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
  const [wins, setWins] = useState<Win[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const top = Math.max(10, ...wins.map((w) => w.z))
  const active = wins.filter((w) => !w.minimised).sort((a, b) => b.z - a.z)[0]?.id ?? null

  const waitingIn = (project: string): number => (home?.waiting ?? []).filter((w) => w.project === project).length
  const isWaiting = (m: HomeMission): boolean => (home?.waiting ?? []).some((w) => w.mission === m.id)

  const open = (project: string): void =>
    setWins((l) => {
      const here = l.find((w) => w.id === project)
      if (here) return l.map((w) => (w.id === project ? { ...w, minimised: false, z: top + 1 } : w))
      const n = l.length
      return [...l, { id: project, project, place: { x: 140 + n * 32, y: 56 + n * 28, w: 320, h: 540 }, z: top + 1, minimised: false, maximised: false }]
    })
  const patch = (id: string, p: Partial<Win>): void => setWins((l) => l.map((w) => (w.id === id ? { ...w, ...p } : w)))

  const live = (home?.missions ?? [])
    .filter((m) => m.status !== 'done')
    .map((m) => ({ m, waiting: isWaiting(m) }))
    .sort((a, b) => Number(b.waiting || b.m.state === 'asks') - Number(a.waiting || a.m.state === 'asks'))

  return (
    <div className="bureau light absolute inset-0 z-40 overflow-hidden select-none">
      {/* The window's drag strip, under the OS buttons: the desktop covers the app's own bar. */}
      <div className="absolute inset-x-0 top-0 h-9" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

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
        <button type="button" className="bureau-icone grid w-[88px] justify-items-center gap-1 px-1 py-1.5 text-center opacity-90" onDoubleClick={onNewProject} onKeyDown={(e) => e.key === 'Enter' && onNewProject()}>
          <span className="grid size-10 place-items-center rounded-[4px] border-2 border-dashed border-white/70 text-[22px] leading-none">+</span>
          <span className="text-[12px] leading-tight">{t('bureau.addProject')}</span>
        </button>
      </nav>

      {/* The gadget: every mission under way, every project, what waits on you first. */}
      <aside className="bureau-gadget absolute top-12 right-4 z-[5] w-64 p-2.5" aria-label={t('bureau.gadget')}>
        <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold">
          <TitleMark light />
          {t('bureau.gadget')}
          <span className="ml-auto text-[11px] font-normal opacity-80">{live.length}</span>
        </h2>
        {live.length === 0 && <p className="px-1 text-[11.5px] opacity-85">{t('bureau.gadgetEmpty')}</p>}
        {live.map(({ m, waiting }) => {
          const statut = statutOf(m, waiting)
          const pct = Math.round((100 * (m.shipped + (statut === 'disponible' ? 0 : 0.5))) / Math.max(1, m.total))
          return (
            <button
              key={m.id}
              type="button"
              className="grid w-full grid-cols-[28px_minmax(0,1fr)] items-center gap-2 rounded-md border border-transparent px-1.5 py-1 text-left hover:border-white/25 hover:bg-white/10"
              onClick={() => onOpenMission(m.project, m.session)}
            >
              <MissionPicture statut={statut} cells={cellsOf(m, statut)} size={28} />
              <span className="min-w-0">
                <b className="block truncate text-[11.5px] font-semibold">{m.title || t('mission.untitled')}</b>
                <span className={cn('block truncate text-[10.5px]', statut === 'attention' ? 'text-[#ffd98a]' : 'opacity-85')}>
                  {m.projectName} · {statut === 'attention' ? t('bureau.waits') : statut === 'actif' ? (m.step ? t(`mission.step.${m.step}` as Parameters<typeof t>[0]) : t('bureau.working')) : t('bureau.available')}
                </span>
                <span className="bureau-progres mt-1 block">
                  <i style={{ width: `${pct}%` }} data-attention={statut === 'attention' ? '' : undefined} />
                </span>
              </span>
            </button>
          )
        })}
      </aside>

      {/* The open windows: each project's messenger. */}
      {wins.map((w) => {
        const p = projects.find((x) => x.path === w.project)
        if (!p || w.minimised) return null
        return (
          <DesktopWindow
            key={w.id}
            title={t('bureau.missionsOf', { name: p.name })}
            place={w.place}
            z={w.z}
            active={active === w.id}
            maximised={w.maximised}
            onFocus={() => w.z !== top && patch(w.id, { z: top + 1 })}
            onMove={(x, y) => patch(w.id, { place: { ...w.place, x, y } })}
            onMinimise={() => patch(w.id, { minimised: true })}
            onMaximise={() => patch(w.id, { maximised: !w.maximised })}
            onClose={() => setWins((l) => l.filter((x) => x.id !== w.id))}
          >
            <ProjectMessenger project={p} onOpen={(session) => onOpenMission(p.path, session)} onStart={() => onStartMission(p.path)} onFoundation={() => onFoundation(p.path)} />
          </DesktopWindow>
        )
      })}

      {/* The taskbar. */}
      <footer className="bureau-taches absolute inset-x-0 bottom-0 z-[900] flex h-[34px] items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="bureau-demarrer flex h-full items-center gap-2 pr-5 pl-3 text-[15px] font-bold italic">
              <TitleMark light />
              jarvis
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="light w-64 rounded-md p-0 font-[var(--bureau-ui)]">
            <DropdownMenuLabel className="rounded-t-md bg-[linear-gradient(#5aa0f0,#1f5fc8)] px-3 py-2.5 text-[14px] font-bold text-white">{t('bureau.menuTitle')}</DropdownMenuLabel>
            <div className="p-1">
              {projects.map((p) => (
                <DropdownMenuItem key={p.path} onSelect={() => open(p.path)}>
                  📁 {p.name}
                  {waitingIn(p.path) > 0 && <span className="ml-auto text-[11px] text-[var(--bureau-attention)]">{t('bureau.waitingCount', { count: waitingIn(p.path) })}</span>}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onNewProject}>＋ {t('bureau.addProject')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={onSystem}>◧ {t('bureau.system')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={onSettings}>⚙ {t('bureau.settings')}</DropdownMenuItem>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex min-w-0 flex-1 gap-1 overflow-hidden px-1">
          {wins.map((w) => {
            const p = projects.find((x) => x.path === w.project)
            if (!p) return null
            const on = active === w.id && !w.minimised
            return (
              <button
                key={w.id}
                type="button"
                className="bureau-tache flex h-[26px] max-w-44 min-w-0 items-center gap-1.5 px-2 text-[12px]"
                data-on={on ? '' : undefined}
                data-flash={waitingIn(p.path) > 0 && !on ? '' : undefined}
                onClick={() => (on ? patch(w.id, { minimised: true }) : patch(w.id, { minimised: false, z: top + 1 }))}
              >
                <TitleMark light />
                <span className="truncate">{p.name}</span>
              </button>
            )
          })}
        </div>
        <div className="bureau-zone flex h-full items-center gap-3 px-3 text-[12px]">
          <AiGauge />
          <Clock />
        </div>
      </footer>
    </div>
  )
}

/**
 * A project on the desktop (Theo, 2026-10-23: « les icônes de bureau peuvent être les icônes de projet »): its own
 * icon — the image chosen, else the app icon found in its repo — as an application's, rounded and lifted; a folder
 * with its initial when it has none.
 */
function DesktopIcon({ project, name }: { project: string; name: string }): React.JSX.Element {
  const icon = useProjectIcon(project)
  if (icon)
    return (
      <img
        src={icon.url}
        alt=""
        draggable={false}
        className="size-12 rounded-[10px] object-cover shadow-[0_2px_4px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.5)]"
      />
    )
  return (
    <span className="bureau-dossier">
      <span className="absolute inset-x-0 top-3 bottom-0 z-[1] grid place-items-center text-[15px] font-bold text-[#8a5a00] [text-shadow:none]">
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
  const tone = (s: string): string => (s === 'critical' ? 'bg-[linear-gradient(#ff8a7a,#d4472d)]' : s === 'warning' ? 'bg-[linear-gradient(#ffe39a,#e08a00)]' : 'bg-[linear-gradient(#a6e98f,#3fb53b)]')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-1.5 rounded-[3px] px-1 py-0.5 hover:bg-white/15" title={t('bureau.aiTitle')}>
          <span className="relative h-3 w-6 rounded-[2px] border border-white/80 p-px after:absolute after:top-[3px] after:-right-[3px] after:h-1 after:w-[2px] after:rounded-r-[1px] after:bg-white/80">
            {/* A battery holds what is left: the week's plan, emptying as it is used. */}
            <span className={cn('block h-full rounded-[1px]', tone(week.severity))} style={{ width: `${Math.max(0, 100 - week.percent)}%` }} />
          </span>
          <span className="tabular-nums">{t('bureau.aiLeft', { percent: Math.max(0, 100 - week.percent) })}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="light w-72 rounded-md border-[#7fa7d3] p-0 font-[var(--bureau-ui)]">
        <div className="rounded-t-md bg-[linear-gradient(#5d9be0,#2f6fbf)] px-3 py-1.5 text-[12px] font-semibold text-white">{t('bureau.aiTitle')}</div>
        <div className="grid gap-2.5 p-3">
          {plan.map((w) => (
            <div key={`${w.kind}:${w.label}`} className="grid gap-1">
              <span className="flex items-baseline gap-2 text-[12px]">
                <b className="font-semibold">{nameOf(w)}</b>
                <span className="ml-auto tabular-nums">{t('footer.used', { percent: w.percent })}</span>
              </span>
              <span className="bureau-progres block bg-[#dfe8f2] shadow-none">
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
function Clock(): React.JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000)
    return () => clearInterval(timer)
  }, [])
  return <time>{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
}
