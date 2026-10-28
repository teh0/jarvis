import { cn } from 'cn'
import { Plate } from '@/components/ui/plate'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Plus } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { ProjectSquare } from '@/components/project/projectSquare'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { RailPlayer } from './player'

/**
 * The column of projects (GLOSSARY.md, 'The screen'), as Discord's servers: 72 px, Jarvis's face at the top for
 * Home (the app icon's plate, `JarvisMark`), a short rule, a 48 px square per project with 16 px corners, filled, no rule, and the '+' that adds one at the end of the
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
}: {
  projects: Project[]
  /** the project on screen; '' for Home, null for neither */
  selected: string | null
  waitingIn: (project: string) => number
  onHome: () => void
  onProject: (project: string) => void
  onAdd: () => void
}): React.JSX.Element {
  return (
    <nav aria-label={t('shell.projects')} className="flex w-[72px] shrink-0 flex-col items-center gap-2 overflow-y-auto pt-1 pb-[76px] [scrollbar-width:none] select-none">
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
            <Count n={n} tone="alert" className="absolute -right-1 -bottom-1 h-[18px] min-w-[18px] ring-[3px] ring-bg-base-lowest" />
          </RailItem>
        )
      })}
      <RailItem label={t('shell.addProject')} onClick={onAdd}>
        <Plate className="size-12 rounded-2xl bg-surface-higher text-muted transition-colors duration-150 group-hover/rail:bg-selected group-hover/rail:text-default">
          <Plus className="size-5" />
        </Plate>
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

/** The short rule between Home and the projects, and above what plays. */
function RailRule(): React.JSX.Element {
  return <i aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-border-muted" />
}
