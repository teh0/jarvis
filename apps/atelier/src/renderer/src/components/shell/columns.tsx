// A project's places and its menu, unfolded under its name in the sidebar (sidebar.tsx).
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { cn } from 'cn'
import { Chat, Draw, FolderOpen, LayoutDashboard, Plus, Rocket, Trash2, type LucideIcon } from '@/components/ui/icons'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import type { Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, type Mission } from '@/lib/missions'
import { ChannelMenu } from '@/components/shell/channelMenu'
import { MISSION_MARK } from '@/components/shell/conversationList'
import { TONE_TEXT } from '@/components/mission/parts'
import type { Place } from '@/components/shell/place'

/**
 * A project's places, unfolded under its name in the sidebar, as Linear's team entries (Theo, 2026-11-04, « Linear
 * strict », after « pas très clair le niveau de hiérarchie » then « très cafouilli »): three only — its overview, its
 * missions, its discussions —, each its icon, its word, how many discussions at its right (red when one waits on you) — a mission's own under it —,
 * its '+' under the pointer; under Missions, the missions under way with their state's glyph. The rest — done missions,
 * discussions — is listed on its page (conversationList.tsx); a discussion open lights Discussions.
 */
export function ProjectEntries({
  project,
  place,
  missions,
  talks,
  waitingOn,
  go,
  shown,
  goBeside,
  onStart,
}: {
  project: Project
  place: Place
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
  /** the views on screen, in their order: when there are several, each entry shown gets its view's number */
  shown: Place[]
  /** ⌘-click: the place opens beside the main view instead (Theo, 2026-11-05: « pouvoir split plusieurs views ») */
  goBeside: (p: Place) => void
  onStart: () => void
}): React.JSX.Element {
  const open = (p: Place) => (e: React.MouseEvent): void => (e.metaKey ? goBeside(p) : go(p))
  // The number of the view showing a place of this project, when several views are on screen; 0 otherwise.
  const paneOf = (test: (p: Place) => boolean): number => (shown.length > 1 ? shown.findIndex((b) => 'project' in b && b.project === project.path && test(b)) + 1 : 0)
  const here = 'project' in place && place.project === project.path
  const inMissions = (missions ?? []).some((m) => place.kind === 'channel' && m.session === place.session)
  const live = [...(missions ?? [])].filter((m) => m.status !== 'done').sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const isOpen = (session: string): boolean => place.kind === 'channel' && place.session === session
  // A done mission open on screen shows under its place all the same, so the bar says where you are.
  const openDone = (missions ?? []).find((m) => m.status === 'done' && isOpen(m.session))
  return (
    <>
      <PlaceEntry icon={LayoutDashboard} name={t('shell.overview')} selected={here && place.kind === 'overview'} pane={paneOf((b) => b.kind === 'overview')} onClick={open({ kind: 'overview', project: project.path })} />
      <PlaceEntry
        icon={Rocket}
        name={t('shell.group.missions')}
        selected={here && ((place.kind === 'list' && place.of === 'missions') || place.kind === 'sample')}
        pane={paneOf((b) => b.kind === 'list' && b.of === 'missions')}
        onClick={open({ kind: 'list', project: project.path, of: 'missions' })}
        onAdd={onStart}
        addLabel={t('shell.newMission')}
      />
      {/* Its missions under way, one step in, each its state's glyph (Theo, 2026-11-04: « j'aimais bien les indications
          visuelles pour savoir où ça en est »); the done ones on the list's page, with the discussions. */}
      {live.length + (openDone ? 1 : 0) > 0 && (
        <div className="ml-4 flex flex-col gap-px border-l border-subtle pl-1.5">
          {[...live, ...(openDone ? [openDone] : [])].map((m) => {
            const group = groupOf(m)
            const [Icon, tone] = MISSION_MARK[group]
            const name = m.title || t('shell.untitled')
            return (
              <ChannelMenu key={m.id} project={project.path} session={m.session} kind="mission" name={name} onDeleted={() => go({ kind: 'list', project: project.path, of: 'missions' })}>
                <Pressable
                  onClick={open({ kind: 'channel', project: project.path, session: m.session })}
                  title={`${t(`missions.state.${group}`)} · ${name}`}
                  className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', isOpen(m.session) ? 'bg-selected text-strong' : paneOf((b) => b.kind === 'channel' && b.session === m.session) ? 'text-default hover:bg-hover' : 'text-subtle hover:bg-hover hover:text-default')}
                >
                  <Icon className={cn('size-3.5 shrink-0', TONE_TEXT[tone])} aria-label={t(`missions.state.${group}`)} />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <PaneNumber n={paneOf((b) => b.kind === 'channel' && b.session === m.session)} active={isOpen(m.session)} />
                  <Count n={Math.max(waitingOn(m.session), group === 'waiting' ? 1 : 0)} tone="alert" />
                </Pressable>
              </ChannelMenu>
            )
          })}
        </div>
      )}
      <PlaceEntry
        icon={Chat}
        name={t('shell.group.discussions')}
        count={talks.length}
        waiting={talks.reduce((n, d) => n + waitingOn(d.session), 0)}
        selected={here && ((place.kind === 'list' && place.of === 'discussions') || place.kind === 'new' || (place.kind === 'channel' && !inMissions))}
        pane={paneOf((b) => (b.kind === 'list' && b.of === 'discussions') || (b.kind === 'channel' && !(missions ?? []).some((m) => m.session === b.session)))}
        onClick={open({ kind: 'list', project: project.path, of: 'discussions' })}
        onAdd={onStart}
        addLabel={t('shell.newDiscussion')}
      />
      {/* Its design (Theo, 2026-11-05: « un Design dans le scope du projet »): the design tool on its file. */}
      <PlaceEntry icon={Draw} name={t('shell.design')} selected={here && place.kind === 'design'} pane={paneOf((b) => b.kind === 'design')} onClick={open({ kind: 'design', project: project.path })} />
    </>
  )
}

/** The number of the view an entry is shown in, as its view's head carries it. */
function PaneNumber({ n, active }: { n: number; active: boolean }): React.JSX.Element | null {
  if (!n) return null
  return (
    <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-sm font-mono text-xs tabular-nums', active ? 'bg-accent text-on-accent' : 'bg-hover text-muted')} aria-label={t('shell.beside.shown', { n })}>
      {n}
    </span>
  )
}

/** A project's place in the sidebar: its icon in the soft ink, its word, 28 px; at its right how many, red when something waits on you, its '+' in their stead under the pointer. */
function PlaceEntry({
  icon: Icon,
  name,
  count = 0,
  waiting = 0,
  selected,
  pane = 0,
  onClick,
  onAdd,
  addLabel,
}: {
  icon: LucideIcon
  name: string
  count?: number
  waiting?: number
  selected: boolean
  /** the number of the view showing it, when several are on screen */
  pane?: number
  onClick: (e: React.MouseEvent) => void
  onAdd?: () => void
  addLabel?: string
}): React.JSX.Element {
  return (
    <div className="group/entry relative">
      <Pressable
        onClick={onClick}
        className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', selected ? 'bg-selected text-strong' : pane ? 'text-default hover:bg-hover' : 'text-subtle hover:bg-hover hover:text-default')}
      >
        <Icon className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <PaneNumber n={pane} active={selected} />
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
