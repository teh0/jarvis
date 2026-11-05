// The sidebar's project: one at a time, chosen from a menu, ⌘1…⌘9 to go straight to one.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { Mission } from '../../lib/missions'
import { t } from '../../../../shared/i18n'
import { ChevronDown, Plus } from '@/components/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Count } from '@/components/ui/pill'
import { Kbd } from '@/components/ui/kbd'
import { Pressable } from '@/components/ui/pressable'
import { ProjectSquare } from '@/components/project/projectSquare'
import { keep, read } from '@/components/shell/place'
import type { SetupUnderway } from './setupsUnderway'

const CURRENT = 'jarvis.shell.project'

/**
 * The project the sidebar shows: the one on screen, or the last one there was — Home and what waits on you stay
 * global above it (Theo, 2026-11-05: « basculer en toggle de projet dans la barre de gauche et avoir quand même une
 * home et un t'attend en global »).
 */
export function useCurrentProject(here: string | null, projects: Project[]): Project | null {
  const [last, setLast] = useState<string | null>(() => read<string | null>(CURRENT, null))
  useEffect(() => {
    if (here && here !== last) {
      setLast(here)
      keep(CURRENT, here)
    }
  }, [here, last])
  const path = here ?? last
  return projects.find((p) => p.path === path) ?? projects[0] ?? null
}

/** What the project is at, in a line under its name: its setup, what waits on you, its missions under way. */
function statusOf(setup: SetupUnderway | undefined, waiting: number, missions: Mission[] | null): string {
  if (setup) return setup.ready ? t('shell.setupReady') : t('shell.setupUnderway')
  if (waiting > 0) return t('shell.switcher.waiting', { count: waiting })
  const live = (missions ?? []).filter((m) => m.status !== 'done').length
  return live > 0 ? t('shell.switcher.missions', { count: live }) : t('shell.switcher.calm')
}

/**
 * The project, at the top of its places: its square, its name, what it is at; a click opens the menu of every
 * project, each with what waits there and its shortcut, then the project's own (its foundation, its memory, removing
 * it); a dot when another one waits on you.
 */
export function ProjectSwitcher({
  projects,
  current,
  underway,
  waitingIn,
  missionsOf,
  menu,
  onProject,
  onSetUp,
  onAdd,
}: {
  projects: Project[]
  current: Project | null
  underway: Map<string, SetupUnderway>
  waitingIn: (project: string) => number
  missionsOf: (project: string | null) => Mission[] | null
  menu: (p: Project) => React.ReactNode
  onProject: (project: string) => void
  onSetUp: (project: string) => void
  onAdd: () => void
}): React.JSX.Element {
  const open = (p: Project): void => (underway.has(p.path) ? onSetUp(p.path) : onProject(p.path))
  // ⌘1…⌘9: the projects in the menu's order.
  const order = useRef(projects)
  order.current = projects
  const opener = useRef(open)
  opener.current = open
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey || e.shiftKey || e.altKey || e.ctrlKey || !/^[1-9]$/.test(e.key)) return
      const p = order.current[Number(e.key) - 1]
      if (!p) return
      e.preventDefault()
      opener.current(p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const elsewhere = projects.some((p) => p.path !== current?.path && waitingIn(p.path) > 0)
  if (!current)
    return (
      <Pressable onClick={onAdd} className="flex h-12 w-full items-center gap-2 rounded-control border border-dashed border-subtle px-3 text-left text-sm text-muted transition-colors duration-120 hover:border-normal hover:text-default">
        <Plus className="size-4 shrink-0" />
        {t('shell.addProject')}
      </Pressable>
    )
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Pressable
            title={t('shell.switcher.choose')}
            className="flex h-12 w-full min-w-0 items-center gap-2.5 rounded-control border border-subtle bg-base-low px-2 text-left transition-colors duration-120 hover:border-normal data-[state=open]:border-normal"
          >
            <ProjectSquare project={current.path} name={current.name} size={28} radius="7px" plain />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-strong">{current.name}</span>
              <span className="truncate text-xs text-muted">{statusOf(underway.get(current.path), waitingIn(current.path), missionsOf(current.path))}</span>
            </span>
            {elsewhere && <span className="size-2 shrink-0 rounded-full bg-danger" aria-label={t('shell.switcher.elsewhere')} title={t('shell.switcher.elsewhere')} />}
            <ChevronDown className="size-3.5 shrink-0 text-faint" />
          </Pressable>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={6} className="w-(--radix-dropdown-menu-trigger-width) min-w-menu">
          <DropdownMenuLabel>{t('shell.projects')}</DropdownMenuLabel>
          {projects.map((p, i) => (
            <DropdownMenuItem
              key={p.path}
              onSelect={() => open(p)}
              title={underway.get(p.path) ? (underway.get(p.path)!.ready ? t('shell.toApply', { name: p.name }) : t('shell.underway', { name: p.name, step: underway.get(p.path)!.step })) : p.name}
              className={cn(p.path === current.path && 'bg-selected')}
            >
              <ProjectSquare project={p.path} name={p.name} size={18} radius="5px" plain className={cn(underway.has(p.path) && 'opacity-60')} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <Count n={waitingIn(p.path)} tone="alert" />
              {i < 9 && <Kbd className="shrink-0">⌘{i + 1}</Kbd>}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {/* The project's own: its foundation, its memory, the Finder, removing it. */}
          <DropdownMenuLabel>{current.name}</DropdownMenuLabel>
          {menu(current)}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onAdd}>
            <Plus />
            {t('shell.addProject')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
