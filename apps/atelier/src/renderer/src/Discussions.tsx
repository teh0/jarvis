import { useEffect, useState } from 'react'
import { Check, ListFilter, Plus } from 'lucide-react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { ProjectIcon } from '@/components/design/projectIcon'

export type PastDiscussion = Awaited<ReturnType<typeof window.atelier.discussions>>[number]

const FILTER = 'atelier.discussions.filter'
const readFilter = (): string => {
  try {
    return localStorage.getItem(FILTER) ?? ''
  } catch {
    return ''
  }
}

/**
 * The discussions' history, in the rail under « Discussion » (the way Orca
 * keeps its sessions by the projects): newest first, each titled by Claude
 * Code itself, with its project's icon. A filter keeps one project's.
 */
export default function Discussions({
  projects,
  current,
  onOpen,
  onNew,
}: {
  projects: Project[]
  /** the session on screen, if the discussion page is open */
  current: string | null
  onOpen: (d: PastDiscussion) => void
  /** a fresh discussion, in the filtered project or the current one */
  onNew: (project: string | null) => void
}): React.JSX.Element {
  const [list, setList] = useState<PastDiscussion[]>([])
  const [filter, setFilter] = useState(readFilter)
  useEffect(() => {
    try {
      localStorage.setItem(FILTER, filter)
    } catch {
      /* private window: not remembered */
    }
  }, [filter])
  useEffect(() => {
    if (typeof window.atelier.discussions !== 'function') return
    const read = (): void => void window.atelier.discussions().then(setList)
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [])
  const filtered = projects.find((p) => p.path === filter) ?? null
  const shown = list.filter((d) => !filtered || d.project === filtered.path)

  return (
    <SidebarGroup className="min-h-0 flex-1 px-2 py-1 group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className="h-7 gap-1 px-2 text-note">
        <span className="flex-1 truncate">{filtered ? filtered.name : t('discussions.title')}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn('grid size-5 place-items-center rounded hover:bg-sidebar-accent', filtered && 'text-sidebar-foreground')}
              aria-label={t('discussions.filter')}
              title={t('discussions.filter')}
            >
              {filtered ? <ProjectIcon project={filtered.path} name={filtered.name} size={14} /> : <ListFilter className="size-3.5" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[200px]">
            <DropdownMenuItem onSelect={() => setFilter('')} className="gap-2 text-ui">
              <ListFilter className="size-3.5" />
              <span className="flex-1">{t('discussions.all')}</span>
              {!filtered && <Check className="size-3.5" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {projects.map((p) => (
              <DropdownMenuItem key={p.path} onSelect={() => setFilter(p.path)} className="gap-2 text-ui">
                <ProjectIcon project={p.path} name={p.name} size={16} />
                <span className="flex-1 truncate">{p.name}</span>
                {filtered?.path === p.path && <Check className="size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          className="grid size-5 place-items-center rounded hover:bg-sidebar-accent"
          onClick={() => onNew(filtered?.path ?? null)}
          aria-label={t('discussions.new')}
          title={t('discussions.new')}
        >
          <Plus className="size-3.5" />
        </button>
      </SidebarGroupLabel>
      <SidebarGroupContent className="min-h-0 overflow-y-auto">
        <SidebarMenu className="gap-px">
          {shown.map((d) => {
            const p = projects.find((x) => x.path === d.project)
            return (
              <SidebarMenuItem key={d.session}>
                <SidebarMenuButton
                  isActive={d.session === current}
                  onClick={() => onOpen(d)}
                  title={`${d.title} · ${p?.name ?? ''}`}
                  className="h-7 gap-2 px-2 text-ui text-sidebar-foreground/90"
                >
                  {p && <ProjectIcon project={p.path} name={p.name} size={14} />}
                  <span className="truncate">{d.title}</span>
                  {d.alive && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-etat-actif" aria-label={t('discussions.running')} />}
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
          {shown.length === 0 && <p className="px-2 py-1.5 text-note text-muted-foreground">{t('discussions.none')}</p>}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
