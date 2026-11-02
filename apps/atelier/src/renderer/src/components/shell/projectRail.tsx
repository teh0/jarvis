import { cn } from 'cn'
import { Plate } from '@/components/ui/plate'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Globe, Plus, Smartphone } from '@/components/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { pageName, type RecentPage } from '@/lib/recentPages'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ProjectSquare } from '@/components/project/projectSquare'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { RailPlayer } from './player'

/**
 * The column of projects (GLOSSARY.md, 'The screen'), as Discord's servers: 72 px, Jarvis's face at the top for
 * Home (the mascot's face, `JarvisMark`), a short rule, a 48 px square per project with 16 px corners, filled, no rule, and the '+' that adds one at the end of the
 * list. At a square's left, Discord's pill says where you are — a dot when something waits on you in it, 20 px under
 * the pointer, 40 px for the one on screen —; what waits is counted in red on its bottom right corner. At its foot, above
 * the user bar, under a rule as the top one, what plays (player.tsx).
 */
export function ProjectRail({
  projects,
  selected,
  waitingIn,
  onHome,
  onProject,
  onAdd,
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
  onHome: () => void
  onProject: (project: string) => void
  onAdd: () => void
  /** the web pages shown in the panel, the latest first (lib/recentPages.ts), and whether one is open */
  pages: RecentPage[]
  browsing: boolean
  onPage: (p: RecentPage) => void
  onNewPage: () => void
  /** whether the device is open in the panel */
  device: boolean
  onDevice: () => void
}): React.JSX.Element {
  return (
    <nav aria-label={t('shell.projects')} className="flex w-rail shrink-0 flex-col items-center gap-2 overflow-y-auto pt-1 pb-user-bar-clear [scrollbar-width:none] select-none">
      <RailItem label={t('shell.home')} selected={selected === ''} onClick={onHome}>
        <span className={cn('flex transition-[filter] duration-150', selected === '' ? 'brightness-125' : 'group-hover/rail:brightness-125')}>
          <JarvisMark size={48} />
        </span>
      </RailItem>
      <RailRule />
      {projects.map((p) => {
        const n = waitingIn(p.path)
        return (
          <RailItem key={p.path} label={p.name} selected={selected === p.path} dot={n > 0} onClick={() => onProject(p.path)}>
            <ProjectSquare project={p.path} name={p.name} size={48} radius="var(--radius-2xl)" plain raised selected={selected === p.path} className={cn('transition-[filter] duration-150', selected === p.path ? 'brightness-125' : 'group-hover/rail:brightness-125')} />
            <Count n={n} tone="alert" className="absolute -right-1 -bottom-1 h-4.5 min-w-4.5 ring-3 ring-bg-base-lowest" />
          </RailItem>
        )
      })}
      <RailItem label={t('shell.addProject')} onClick={onAdd}>
        <Plate className="size-12 rounded-2xl bg-surface-higher text-muted transition-colors duration-150 group-hover/rail:bg-selected group-hover/rail:text-default">
          <Plus className="size-5" />
        </Plate>
      </RailItem>
      {/* The browser and the device, open again from anywhere once their panel is closed (Theo, 2026-11-02: « créer un
          accès global aux pages de navigateur et de simulateur »): the globe lists the pages opened, the phone toggles. */}
      <RailRule />
      <DropdownMenu>
        <div className="group/rail relative flex w-full shrink-0 justify-center">
          <RailPill selected={browsing} />
          <DropdownMenuTrigger asChild>
            <Pressable title={t('shell.browser')} aria-label={t('shell.browser')} className="relative rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-focus/50">
              <RailTool on={browsing}>
                <Globe className="size-5" />
              </RailTool>
            </Pressable>
          </DropdownMenuTrigger>
        </div>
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
      <RailItem label={t('shell.device')} selected={device} onClick={onDevice}>
        <RailTool on={device}>
          <Smartphone className="size-5" />
        </RailTool>
      </RailItem>
      <RailPlayer rule={<RailRule />} />
    </nav>
  )
}

/** One place of the column: its pill at the left edge, its square, its name as the tooltip. */
function RailItem({ label, selected = false, dot = false, onClick, children }: { label: string; selected?: boolean; dot?: boolean; onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="group/rail relative flex w-full shrink-0 justify-center">
      <span
        aria-hidden
        className={cn(
          'absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-text-default transition-[height,opacity] duration-150',
          selected ? 'h-10' : dot ? 'h-2 group-hover/rail:h-5' : 'h-0 opacity-0 group-hover/rail:h-5 group-hover/rail:opacity-100',
        )}
      />
      <Pressable onClick={onClick} title={label} aria-label={label} aria-current={selected ? 'page' : undefined} className="relative rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-focus/50">
        {children}
      </Pressable>
    </div>
  )
}

/** A tool's round square in the column (the browser, the device), as the '+': lit while its panel is open. */
function RailTool({ on, children }: { on: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <Plate className={cn('size-12 rounded-2xl transition-colors duration-150', on ? 'bg-selected text-default' : 'bg-surface-higher text-muted group-hover/rail:bg-selected group-hover/rail:text-default')}>{children}</Plate>
  )
}

/** Discord's pill at a place's left edge: 40 px for the one open, 20 px under the pointer. */
function RailPill({ selected }: { selected: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-text-default transition-[height,opacity] duration-150',
        selected ? 'h-10' : 'h-0 opacity-0 group-hover/rail:h-5 group-hover/rail:opacity-100',
      )}
    />
  )
}

/** The short rule between Home and the projects, and above what plays. */
function RailRule(): React.JSX.Element {
  return <i aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-border-muted" />
}
