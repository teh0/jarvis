import { useRef } from 'react'
import { cn } from 'cn'
import { Plate } from '@/components/ui/plate'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { FolderOpen, Globe, PackageFill, Plus, Smartphone, Trash2 } from '@/components/ui/icons'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { pageName, type RecentPage } from '@/lib/recentPages'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ProjectSquare } from '@/components/project/projectSquare'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { RailPlayer } from './player'
import type { SetupUnderway } from './setupsUnderway'

/**
 * The column of projects (GLOSSARY.md, 'The screen'), as Discord's servers in Linear's calm (2026-11-03): 56 px, Jarvis's
 * face at the top for Home (`JarvisMark`), a short rule, a flat 32 px square per project with 8 px corners and the '+'
 * that adds one at the end of the list. The place you are sits on a soft plate with a hairline, another lights under the
 * pointer; what waits is counted in red on its bottom right corner. At its foot, above the user bar, under a rule as the
 * top one, what plays (player.tsx).
 */
export function ProjectRail({
  projects,
  selected,
  waitingIn,
  underway,
  onHome,
  onProject,
  onSetUp,
  onRemove,
  onAdd,
  adding = false,
  pages,
  browsing,
  onPage,
  onNewPage,
  device,
  onDevice,
}: {
  projects: Project[]
  /** the project on screen; '' for Home, null for neither */
  selected: string | null
  waitingIn: (project: string) => number
  /** the projects being set up, and how far */
  underway: Map<string, SetupUnderway>
  onHome: () => void
  onProject: (project: string) => void
  /** a project being set up: its setup, where it stands */
  onSetUp: (project: string) => void
  /** out of Jarvis (its folder stays on the Mac) */
  onRemove: (project: string) => void
  onAdd: () => void
  /** the setup's first pages on screen, before the project exists: the '+' is the place you are */
  adding?: boolean
  /** the web pages shown in the panel, the latest first (lib/recentPages.ts), and whether one is open */
  pages: RecentPage[]
  browsing: boolean
  onPage: (p: RecentPage) => void
  onNewPage: () => void
  /** whether the device is open in the panel */
  device: boolean
  onDevice: () => void
}): React.JSX.Element {
  // The projects that came while the rail was on screen: each is born where the '+' stood.
  const seen = useRef<Set<string> | null>(null)
  if (seen.current === null && projects.length > 0) seen.current = new Set(projects.map((p) => p.path))
  const born = new Set(projects.filter((p) => seen.current && !seen.current.has(p.path)).map((p) => p.path))
  return (
    <nav aria-label={t('shell.projects')} className="flex w-rail shrink-0 flex-col items-center gap-2 overflow-y-auto pt-1 pb-user-bar-clear [scrollbar-width:none] select-none">
      <RailItem label={t('shell.home')} selected={selected === ''} onClick={onHome}>
        <span className={cn('flex transition-[filter] duration-150', selected === '' ? 'brightness-125' : 'group-hover/rail:brightness-125')}>
          <JarvisMark size={32} />
        </span>
      </RailItem>
      <RailRule />
      {projects.map((p) => {
        const n = waitingIn(p.path)
        const setup = underway.get(p.path)
        // A right click, as Discord's servers: back to the setup, the project itself, or out of Jarvis — the way out of a
        // project being set up, whose click goes to its setup (Theo, 2026-11-03).
        return (
          <ContextMenu key={p.path}>
            <ContextMenuTrigger asChild>
              <div className={cn('w-full', born.has(p.path) && 'anim-rail-born')}>
                <RailItem
                  label={setup ? (setup.ready ? t('shell.toApply', { name: p.name }) : t('shell.underway', { name: p.name, step: setup.step })) : p.name}
                  selected={selected === p.path}
                  onClick={() => (setup ? onSetUp(p.path) : onProject(p.path))}
                >
                  <ProjectSquare project={p.path} name={p.name} size={32} radius="var(--radius-control)" plain selected={selected === p.path} className={cn('transition-[filter] duration-150', setup && 'opacity-70')} />
                  {setup && <SetupRing share={setup.share} />}
                  {n > 0 ? (
                    <Count n={n} tone="alert" className="absolute -right-1 -bottom-1 h-4.5 min-w-4.5 ring-3 ring-bg-base-lowest" />
                  ) : (
                    setup && (
                      <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-accent text-bg-frame ring-3 ring-bg-base-lowest">
                        <PackageFill className="size-3" />
                      </span>
                    )
                  )}
                </RailItem>
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent>
              {setup && (
                <ContextMenuItem onSelect={() => onSetUp(p.path)}>
                  <PackageFill />
                  {t('shell.resumeSetup')}
                </ContextMenuItem>
              )}
              <ContextMenuItem onSelect={() => onProject(p.path)}>
                <FolderOpen />
                {t('shell.openProject')}
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem variant="destructive" onSelect={() => onRemove(p.path)}>
                <Trash2 />
                {t('shell.remove')}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      })}
      {/* The '+' the place you are while a project is being added; once it exists, it takes the '+''s place — born there —
          and the '+' slides down under it (Theo, 2026-11-03). */}
      <RailItem key={`add-${projects.length}`} label={t('shell.addProject')} selected={adding} onClick={onAdd} className={born.size > 0 ? 'anim-rail-slide' : undefined}>
        <Plate className={cn('size-8 rounded-control transition-colors duration-150', adding ? 'text-default' : 'text-muted group-hover/rail:text-default')}>
          <Plus className="size-4" />
        </Plate>
      </RailItem>
      {/* At the column's foot, apart from the projects and drawn as tools, not places (Theo, 2026-11-02: « on a
          l'impression que ce sont des projets »): small round icons, no plate, lit while their panel is open — the
          browser's globe lists the pages opened, the phone toggles the device. What plays comes under them. */}
      <div className="mt-auto flex shrink-0 flex-col items-center pt-2">
        {/* The tools as a pair, well clear of what plays: Jarvis the DJ sits on the cover and reaches over its rule. */}
        <div className="flex flex-col items-center gap-1 pb-6">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <RailTool label={t('shell.browser')} on={browsing}>
                <Globe className="size-5" />
              </RailTool>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end" sideOffset={10} className="w-menu">
              {pages.length > 0 && <DropdownMenuLabel>{t('shell.recentPages')}</DropdownMenuLabel>}
              {pages.map((p) => {
                const n = pageName(p)
                return (
                  <DropdownMenuItem key={p.url} onSelect={() => onPage(p)} title={p.url} className="h-auto py-1.5">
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
          <RailTool label={t('shell.device')} on={device} onClick={onDevice}>
            <Smartphone className="size-5" />
          </RailTool>
        </div>
        <RailPlayer rule={<RailRule />} />
      </div>
    </nav>
  )
}

/**
 * A project being set up (Theo, 2026-11-03: « afficher l'icône du projet comme en cours de création »): a line around
 * its square that fills as its workflow's phases are done, in the accent, over a faint track.
 */
function SetupRing({ share }: { share: number }): React.JSX.Element {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="pointer-events-none absolute inset-0 size-10">
      <rect x="1" y="1" width="38" height="38" rx="9" fill="none" strokeWidth="2" className="stroke-text-faint/30" />
      <rect x="1" y="1" width="38" height="38" rx="9" fill="none" strokeWidth="2" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.round(share * 100)} 100`} className="stroke-accent transition-[stroke-dasharray] duration-300" />
    </svg>
  )
}

/** One place of the column: its square on its plate, its name as the tooltip. */
function RailItem({ label, selected = false, onClick, className, children }: { label: string; selected?: boolean; onClick: () => void; className?: string; children: React.ReactNode }): React.JSX.Element {
  // Linear's calm (2026-11-03): no Discord pill at the edge — the place you are sits on a soft plate, another lights
  // under the pointer; something waiting is the count on its corner.
  return (
    <div className={cn('group/rail relative flex w-full shrink-0 justify-center', className)}>
      <Pressable
        onClick={onClick}
        title={label}
        aria-label={label}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'relative grid size-10 place-items-center rounded-control outline-none transition-colors duration-120 focus-visible:ring-2 focus-visible:ring-focus/50',
          selected ? 'bg-selected ring-1 ring-border-normal' : 'hover:bg-hover',
        )}
      >
        {children}
      </Pressable>
    </div>
  )
}

/** A tool of the column (the browser, the device): a 36 px round icon with no plate, unlike a project's square; on its
 *  surface under the pointer, lit while its panel is open. A trigger's child: its props and ref pass through. */
function RailTool({ label, on, children, ...rest }: { label: string; on: boolean; children: React.ReactNode } & React.ComponentProps<typeof Pressable>): React.JSX.Element {
  return (
    <Pressable
      title={label}
      aria-label={label}
      aria-pressed={on}
      className={cn('grid size-9 shrink-0 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-focus/50', on ? 'bg-selected text-default' : 'text-muted hover:bg-hover hover:text-default')}
      {...rest}
    >
      {children}
    </Pressable>
  )
}

/** The short rule between Home and the projects, and above what plays. */
function RailRule(): React.JSX.Element {
  return <i aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-border-muted" />
}
