// A project's places and its menu, unfolded under its name in the sidebar (sidebar.tsx).
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { cn } from 'cn'
import { Chat, FolderOpen, LayoutDashboard, Plus, Rocket, Trash2, type LucideIcon } from '@/components/ui/icons'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import type { Talk } from '@/components/shell/lists'
import { groupOf, type Mission } from '@/lib/missions'
import type { Place } from '@/components/shell/place'

/**
 * A project's places, unfolded under its name in the sidebar, as Linear's team entries (Theo, 2026-11-04, « Linear
 * strict », after « pas très clair le niveau de hiérarchie » then « très cafouilli »): three only — its overview, its
 * missions, its discussions —, each its icon, its word, how many at its right (red when something in it waits on you),
 * its '+' under the pointer. The conversations themselves are listed on their page (conversationList.tsx), never here;
 * the place lit is the one the screen is in, a conversation's lighting its list.
 */
export function ProjectEntries({
  project,
  place,
  missions,
  talks,
  waitingOn,
  go,
  onStart,
}: {
  project: Project
  place: Place
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
  onStart: () => void
}): React.JSX.Element {
  const here = 'project' in place && place.project === project.path
  const inMissions = (missions ?? []).some((m) => place.kind === 'channel' && m.session === place.session)
  const live = (missions ?? []).filter((m) => m.status !== 'done')
  const missionsWaiting = (missions ?? []).reduce((n, m) => n + Math.max(waitingOn(m.session), groupOf(m) === 'waiting' ? 1 : 0), 0)
  return (
    <>
      <PlaceEntry icon={LayoutDashboard} name={t('shell.overview')} selected={here && place.kind === 'overview'} onClick={() => go({ kind: 'overview', project: project.path })} />
      <PlaceEntry
        icon={Rocket}
        name={t('shell.group.missions')}
        count={live.length}
        waiting={missionsWaiting}
        selected={here && ((place.kind === 'list' && place.of === 'missions') || inMissions || place.kind === 'sample')}
        onClick={() => go({ kind: 'list', project: project.path, of: 'missions' })}
        onAdd={onStart}
        addLabel={t('shell.newMission')}
      />
      <PlaceEntry
        icon={Chat}
        name={t('shell.group.discussions')}
        count={talks.length}
        waiting={talks.reduce((n, d) => n + waitingOn(d.session), 0)}
        selected={here && ((place.kind === 'list' && place.of === 'discussions') || place.kind === 'new' || (place.kind === 'channel' && !inMissions))}
        onClick={() => go({ kind: 'list', project: project.path, of: 'discussions' })}
        onAdd={onStart}
        addLabel={t('shell.newDiscussion')}
      />
    </>
  )
}

/** A project's place in the sidebar: its icon in the soft ink, its word, 28 px; at its right how many, red when something waits on you, its '+' in their stead under the pointer. */
function PlaceEntry({
  icon: Icon,
  name,
  count = 0,
  waiting = 0,
  selected,
  onClick,
  onAdd,
  addLabel,
}: {
  icon: LucideIcon
  name: string
  count?: number
  waiting?: number
  selected: boolean
  onClick: () => void
  onAdd?: () => void
  addLabel?: string
}): React.JSX.Element {
  return (
    <div className="group/entry relative">
      <Pressable
        onClick={onClick}
        className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', selected ? 'bg-selected text-strong' : 'text-subtle hover:bg-hover hover:text-default')}
      >
        <Icon className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className={cn('flex shrink-0 items-center', onAdd && 'group-hover/entry:invisible')}>
          {waiting > 0 ? <Count n={waiting} tone="alert" /> : count > 0 && <span className="text-xs text-faint tabular-nums">{count}</span>}
        </span>
      </Pressable>
      {onAdd && (
        <Button variant="quiet" size="icon-xs" onClick={onAdd} title={addLabel} aria-label={addLabel} className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100">
          <Plus />
        </Button>
      )}
    </div>
  )
}

/** A project's menu: its tools (foundation, memory, Figma…), then the Finder and 'Remove from Jarvis'. */
export function ProjectMenuItems({ project, go, onRemove }: { project: Project; go: (p: Place) => void; onRemove: () => void }): React.JSX.Element {
  return (
    <>
      {PROJECT_TOOLS.map((id) => (
        <DropdownMenuItem key={id} onSelect={() => go({ kind: 'tool', project: project.path, tool: id })}>
          <AppIcon app={id} />
          {t(`desktop.app.${id}`)}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
        <FolderOpen />
        {t('shell.reveal')}
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive" onSelect={onRemove}>
        <Trash2 />
        {t('shell.remove')}
      </DropdownMenuItem>
    </>
  )
}
