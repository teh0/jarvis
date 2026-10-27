import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Plus } from '@/components/design/icons'
import { TitleMark } from '@/components/bureau/window'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { CountBadge } from './rows'

/**
 * The column of projects (GLOSSARY.md, « L'écran »), as Discord's servers: 72 px, Jarvis's mark at the top for
 * Accueil, a short rule, a 40 px square per project with 12 px corners, and the « + » that adds one at the end of the
 * list. At a square's left, Discord's pill says where you are — a dot when something waits on you in it, 20 px under
 * the pointer, 40 px for the one on screen —; what waits is counted in red on its bottom right corner.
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
  /** the project on screen; '' for Accueil, null for neither */
  selected: string | null
  waitingIn: (project: string) => number
  onHome: () => void
  onProject: (project: string) => void
  onAdd: () => void
}): React.JSX.Element {
  return (
    <nav aria-label={t('shell.projects')} className="flex w-[72px] shrink-0 flex-col items-center gap-2 overflow-y-auto pt-1 pb-[76px] [scrollbar-width:none] select-none">
      <RailItem label={t('shell.home')} selected={selected === ''} onClick={onHome}>
        <span className={cn('grid size-10 place-items-center rounded-square transition-colors duration-150', selected === '' ? 'bg-shell-selected' : 'bg-shell-raised group-hover/rail:bg-shell-selected')}>
          <TitleMark size={18} />
        </span>
      </RailItem>
      <i aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-shell-hairline" />
      {projects.map((p) => {
        const n = waitingIn(p.path)
        return (
          <RailItem key={p.path} label={p.name} selected={selected === p.path} dot={n > 0} onClick={() => onProject(p.path)}>
            <ProjectSquare project={p.path} name={p.name} size={40} radius="var(--radius-square)" />
            <CountBadge n={n} className="absolute -right-1 -bottom-1 h-[18px] min-w-[18px] ring-[3px] ring-shell-rail" />
          </RailItem>
        )
      })}
      <RailItem label={t('shell.addProject')} onClick={onAdd}>
        <span className="grid size-10 place-items-center rounded-square bg-shell-raised text-muted-foreground transition-colors duration-150 group-hover/rail:bg-shell-selected group-hover/rail:text-[var(--strong-foreground)]">
          <Plus className="size-5" />
        </span>
      </RailItem>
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
          'absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-[var(--strong-foreground)] transition-[height,opacity] duration-150',
          selected ? 'h-10' : dot ? 'h-2 group-hover/rail:h-5' : 'h-0 opacity-0 group-hover/rail:h-5 group-hover/rail:opacity-100',
        )}
      />
      <button type="button" onClick={onClick} title={label} aria-label={label} aria-current={selected ? 'page' : undefined} className="relative rounded-square outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
        {children}
      </button>
    </div>
  )
}
