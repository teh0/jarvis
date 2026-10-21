import { useEffect, useState } from 'react'
import { Check, ListFilter, Plus, Trash2 } from '@/components/design/icons'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Shortcut } from '@/components/design/misc'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Button } from '@/components/ui/button'

export type PastDiscussion = Awaited<ReturnType<typeof window.atelier.discussions>>[number]

/** Where each discussion was last read: its last move seen on screen, per session. */
const SEEN = 'jarvis.discussions.seen'
const readSeen = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

/**
 * Beside a discussion, what it asks of you (Theo, 2026-10-21: « voir si une discussion est en train de travailler
 * ou a répondu »): at work, a blue square that beats; a question waiting, amber; an answer you haven't read, a
 * light square and its title brighter. Nothing when there's nothing to see.
 */
const MARK: Record<'working' | 'asks' | 'unread', { cell: string; label: string }> = {
  working: { cell: 'animate-pulse bg-etat-actif', label: t('discussions.working') },
  asks: { cell: 'bg-etat-attention', label: t('discussions.asks') },
  unread: { cell: 'bg-foreground/85', label: t('discussions.unread') },
}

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
  project,
  current,
  onOpen,
  onNew,
}: {
  projects: Project[]
  /** the project the rail is about: only its discussions, no filter */
  project: string | null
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
  // Read as it moves while it's on screen; one never met before counts as read, so only what moves from now on
  // calls you.
  const [seen, setSeen] = useState(readSeen)
  useEffect(() => {
    setSeen((s) => {
      const fresh = list.filter((d) => !(d.session in s) || (d.session === current && s[d.session] < d.updated_at))
      if (fresh.length === 0) return s
      const n = { ...s, ...Object.fromEntries(fresh.map((d) => [d.session, d.updated_at])) }
      try {
        localStorage.setItem(SEEN, JSON.stringify(n))
      } catch {
        /* private window: forgotten on reload */
      }
      return n
    })
  }, [list, current])
  const markOf = (d: PastDiscussion): keyof typeof MARK | null =>
    d.state || (d.session !== current && d.updated_at > (seen[d.session] ?? d.updated_at) ? 'unread' : null)
  // A discussion to delete, confirmed first like a ticket: it can't be brought back from Jarvis.
  const [doomed, setDoomed] = useState<PastDiscussion | null>(null)
  const confirmDelete = async (): Promise<void> => {
    if (!doomed) return
    await window.atelier.deleteDiscussion(doomed.project, doomed.session)
    setList((l) => l.filter((x) => x.session !== doomed.session))
    // The one on screen is gone: a fresh one takes its place.
    if (doomed.session === current) onNew(doomed.project)
    setDoomed(null)
  }
  const filtered = projects.find((p) => p.path === (project ?? filter)) ?? null
  const shown = list.filter((d) => !filtered || d.project === filtered.path)

  return (
    <SidebarGroup className="min-h-0 flex-1 px-2 py-1 group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className="h-7 gap-1 px-2 text-note">
        <span className="flex-1 truncate">{t('discussions.title')}</span>
        {!project && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className={cn('size-5 hover:bg-sidebar-accent', filtered && 'text-sidebar-foreground')}
              aria-label={t('discussions.filter')}
              title={t('discussions.filter')}
            >
              {filtered ? <ProjectIcon project={filtered.path} name={filtered.name} size={14} /> : <ListFilter className="size-3.5" />}
            </Button>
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
        </DropdownMenu>}
        <Button
          variant="ghost"
          size="icon-xs"
          className="size-5 hover:bg-sidebar-accent"
          onClick={() => onNew(filtered?.path ?? null)}
          aria-label={t('discussions.new')}
          title={t('discussions.new')}
        >
          <Plus className="size-3.5" />
        </Button>
      </SidebarGroupLabel>
      <SidebarGroupContent className="min-h-0 overflow-y-auto">
        <SidebarMenu className="gap-px">
          {shown.map((d) => {
            const p = projects.find((x) => x.path === d.project)
            const mark = markOf(d)
            return (
              <SidebarMenuItem key={d.session}>
                <SidebarMenuButton
                  isActive={d.session === current}
                  onClick={() => onOpen(d)}
                  title={`${d.title} · ${p?.name ?? ''}`}
                  className="h-9 gap-2.5 px-2.5 text-[14px] text-sidebar-foreground/90"
                >
                  {p && <ProjectIcon project={p.path} name={p.name} size={16} />}
                  <span className={cn('truncate', mark === 'unread' && 'font-medium text-sidebar-foreground')}>{d.title}</span>
                  {mark && <span className={cn('ml-auto size-1.5 shrink-0', MARK[mark].cell)} title={MARK[mark].label} aria-label={MARK[mark].label} />}
                </SidebarMenuButton>
                <SidebarMenuAction showOnHover onClick={() => setDoomed(d)} title={t('discussions.delete')} aria-label={t('discussions.delete')}>
                  <Trash2 />
                </SidebarMenuAction>
              </SidebarMenuItem>
            )
          })}
          {shown.length === 0 && <p className="px-2 py-1.5 text-note text-muted-foreground">{t('discussions.none')}</p>}
        </SidebarMenu>
      </SidebarGroupContent>

      <AlertDialog open={doomed !== null} onOpenChange={(o) => !o && setDoomed(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('discussions.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('discussions.deleteDescription', { title: doomed?.title ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-ui">
              {t('common.cancel')}
              <Shortcut keys="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            {/* Plain red: deleting destroys, it's the only red action. */}
            <AlertDialogAction variant="destructive" className="h-7 text-ui" onClick={() => void confirmDelete()}>
              {t('discussions.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarGroup>
  )
}
