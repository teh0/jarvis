import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import type { HomeData, HomeMission } from '../../shared/home'
import type { Project } from '../../shared/types'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { LogoSquare } from '@/components/bureau/toast'
import { CrewAvatar, crewOf } from '@/components/design/crew'
import { Plus, Search, Settings, Trash2 } from '@/components/design/icons'
import { TokensWidget } from '@/components/bureau/tokensWidget'
import { WeekWidget } from '@/components/bureau/weekWidget'
import { relativeTime } from '../../shared/format'
import type { ProjectTool } from '@/components/bureau/windows'
import { ProjectPlace } from './ProjectPlace'
import type { ProjectView } from './ProjectSide'

/**
 * The home, as Discord's (Theo, 2026-10-27: « l'UX de Discord est une très bonne chose pour designer Jarvis », « des
 * formes beaucoup plus rondes », « garder le système à la OS avec la barre en bas et une home qui fait office de
 * bureau »): the projects as servers in a rail on the left, under Jarvis's own; beside it the home's column — where
 * to go, the recent discussions as Discord's direct messages, you at its foot —; the page of what waits on you and
 * what's under way; on the right, who works right now, as Discord's « Active Now ». Our skin on Discord's shapes:
 * neutral greys, Geist, one amber for what waits on you.
 */

type Tab = 'yours' | 'running' | 'all'

/** Where the rest of Jarvis sends you (the menu, a toast, the palette): a project, one of its sessions, a new one, a tool. */
export type SalonGo = { project: string; session?: string; fresh?: boolean; tool?: ProjectTool | 'setup' }
export const SALON_GO = 'jarvis:salon-go'

/** Where you are: the home, or a project and what it shows. */
type Place = { kind: 'home' } | { kind: 'project'; project: string; view: ProjectView }

function readPlace(): Place {
  try {
    return (JSON.parse(localStorage.getItem('jarvis.salon.place') ?? 'null') as Place | null) ?? { kind: 'home' }
  } catch {
    return { kind: 'home' }
  }
}

export function HomeShell({
  projects,
  home,
  trash,
  onAdd,
  onSearch,
  onSettings,
  onConsumption,
  onTrash,
  renderTool,
}: {
  projects: Project[]
  home: HomeData | null
  trash: number
  onAdd: () => void
  onSearch: () => void
  onSettings: () => void
  onConsumption: () => void
  onTrash: () => void
  /** one of the project's tools, or its setup, drawn in the middle */
  renderTool: (tool: ProjectTool | 'setup', project: Project, close: () => void) => React.ReactNode
}): React.JSX.Element {
  const [place, setPlaceState] = useState<Place>(readPlace)
  const setPlace = (p: Place): void => {
    setPlaceState(p)
    try {
      localStorage.setItem('jarvis.salon.place', JSON.stringify(p))
    } catch {
      /* not remembered */
    }
  }
  const project = place.kind === 'project' ? (projects.find((p) => p.path === place.project) ?? null) : null
  // A project whose setup isn't over opens on its setup, as its window did.
  const goTo = (path: string): void =>
    void window.atelier
      .foundation(path)
      .then((r) => setPlace({ kind: 'project', project: path, view: r.source === 'repo' && r.foundation ? { kind: 'overview' } : { kind: 'tool', tool: 'setup' } }))
      .catch(() => setPlace({ kind: 'project', project: path, view: { kind: 'overview' } }))
  const openSession = (path: string, session: string): void => setPlace({ kind: 'project', project: path, view: { kind: 'session', session } })
  const waitingIn = (p: string): number => (home?.waiting ?? []).filter((w) => w.project === p).length
  const go = useRef<(g: SalonGo) => void>(() => undefined)
  go.current = (g) => {
    if (g.session) openSession(g.project, g.session)
    else if (g.fresh) setPlace({ kind: 'project', project: g.project, view: { kind: 'fresh', n: Date.now() } })
    else if (g.tool) setPlace({ kind: 'project', project: g.project, view: { kind: 'tool', tool: g.tool } })
    else goTo(g.project)
  }
  useEffect(() => {
    const on = (e: Event): void => go.current((e as CustomEvent<SalonGo>).detail)
    window.addEventListener(SALON_GO, on)
    return () => window.removeEventListener(SALON_GO, on)
  }, [])
  return (
    <div className="salon absolute inset-0 flex min-h-0">
      <You onSettings={onSettings} />
      <Rail projects={projects} current={project?.path ?? ''} waitingIn={waitingIn} onHome={() => setPlace({ kind: 'home' })} onProject={goTo} onAdd={onAdd} trash={trash} onTrash={onTrash} />
      {project && place.kind === 'project' ? (
        <ProjectPlace
          key={project.path}
          projects={projects}
          project={project}
          home={home}
          view={place.view}
          onView={(view) => setPlace({ kind: 'project', project: project.path, view })}
          renderTool={renderTool}
        />
      ) : (
        <HomePlace home={home} onOpen={openSession} onSearch={onSearch} onConsumption={onConsumption} onProject={goTo} />
      )}
    </div>
  )
}

/** The home: its column — what to look at, the recent discussions — and its page. */
function HomePlace({ home, onOpen, onSearch, onConsumption, onProject }: { home: HomeData | null; onOpen: (project: string, session: string) => void; onSearch: () => void; onConsumption: () => void; onProject: (project: string) => void }): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('yours')
  const waiting = home?.waiting ?? []
  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const running = missions.filter((m) => m.state === 'working' || m.status === 'running')
  const discussions = [...(home?.discussions ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 12)
  return (
    <>
      <aside className="flex w-[248px] shrink-0 flex-col bg-[var(--bureau-cadre)]">
        <div className="flex h-12 shrink-0 items-center border-b border-[var(--bureau-filet)] px-2.5">
          <button type="button" onClick={onSearch} className="flex h-8 w-full items-center gap-2 rounded-lg bg-[var(--bureau-scene)] px-2.5 text-small text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:text-[var(--bureau-ink-muted)]">
            <Search className="size-3.5" />
            {t('salon.search')}
            <span className="ml-auto font-mono">⌘K</span>
          </button>
        </div>
        <Category>{t('salon.home')}</Category>
        <nav className="flex flex-col gap-0.5 px-2">
          <ColumnRow icon={<span className="salon-dot bg-[var(--bureau-attention)]" />} label={t('salon.tab.yours')} count={waiting.length} active={tab === 'yours'} onClick={() => setTab('yours')} />
          <ColumnRow icon={<span className="salon-dot bg-[var(--bureau-actif)]" />} label={t('salon.tab.running')} count={running.length} active={tab === 'running'} onClick={() => setTab('running')} />
          <ColumnRow icon={<span className="salon-dot bg-[var(--bureau-ink-faint)]" />} label={t('salon.tab.all')} count={missions.length} active={tab === 'all'} onClick={() => setTab('all')} />
        </nav>
        <Category>{t('salon.recent')}</Category>
        <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-[72px]">
          {discussions.map((d) => (
            <button key={d.session} type="button" onClick={() => onOpen(d.project, d.session)} className="group flex h-11 min-w-0 items-center gap-3 rounded-lg px-2 text-left transition-colors duration-120 hover:bg-[var(--bureau-highlight)]">
              <span className="relative shrink-0">
                <ProjectSquare project={d.project} name={d.projectName} size={32} className="salon-round" />
                {d.alive && <span className="salon-status bg-[var(--bureau-succes)]" />}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 group-hover:text-[var(--bureau-ink-strong)]">{d.title || t('salon.untitled')}</span>
                <span className="truncate text-small text-[var(--bureau-ink-faint)]">
                  {d.projectName} · {relativeTime(d.updatedAt)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden border-l border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)]">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--bureau-filet)] px-5">
          <span className={cn('salon-dot', tab === 'yours' ? 'bg-[var(--bureau-attention)]' : tab === 'running' ? 'bg-[var(--bureau-actif)]' : 'bg-[var(--bureau-ink-faint)]')} />
          <span className="text-body font-semibold text-[var(--bureau-ink-strong)]">{t(`salon.tab.${tab}`)}</span>
          <span className="h-5 w-px bg-[var(--bureau-filet)]" />
          <span className="truncate text-body text-[var(--bureau-ink-muted)]">{t(`salon.lead.${tab}`)}</span>
        </header>
        <div className="flex min-h-0 flex-1">
          <section className="flex min-w-0 flex-1 flex-col overflow-y-auto px-5 py-4">
            <Page tab={tab} home={home} missions={missions} running={running} onOpen={onOpen} />
          </section>
          <aside className="flex w-[340px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-[var(--bureau-filet)] px-4 py-4">
            <h2 className="text-small font-medium text-[var(--bureau-ink-muted)]">
              {t('salon.active')} — {running.length}
            </h2>
            {running.length === 0 && <p className="rounded-xl border border-[var(--bureau-filet)] p-4 text-body text-[var(--bureau-ink-muted)]">{t('salon.quiet')}</p>}
            {running.map((m) => (
              <ActiveCard key={m.id} m={m} onOpen={() => onOpen(m.project, m.session)} />
            ))}
            <div className="salon-widgets flex flex-col gap-3">
              <WeekWidget home={home} onProject={onProject} />
              <TokensWidget home={home} onDetail={onConsumption} />
            </div>
          </aside>
        </div>
      </main>
    </>
  )
}

/**
 * The rail: Jarvis's home on top, then the projects, each a rounded square that rounds further on hover; a white pill
 * at its left says where you are (tall) or that something waits there (a dot); what waits counts itself in amber.
 */
function Rail({ projects, current, waitingIn, onHome, onProject, onAdd, trash, onTrash }: { projects: Project[]; current: string; waitingIn: (p: string) => number; onHome: () => void; onProject: (p: string) => void; onAdd: () => void; trash: number; onTrash: () => void }): React.JSX.Element {
  return (
    <nav className="flex w-[72px] shrink-0 flex-col items-center gap-2 overflow-y-auto bg-[var(--bureau-cadre)] pt-3 pb-[76px]" aria-label={t('bureau.projects')}>
      <RailItem label={t('salon.home')} active={!current} onClick={onHome}>
        <span className="salon-server grid place-items-center bg-[var(--bureau-secondaire)]">
          <LogoSquare size={24} />
        </span>
      </RailItem>
      <span className="my-0.5 h-0.5 w-8 rounded-full bg-[var(--bureau-filet)]" />
      {projects.map((p) => {
        const n = waitingIn(p.path)
        return (
          <RailItem key={p.path} label={p.name} active={current === p.path} dot={n > 0} onClick={() => onProject(p.path)}>
            <span className="salon-server">
              <ProjectSquare project={p.path} name={p.name} size={40} className="salon-fill" />
            </span>
            {n > 0 && <span className="salon-count salon-count-alert">{n}</span>}
          </RailItem>
        )
      })}
      <RailItem label={t('bureau.addProject')} onClick={onAdd}>
        <span className="salon-server grid place-items-center bg-[var(--bureau-secondaire)] text-[var(--bureau-succes-texte)] transition-colors duration-150 group-hover:bg-[var(--bureau-succes)] group-hover:text-white">
          <Plus className="size-5" />
        </span>
      </RailItem>
      <span className="flex-1" />
      <RailItem label={trash > 0 ? t('bureau.trashFull', { count: trash }) : t('bureau.trashEmpty')} onClick={onTrash}>
        <span className="salon-server grid place-items-center bg-[var(--bureau-secondaire)] text-[var(--bureau-ink-muted)]">
          <Trash2 className="size-[18px]" />
        </span>
      </RailItem>
    </nav>
  )
}

function RailItem({ label, active = false, dot = false, onClick, children }: { label: string; active?: boolean; dot?: boolean; onClick?: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} data-active={active || undefined} data-dot={dot || undefined} className="group salon-rail-item relative grid w-full place-items-center">
      <span aria-hidden className="salon-pill" />
      <span className="relative">{children}</span>
    </button>
  )
}

/** A category of the column, as Discord's: lowercase, a chevron. */
function Category({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <span className="mt-4 mb-1 flex items-center gap-1 px-4 text-small font-medium text-[var(--bureau-ink-faint)]">
      {children}
      <span aria-hidden className="text-[10px]">⌄</span>
    </span>
  )
}

function ColumnRow({ icon, label, count, active, onClick }: { icon: React.ReactNode; label: string; count: number; active: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} data-on={active || undefined} className="flex h-10 items-center gap-3 rounded-lg px-3 text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)] data-[on]:bg-[var(--bureau-secondaire)] data-[on]:text-[var(--bureau-ink-strong)]">
      <span className="grid size-5 place-items-center">{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {count > 0 && <span className="min-w-5 rounded-full bg-[var(--bureau-scene)] px-1.5 text-center font-mono text-small tabular-nums">{count}</span>}
    </button>
  )
}

/** You, at the column's foot as Discord puts its user: your face, your name, your settings. */
function You({ onSettings }: { onSettings: () => void }): React.JSX.Element {
  return (
    <div className="absolute bottom-2 left-2 z-10 flex h-[56px] w-[304px] items-center gap-2.5 rounded-lg border border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] px-2.5 shadow-[0_4px_16px_rgb(0_0_0/0.35)]">
      <span className="relative shrink-0">
        <CrewAvatar member={crewOf('brain')} size={32} className="salon-round" />
        <span className="salon-status bg-[var(--bureau-succes)]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-[var(--bureau-ink-strong)]">Theo</span>
        <span className="truncate text-small text-[var(--bureau-ink-faint)]">{t('salon.online')}</span>
      </span>
      <button type="button" onClick={onSettings} aria-label={t('bureau.app.settings')} className="grid size-8 place-items-center rounded-lg text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)]">
        <Settings className="size-[18px]" />
      </button>
    </div>
  )
}

/** The page: what waits on you, what's under way, or every mission, one row each as Discord lists its friends. */
function Page({ tab, home, missions, running, onOpen }: { tab: Tab; home: HomeData | null; missions: HomeMission[]; running: HomeMission[]; onOpen: (project: string, session: string) => void }): React.JSX.Element {
  const waiting = home?.waiting ?? []
  if (tab === 'yours') {
    return (
      <>
        <ListHead>{t('salon.head.yours', { count: waiting.length })}</ListHead>
        {waiting.length === 0 && <Empty>{t('salon.empty.yours')}</Empty>}
        {waiting.map((w) => (
          <Row key={`${w.mission}${w.kind}`} project={w.project} name={w.projectName} title={w.label} detail={`${t(`mission.wait.${w.kind === 'demo' ? 'test' : w.kind}` as never)}${w.detail ? ` · ${w.detail}` : ''}`} tone="attention" action={t(`salon.do.${w.kind}` as never)} onOpen={() => onOpen(w.project, w.session)} />
        ))}
      </>
    )
  }
  const list = tab === 'running' ? running : missions
  return (
    <>
      <ListHead>{t(tab === 'running' ? 'salon.head.running' : 'salon.head.all', { count: list.length })}</ListHead>
      {list.length === 0 && <Empty>{t('salon.empty.running')}</Empty>}
      {list.map((m) => (
        <Row
          key={m.id}
          project={m.project}
          name={m.projectName}
          title={m.title}
          detail={m.current ? `${m.current} · ${m.step}` : t(m.status === 'discussion' ? 'salon.inDiscussion' : 'salon.shipped', { shipped: m.shipped, total: m.total })}
          tone={m.state === 'asks' ? 'attention' : m.state === 'working' ? 'active' : 'idle'}
          action={t('salon.do.open')}
          onOpen={() => onOpen(m.project, m.session)}
        />
      ))}
    </>
  )
}

function ListHead({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="mb-2 text-[11px] font-semibold tracking-wide text-[var(--bureau-ink-faint)] uppercase">{children}</span>
}

function Empty({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="py-10 text-center text-body text-[var(--bureau-ink-muted)]">{children}</p>
}

function Row({ project, name, title, detail, tone, action, onOpen }: { project: string; name: string; title: string; detail: string; tone: 'attention' | 'active' | 'idle'; action: string; onOpen: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onOpen} className="group salon-row flex min-h-[62px] w-full items-center gap-3 rounded-lg border-t border-[var(--bureau-filet)] px-3 text-left transition-colors duration-120 hover:border-transparent hover:bg-[var(--bureau-highlight)]">
      <span className="relative shrink-0">
        <ProjectSquare project={project} name={name} size={36} className="salon-round" />
        <span className={cn('salon-status', tone === 'attention' ? 'bg-[var(--bureau-attention)]' : tone === 'active' ? 'bg-[var(--bureau-actif)]' : 'bg-[var(--bureau-ink-faint)]')} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-[var(--bureau-ink-strong)]">{title}</span>
        <span className="truncate text-small text-[var(--bureau-ink-muted)]">
          {name} · {detail}
        </span>
      </span>
      <span className={cn('shrink-0 rounded-full px-3 py-1 text-small font-medium opacity-0 transition-opacity duration-120 group-hover:opacity-100', tone === 'attention' ? 'bg-[var(--bureau-attention)] text-black opacity-100' : 'bg-[var(--bureau-secondaire)] text-[var(--bureau-ink-strong)]')}>{action}</span>
    </button>
  )
}

/** One thing at work right now, as Discord's « Active Now » card: its project, what, and the crew on it. */
function ActiveCard({ m, onOpen }: { m: HomeMission; onOpen: () => void }): React.JSX.Element {
  const who = crewOf(stepCrew(m.step))
  return (
    <button type="button" onClick={onOpen} className="flex flex-col gap-3 rounded-xl border border-[var(--bureau-filet)] bg-[var(--bureau-cadre)] p-3 text-left transition-colors duration-120 hover:border-[var(--bureau-filet-fort)] hover:bg-[var(--bureau-scene)]">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="relative shrink-0">
          <ProjectSquare project={m.project} name={m.projectName} size={32} className="salon-round" />
          <span className="salon-status bg-[var(--bureau-actif)]" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body font-medium text-[var(--bureau-ink-strong)]">{m.title}</span>
          <span className="truncate text-small text-[var(--bureau-ink-muted)]">{m.projectName}</span>
        </span>
      </span>
      {(m.current || m.state === 'working') && (
        <span className="flex min-w-0 items-center gap-2.5 rounded-lg bg-[var(--bureau-fenetre)] p-2">
          <CrewAvatar member={who} size={28} state="working" className="salon-round" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-small font-medium text-[var(--bureau-ink-strong)]">{t(`crew.${who.id}.name` as never)}</span>
            <span className="truncate text-small text-[var(--bureau-ink-muted)]">{m.current ? `${m.current} · ${m.step}` : t('salon.brainWorks')}</span>
          </span>
        </span>
      )}
    </button>
  )
}

/** Which member a mission's step is in, as its tickets name their steps. */
function stepCrew(step: string): string {
  const s = step.toLowerCase()
  if (/plan/.test(s)) return 'planner'
  if (/review|relect|relire/.test(s)) return 'reviewer'
  if (/d[ée]mo|test/.test(s)) return 'demo'
  if (/release|livr|prod/.test(s)) return 'release'
  if (/code|impl|build/.test(s)) return 'implementer'
  return 'brain'
}
