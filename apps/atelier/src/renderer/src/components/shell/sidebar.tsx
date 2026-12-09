import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ChevronRight, ChevronsLeft, ChevronsRight, Globe, MoreHorizontal, Plus, Search, Smartphone, GitBranch, Catalog } from '@/components/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { Shortcut } from '@/components/ui/kbd'
import { ProjectSquare } from '@/components/project/projectSquare'
import { Tooltip, TooltipGroup } from '@/components/ui/tooltip'
import { SelectionPlate } from '@/components/ui/selection-plate'
import { Category, ChannelRow, RailItem } from '@/components/shell/rows'
import { homeGroups, type HomeChannel, type Talk } from '@/components/shell/lists'
import { Favorites } from '@/components/shell/favorites'
import { pageName, type RecentPage } from '@/lib/recentPages'
import { RAIL, keep, read, type Place } from '@/components/shell/place'
import type { SetupUnderway } from './setupsUnderway'
import { updateMain } from '@/lib/mainSync'
import './sidebar.css'

/**
 * Whether the sidebar is folded into its rail of icons, remembered across launches, and its switch; ⌘\ folds and
 * unfolds it from anywhere, as Linear's and VS Code's.
 */
export function useRail(): [boolean, () => void] {
  const [rail, setRail] = useState(() => read<boolean>(RAIL, false))
  useEffect(() => keep(RAIL, rail), [rail])
  const toggle = (): void => setRail((r) => !r)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // The backslash typed (⌥⇧/ on a French keyboard), or its key on a US one.
      if (!(e.metaKey || e.ctrlKey) || !(e.key === '\\' || (e.code === 'Backslash' && !e.altKey && !e.shiftKey))) return
      e.preventDefault()
      setRail((r) => !r)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return [rail, toggle]
}

/**
 * Whether the bar is up — from its second frame, the rail and the full bar each their own —: its motion (sidebar.css)
 * plays only then, for what changes while one looks, never for what was there when it came.
 */
function useLive(rail: boolean): boolean {
  const [live, setLive] = useState<boolean | null>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLive(rail))
    return () => cancelAnimationFrame(frame)
  }, [rail])
  return live === rail
}

/**
 * The sidebar, as Linear's (proposal, 2026-11-03: « une refonte plus en lien avec Linear ») — one column in place of
 * Discord's two: the search at its head, then Home and what waits on you, then the projects,
 * each a row with its small square; each unfolds under its name into its overview, missions, discussions and design, several
 * at once, the one on screen always. The browser, the device and Git close it, as tools. The conversation itself stays Discord's.
 * Folded (⌘\, its foot's button), it is a rail of icons (Theo, 2026-11-10: « rail d'icônes », to gain width beside the
 * browser on a 16"): the same entries, the same clicks, each its name in a tooltip, what waits on you as its red count.
 * Under what waits on you, the conversations marked favorites (2026-12-09), whichever their project, a right click away.
 */
export function Sidebar({
  projects,
  here,
  place,
  home,
  talks,
  underway,
  waitingIn,
  isOpen,
  entries,
  menu,
  onHome,
  onProject,
  onSetUp,
  onAdd,
  onSearch,
  onOpen,
  pages,
  browsing,
  onPage,
  onNewPage,
  device,
  onDevice,
  onApp,
  rail,
  onRail,
}: {
  projects: Project[]
  /** the project on screen, or being set up */
  here: string | null
  place: Place
  home: HomeData | null
  talks: Talk[]
  underway: Map<string, SetupUnderway>
  waitingIn: (project: string) => number
  /** whether a project is unfolded: several can be, the one on screen always is (unfolded.ts) */
  isOpen: (project: string) => boolean
  /** an unfolded project's places (columns.tsx, ProjectEntries) */
  entries: (p: Project) => React.ReactNode
  /** a project's menu items (columns.tsx, ProjectMenuItems) */
  menu: (p: Project) => React.ReactNode
  onHome: () => void
  onProject: (project: string) => void
  onSetUp: (project: string) => void
  onAdd: () => void
  onSearch: () => void
  onOpen: (project: string, session: string) => void
  pages: RecentPage[]
  browsing: boolean
  onPage: (p: RecentPage) => void
  onNewPage: () => void
  device: boolean
  onDevice: () => void
  /** a tool across the projects: Git, the studio's catalogue — on screen when the place is it */
  onApp: (app: 'git' | 'catalogue') => void
  /** folded into a rail of icons */
  rail: boolean
  onRail: () => void
}): React.JSX.Element {
  const live = useLive(rail)
  const waiting = homeGroups(home, talks).waiting
  const isHome = place.kind === 'home'
  const git = place.kind === 'app' && place.app === 'git'
  const catalogue = place.kind === 'app' && place.app === 'catalogue'
  const waitingTitle = (s: HomeChannel): string => `${s.title || t('shell.untitled')} · ${t(s.kind === 'mission' ? 'shell.kind.mission' : 'shell.kind.discussion', { project: s.projectName })}`
  const projectTitle = (p: Project, setup: SetupUnderway | undefined): string =>
    setup ? (setup.ready ? t(`shell.setupStage.${setup.stage ?? 'open'}.title`, { name: p.name, base: setup.base ?? 'main' }) : t('shell.underway', { name: p.name, step: setup.step })) : p.name
  /**
   * A setup over, its word at the row's right (Theo, 2026-11-18: « à appliquer » said nothing once the PR was merged):
   * « PR à ouvrir » opens its end page, as the row does; « PR à fusionner » opens the PR on GitHub; « main à mettre à
   * jour » brings it up to date — a click on the word itself, discreet, apart from the row's.
   */
  const acting = (setup: SetupUnderway): boolean => setup.ready && (setup.stage === 'update' || (setup.stage === 'merge' && !!setup.url))
  const stageWord = (p: Project, setup: SetupUnderway): React.ReactNode => {
    if (!acting(setup)) return null
    const word = t(`shell.setupStage.${setup.stage ?? 'open'}.word`, { base: setup.base ?? 'main' })
    const act = setup.stage === 'merge' ? () => window.open(setup.url, '_blank') : () => void updateMain(p.path, p.name)
    return (
      <Pressable
        onClick={act}
        title={projectTitle(p, setup)}
        className="absolute top-0 right-8 flex h-8 items-center rounded-control px-1 text-xs text-muted underline-offset-2 transition-colors duration-120 hover:text-strong hover:underline focus-visible:text-strong"
      >
        {word}
      </Pressable>
    )
  }
  const projectClick = (p: Project): void => (underway.has(p.path) ? onSetUp(p.path) : onProject(p.path))
  const browserMenu = (
    <DropdownMenuContent side="right" align="start" sideOffset={6} className="w-menu">
      {pages.length > 0 && <DropdownMenuLabel>{t('shell.recentPages')}</DropdownMenuLabel>}
      {pages.map((pg) => {
        const n = pageName(pg)
        return (
          <DropdownMenuItem key={pg.url} onSelect={() => onPage(pg)} title={pg.url} className="h-auto py-1.5">
            <Globe />
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{n.title}</span>
              <span className="truncate text-xs font-normal text-muted">{n.site}</span>
            </span>
          </DropdownMenuItem>
        )
      })}
      {pages.length > 0 && <DropdownMenuSeparator />}
      <DropdownMenuItem onSelect={onNewPage}>
        <Plus />
        {t('shell.newPage')}
      </DropdownMenuItem>
    </DropdownMenuContent>
  )
  const fold = (
    <Tooltip
      side="right"
      label={
        <span className="flex items-center gap-2">
          {t(rail ? 'shell.expandBar' : 'shell.collapseBar')}
          <Shortcut keys={'⌘\\'} />
        </span>
      }
    >
      <Button variant="quiet" size="icon-sm" onClick={onRail} aria-label={t(rail ? 'shell.expandBar' : 'shell.collapseBar')} aria-keyshortcuts="Meta+Backslash">
        {rail ? <ChevronsRight /> : <ChevronsLeft />}
      </Button>
    </Tooltip>
  )

  if (rail)
    return (
      <TooltipGroup>
      <aside aria-label={t('shell.projects')} data-live={live || undefined} className="sidebar flex min-h-0 w-rail flex-1 flex-col items-center select-none">
        <div className="pt-1 pb-1">
          <RailItem mark={<Search className="size-4" />} label={t('shell.search')} shortcut="⌘K" onClick={onSearch} />
        </div>
        <div className="relative isolate flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-2 pt-1 pb-2 [scrollbar-width:none]">
          <SelectionPlate />
          <RailItem mark={<JarvisMark size={16} />} label={t('shell.home')} selected={isHome} onClick={onHome} />
          {waiting.length > 0 && (
            <>
              <RailRule />
              {waiting.map((s) => (
                <RailItem
                  key={s.key}
                  mark={<ProjectSquare project={s.project} name={s.projectName} size={20} radius="5px" plain />}
                  label={waitingTitle(s)}
                  selected={place.kind === 'channel' && place.session === s.session}
                  waiting={s.waiting}
                  className="sidebar-arrive"
                  onClick={() => onOpen(s.project, s.session)}
                />
              ))}
            </>
          )}
          <Favorites rail home={home} talks={talks} place={place} titleOf={waitingTitle} onOpen={onOpen} onDeleted={onHome} rule={<RailRule />} />
          <RailRule />
          {projects.map((p) => {
            const open = isOpen(p.path)
            const items = open ? entries(p) : null
            const setup = underway.get(p.path)
            return (
              // An unfolded project holds its places in one soft frame, so they read as its own.
              <div key={p.path} className={cn('flex flex-col items-center gap-1', items && 'rounded-card border border-subtle p-0.5')}>
                <RailItem
                  mark={<ProjectSquare project={p.path} name={p.name} size={20} radius="5px" plain className={cn(setup && 'opacity-60')} />}
                  label={projectTitle(p, setup)}
                  aria-expanded={open}
                  selected={here === p.path && !items}
                  waiting={open || setup ? 0 : waitingIn(p.path)}
                  onClick={() => projectClick(p)}
                />
                {items && (
                  <div className="sidebar-unfold">
                    <div>
                      <div className="flex flex-col items-center gap-1">{items}</div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
          <RailItem mark={<Plus className="size-4" />} label={t('shell.addProject')} onClick={onAdd} />
          <RailRule />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <RailItem mark={<Globe className="size-4" />} label={t('shell.browser')} selected={browsing} />
            </DropdownMenuTrigger>
            {browserMenu}
          </DropdownMenu>
          <RailItem mark={<Smartphone className="size-4" />} label={t('shell.device')} selected={device} onClick={onDevice} />
          <RailItem mark={<GitBranch className="size-4" />} label={t('desktop.app.git')} selected={git} onClick={() => onApp('git')} />
          <RailItem mark={<Catalog className="size-4" />} label={t('desktop.app.catalogue')} selected={catalogue} onClick={() => onApp('catalogue')} />
        </div>
        <div className="pb-2">{fold}</div>
      </aside>
      </TooltipGroup>
    )

  return (
    <aside aria-label={t('shell.projects')} data-live={live || undefined} className="sidebar flex min-h-0 w-sidebar flex-1 flex-col select-none">
      {/* The search on top, where Jarvis's name stood: the mark went down to the taskbar, as a start button (Theo, 2026-11-06). */}
      <div className="px-2 pt-1">
        <Pressable onClick={onSearch} className="mb-1 flex h-8 w-full min-w-0 items-center gap-2 rounded-control border border-subtle px-2.5 text-left text-sm text-faint transition-colors duration-120 hover:border-normal hover:text-muted">
          <Search className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('shell.search')}</span>
          <Shortcut keys="⌘K" />
        </Pressable>
      </div>
      <div className="relative isolate min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2 [scrollbar-width:none]">
        <SelectionPlate />
        <div className="flex flex-col gap-0.5 pt-1">
          <ChannelRow mark={<JarvisMark size={16} />} name={t('shell.home')} selected={isHome} onClick={onHome} />
        </div>
        {waiting.length > 0 && (
          <Category id="sidebar.waiting" name={t('shell.group.waiting')}>
            {waiting.map((s) => (
              <ChannelRow
                key={s.key}
                mark={<ProjectSquare project={s.project} name={s.projectName} size={16} radius="4px" plain />}
                name={s.title || t('shell.untitled')}
                twin={s.twin}
                title={waitingTitle(s)}
                selected={place.kind === 'channel' && place.session === s.session}
                waiting={s.waiting}
                className="sidebar-arrive"
                onClick={() => onOpen(s.project, s.session)}
              />
            ))}
          </Category>
        )}
        <Favorites home={home} talks={talks} place={place} titleOf={waitingTitle} onOpen={onOpen} onDeleted={onHome} />
        <Category id="sidebar.projects" name={t('shell.projects')} onAdd={onAdd} addLabel={t('shell.addProject')}>
          {projects.map((p) => {
            const open = isOpen(p.path)
            const items = open ? entries(p) : null
            const setup = underway.get(p.path)
            const n = waitingIn(p.path)
            return (
              <div key={p.path} className="flex flex-col">
                <div className="group/project relative">
                  <Pressable
                    onClick={() => projectClick(p)}
                    title={projectTitle(p, setup)}
                    aria-expanded={open}
                    aria-current={here === p.path && !items ? 'page' : undefined}
                    className={cn(
                      'flex h-8 w-full min-w-0 items-center gap-2 rounded-control pr-8 pl-2 text-left text-sm transition-colors duration-120',
                      here === p.path && !items ? 'bg-selected text-strong' : 'text-default hover:bg-hover hover:text-strong',
                    )}
                  >
                    <ChevronRight className={cn('size-3 shrink-0 text-faint transition-transform duration-150', open && 'rotate-90')} />
                    <ProjectSquare project={p.path} name={p.name} size={18} radius="5px" plain className={cn(setup && 'opacity-60')} />
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    {setup ? (
                      // A word a click acts on lies over this one, kept here unseen to hold its place.
                      <span className={cn('shrink-0 px-1 text-xs text-faint', acting(setup) && 'invisible')} aria-hidden={acting(setup) || undefined}>
                        {setup.ready ? t(`shell.setupStage.${setup.stage ?? 'open'}.word`, { base: setup.base ?? 'main' }) : t('shell.setupUnderway')}
                      </span>
                    ) : (
                      !open && <Count key={n} n={n} tone="alert" className="sidebar-bump" />
                    )}
                  </Pressable>
                  {setup && stageWord(p, setup)}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="quiet" size="icon-xs" aria-label={t('shell.projectMenu', { name: p.name })} title={t('shell.projectMenu', { name: p.name })} className="absolute top-1 right-1 opacity-0 group-hover/project:opacity-100 data-[state=open]:opacity-100">
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" side="right" sideOffset={6} className="w-menu">
                      {menu(p)}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {/* Its places hang from its square by a thin guide, as Linear's teams (Theo, 2026-11-05: « retravailler
                    l'indentation pour que ce soit plus clair »). */}
                {items && (
                  <div className="sidebar-unfold">
                    <div>
                      <div className="mt-px mb-2 ml-9 flex flex-col gap-px border-l border-subtle pl-1.5">{items}</div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </Category>
        <Category id="sidebar.tools" name={t('shell.tools')}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Pressable className={cn('flex h-8 w-full items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', browsing ? 'bg-selected text-strong' : 'text-subtle hover:bg-hover hover:text-default')}>
                <Globe className="size-4 shrink-0 text-muted" />
                {t('shell.browser')}
              </Pressable>
            </DropdownMenuTrigger>
            {browserMenu}
          </DropdownMenu>
          <ChannelRow mark={<Smartphone />} name={t('shell.device')} selected={device} onClick={onDevice} />
          {/* Git across the projects and their worktrees (Theo, 2026-11-06: « voir l'état git pour un projet »). */}
          <ChannelRow mark={<GitBranch />} name={t('desktop.app.git')} selected={git} onClick={() => onApp('git')} />
          {/* The apps the studio analysed on a phone, their onboardings and paywalls (@app-analysis, apps/catalogue). */}
          <ChannelRow mark={<Catalog />} name={t('desktop.app.catalogue')} selected={catalogue} onClick={() => onApp('catalogue')} />
        </Category>
      </div>
      <div className="px-2 pb-2">{fold}</div>
    </aside>
  )
}

/** A thin rule between the rail's groups, where the full bar has its categories' words. */
function RailRule(): React.JSX.Element {
  return <div aria-hidden className="my-1 h-px w-6 shrink-0 bg-border-subtle" />
}
