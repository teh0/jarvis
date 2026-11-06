import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { HomeData } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ChevronRight, Globe, Home, MoreHorizontal, Plus, Search, Smartphone, GitBranch } from '@/components/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Pressable } from '@/components/ui/pressable'
import { Shortcut } from '@/components/ui/kbd'
import { ProjectSquare } from '@/components/project/projectSquare'
import { Category, ChannelRow } from '@/components/shell/rows'
import { homeGroups, type Talk } from '@/components/shell/lists'
import { pageName, type RecentPage } from '@/lib/recentPages'
import type { Place } from '@/components/shell/place'
import type { SetupUnderway } from './setupsUnderway'

/**
 * The sidebar, as Linear's (proposal, 2026-11-03: « une refonte plus en lien avec Linear ») — one column in place of
 * Discord's two: Jarvis at its head with the search and the '+', then Home and what waits on you, then the projects,
 * each a row with its small square; each unfolds under its name into its overview, missions, discussions and design, several
 * at once, the one on screen always. The browser and the device close it, as tools, and what plays sits at its foot. The conversation itself stays Discord's.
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
  git,
  onGit,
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
  /** the Git tool on screen */
  git: boolean
  onGit: () => void
}): React.JSX.Element {
  const waiting = homeGroups(home, talks).waiting
  const isHome = place.kind === 'home'
  return (
    <aside aria-label={t('shell.projects')} className="flex min-h-0 w-sidebar flex-1 flex-col select-none">
      <header className="flex h-11 shrink-0 items-center gap-1 px-2">
        <Pressable onClick={onHome} className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-control px-2 text-left transition-colors duration-120 hover:bg-hover">
          <JarvisMark size={20} />
          <span className="truncate heading-sm text-strong">{t('shell.workspace')}</span>
        </Pressable>
        <Button variant="quiet" size="icon-md" onClick={onAdd} title={t('shell.addProject')} aria-label={t('shell.addProject')}>
          <Plus />
        </Button>
      </header>
      <div className="px-2">
        <Pressable onClick={onSearch} className="mb-1 flex h-8 w-full min-w-0 items-center gap-2 rounded-control border border-subtle px-2.5 text-left text-sm text-faint transition-colors duration-120 hover:border-normal hover:text-muted">
          <Search className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('shell.search')}</span>
          <Shortcut keys="⌘K" />
        </Pressable>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 [scrollbar-width:none]">
        <div className="flex flex-col gap-0.5 pt-1">
          <ChannelRow mark={<Home />} name={t('shell.home')} selected={isHome} onClick={onHome} />
        </div>
        {waiting.length > 0 && (
          <Category id="sidebar.waiting" name={t('shell.group.waiting')}>
            {waiting.map((s) => (
              <ChannelRow
                key={s.key}
                mark={<ProjectSquare project={s.project} name={s.projectName} size={16} radius="4px" plain />}
                name={s.title || t('shell.untitled')}
                title={`${s.title || t('shell.untitled')} · ${t(s.kind === 'mission' ? 'shell.kind.mission' : 'shell.kind.discussion', { project: s.projectName })}`}
                selected={place.kind === 'channel' && place.session === s.session}
                waiting={s.waiting}
                onClick={() => onOpen(s.project, s.session)}
              />
            ))}
          </Category>
        )}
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
                    onClick={() => (setup ? onSetUp(p.path) : onProject(p.path))}
                    title={setup ? (setup.ready ? t('shell.toApply', { name: p.name }) : t('shell.underway', { name: p.name, step: setup.step })) : p.name}
                    aria-expanded={open}
                    className={cn(
                      'flex h-8 w-full min-w-0 items-center gap-2 rounded-control pr-8 pl-2 text-left text-sm transition-colors duration-120',
                      here === p.path && !items ? 'bg-selected text-strong' : 'text-default hover:bg-hover hover:text-strong',
                    )}
                  >
                    <ChevronRight className={cn('size-3 shrink-0 text-faint transition-transform duration-150', open && 'rotate-90')} />
                    <ProjectSquare project={p.path} name={p.name} size={18} radius="5px" plain className={cn(setup && 'opacity-60')} />
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    {setup ? <span className="shrink-0 text-xs text-faint">{setup.ready ? t('shell.setupReady') : t('shell.setupUnderway')}</span> : !open && <Count n={n} tone="alert" />}
                  </Pressable>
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
                {items && <div className="mt-px mb-2 ml-9 flex flex-col gap-px border-l border-subtle pl-1.5">{items}</div>}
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
          </DropdownMenu>
          <ChannelRow mark={<Smartphone />} name={t('shell.device')} selected={device} onClick={onDevice} />
          {/* Git across the projects and their worktrees (Theo, 2026-11-06: « voir l'état git pour un projet »). */}
          <ChannelRow mark={<GitBranch />} name={t('desktop.app.git')} selected={git} onClick={onGit} />
        </Category>
      </div>
      {/* Clear of the user bar floating over its foot. */}
      <div className="shrink-0 pb-user-bar-clear" />
    </aside>
  )
}
