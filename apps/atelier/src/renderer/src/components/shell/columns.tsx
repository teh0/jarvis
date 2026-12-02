// A project's places and its menu, unfolded under its name in the sidebar (sidebar.tsx).
import { useState } from 'react'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { PaneMap } from '@/components/shell/placeView'
import { cn } from 'cn'
import { FolderOpen, Plus, Trash2, type LucideIcon } from '@/components/ui/icons'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import type { Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, missionWaits, type Mission } from '@/lib/missions'
import { ChannelMenu } from '@/components/shell/channelMenu'
import { MISSION_MARK } from '@/components/shell/conversationList'
import { RailItem, Twin } from '@/components/shell/rows'
import { TONE_TEXT } from '@/components/mission/parts'
import type { Place } from '@/components/shell/place'
import { missionFacts, signOf, signWords } from '@/components/shell/sign'
import { SignMark } from '@/components/shell/signMark'
import { useTodos } from '@/components/shell/todoPage'

/**
 * A project's places, unfolded under its name in the sidebar, as Linear's team entries (Theo, 2026-11-04, « Linear
 * strict », after « pas très clair le niveau de hiérarchie » then « très cafouilli »): its overview, its missions, its
 * discussions, its « À faire », its design —, each its icon, its word, how many discussions at its right (red when one waits on you) — a mission's own under it —,
 * its '+' under the pointer; under Missions, the missions under way with their state's glyph; under Discussions, the latest
 * five, the others unfolded on a click. Done missions are listed on its page (conversationList.tsx). In the rail (the
 * sidebar folded, Theo 2026-11-10: gain width beside the browser), the same four places as icons alone, the missions'
 * and discussions' rows gone and what waits on you in them carried by their place's count. Each row wears its
 * conversation's sign, the same as its tab in the bar at the window's foot (signMark.tsx).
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
  unseen = () => false,
  rail = false,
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
  /** a conversation answered while you were elsewhere: its tab is lit (tabs.ts, `unseenIn`) */
  unseen?: (session: string) => boolean
  /** the sidebar folded into its rail of icons */
  rail?: boolean
}): React.JSX.Element {
  const open = (p: Place) => (e: React.MouseEvent): void => (e.metaKey ? goBeside(p) : go(p))
  // The number of the view showing a place of this project, when several views are on screen; 0 otherwise.
  const paneOf = (test: (p: Place) => boolean): number => (shown.length > 1 ? shown.findIndex((b) => 'project' in b && b.project === project.path && test(b)) + 1 : 0)
  const here = 'project' in place && place.project === project.path
  const live = [...(missions ?? [])].filter((m) => m.status !== 'done').sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const isOpen = (session: string): boolean => place.kind === 'channel' && place.session === session
  // A done mission open on screen shows under its place all the same, so the bar says where you are.
  const openDone = (missions ?? []).find((m) => m.status === 'done' && isOpen(m.session))
  // Its latest discussions under Discussions, the rest a click away (Theo, 2026-11-06: « afficher les 5 dernières et
  // si on veut en voir plus on déplie »); the one on screen shows all the same.
  const [allTalks, setAllTalks] = useState(false)
  const recent = [...talks].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const listed = rail ? [] : allTalks ? recent : recent.filter((d, i) => i < LATEST || isOpen(d.session))
  const waitsIn = (m: Mission): number => missionWaits(m, waitingOn)
  // Its « À faire » counts the lines still to do; its '+' opens the page on its field (Theo, 2026-12-02).
  const todos = (useTodos(project.path) ?? []).filter((x) => !x.done_at).length
  const addTodo = (): void => go({ kind: 'todos', project: project.path, add: Date.now() })
  if (rail)
    return (
      <>
        <PlaceEntry rail icon={PAGE_ICON.overview} name={t('shell.overview')} selected={here && place.kind === 'overview'} onClick={open({ kind: 'overview', project: project.path })} />
        <PlaceEntry
          rail
          icon={PAGE_ICON.missions}
          name={t('shell.group.missions')}
          waiting={live.reduce((n, m) => n + waitsIn(m), 0)}
          selected={here && ((place.kind === 'list' && place.of === 'missions') || place.kind === 'sample' || (place.kind === 'channel' && (missions ?? []).some((m) => m.session === place.session)))}
          onClick={open({ kind: 'list', project: project.path, of: 'missions' })}
        />
        <PlaceEntry
          rail
          icon={PAGE_ICON.discussions}
          name={t('shell.group.discussions')}
          waiting={talks.reduce((n, d) => n + waitingOn(d.session), 0)}
          selected={here && ((place.kind === 'list' && place.of === 'discussions') || place.kind === 'new' || (place.kind === 'channel' && talks.some((d) => d.session === place.session)))}
          onClick={open({ kind: 'list', project: project.path, of: 'discussions' })}
        />
        <PlaceEntry rail icon={PAGE_ICON.todos} name={t('shell.todos')} selected={here && place.kind === 'todos'} onClick={open({ kind: 'todos', project: project.path })} />
        <PlaceEntry rail icon={PAGE_ICON.design} name={t('shell.design')} selected={here && place.kind === 'design'} onClick={open({ kind: 'design', project: project.path })} />
      </>
    )
  return (
    <>
      <PlaceEntry icon={PAGE_ICON.overview} name={t('shell.overview')} selected={here && place.kind === 'overview'} shownCount={shown.length} pane={paneOf((b) => b.kind === 'overview')} onClick={open({ kind: 'overview', project: project.path })} />
      <PlaceEntry
        icon={PAGE_ICON.missions}
        name={t('shell.group.missions')}
        selected={here && ((place.kind === 'list' && place.of === 'missions') || place.kind === 'sample')}
        shownCount={shown.length} pane={paneOf((b) => b.kind === 'list' && b.of === 'missions')}
        onClick={open({ kind: 'list', project: project.path, of: 'missions' })}
      />
      {/* Its missions under way, one step in, each its state's glyph (Theo, 2026-11-04: « j'aimais bien les indications
          visuelles pour savoir où ça en est »); the done ones on the list's page, with the discussions. */}
      {live.length + (openDone ? 1 : 0) > 0 && (
        <div className="ml-4 flex flex-col gap-px border-l border-subtle pl-1.5">
          {[...live, ...(openDone ? [openDone] : [])].map((m) => {
            const group = groupOf(m)
            const [Icon, tone] = MISSION_MARK[group]
            const name = m.title || t('shell.untitled')
            // Its sign where it says more than its group's glyph: its ring at work or at rest, its check, a new answer.
            const sign = signOf({ waiting: waitsIn(m) > 0, working: false, unseen: unseen(m.session) && !isOpen(m.session), mission: missionFacts(m) })
            return (
              <ChannelMenu key={m.id} project={project.path} session={m.session} kind="mission" name={name} onDeleted={() => go({ kind: 'list', project: project.path, of: 'missions' })}>
                <Pressable
                  onClick={open({ kind: 'channel', project: project.path, session: m.session })}
                  aria-current={isOpen(m.session) ? 'page' : undefined}
                  title={`${(sign.kind !== 'waiting' && signWords(sign)) || t(`missions.state.${group}`)} · ${name}`}
                  className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', isOpen(m.session) ? 'bg-selected text-strong' : sign.kind === 'unseen' ? 'text-strong hover:bg-hover' : 'text-subtle hover:bg-hover hover:text-default')}
                >
                  {sign.kind === 'waiting' || sign.kind === 'none' ? <Icon className={cn('size-3.5 shrink-0', TONE_TEXT[tone])} aria-label={t(`missions.state.${group}`)} /> : <SignMark sign={sign} className="size-3.5" />}
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  {paneOf((b) => b.kind === 'channel' && b.session === m.session) > 0 && <PaneMap n={paneOf((b) => b.kind === 'channel' && b.session === m.session)} of={shown.length} active={isOpen(m.session)} />}
                  <Count key={waitsIn(m)} n={waitsIn(m)} tone="alert" className="sidebar-bump" />
                </Pressable>
              </ChannelMenu>
            )
          })}
        </div>
      )}
      <PlaceEntry
        icon={PAGE_ICON.discussions}
        name={t('shell.group.discussions')}
        count={talks.length}
        // Only for those not listed under it: one shown there carries its own (Theo, 2026-11-06: not twice).
        waiting={talks.filter((d) => !listed.includes(d)).reduce((n, d) => n + waitingOn(d.session), 0)}
        selected={here && ((place.kind === 'list' && place.of === 'discussions') || place.kind === 'new')}
        shownCount={shown.length} pane={paneOf((b) => (b.kind === 'list' && b.of === 'discussions') || (b.kind === 'channel' && !(missions ?? []).some((m) => m.session === b.session)))}
        onClick={open({ kind: 'list', project: project.path, of: 'discussions' })}
        onAdd={onStart}
        addLabel={t('shell.newDiscussion')}
      />
      {recent.length > 0 && (
        <div className="ml-4 flex flex-col gap-px border-l border-subtle pl-1.5">
          {listed.map((d) => {
            const name = d.title || t('shell.untitled')
            const n = paneOf((b) => b.kind === 'channel' && b.session === d.session)
            const waits = waitingOn(d.session)
            // At work, the ring that turns, as its tab (Theo, 2026-11-12: « un point qui montre si la conversation est en
            // cours de réflexion »); a new answer the accent dot, its name in the strong ink; what waits on you its count.
            const sign = signOf({ waiting: waits > 0, working: d.state === 'working', unseen: unseen(d.session) && !isOpen(d.session) })
            return (
              <ChannelMenu key={d.session} project={project.path} session={d.session} kind="discussion" name={name} onDeleted={() => go({ kind: 'list', project: project.path, of: 'discussions' })}>
                <Pressable
                  onClick={open({ kind: 'channel', project: project.path, session: d.session })}
                  aria-current={isOpen(d.session) ? 'page' : undefined}
                  title={[sign.kind !== 'waiting' && signWords(sign), name, d.twin].filter(Boolean).join(' · ')}
                  className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', isOpen(d.session) ? 'bg-selected text-strong' : sign.kind === 'unseen' ? 'text-strong hover:bg-hover' : 'text-subtle hover:bg-hover hover:text-default')}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {name}
                    <Twin of={d.twin} />
                  </span>
                  {n > 0 && <PaneMap n={n} of={shown.length} active={isOpen(d.session)} />}
                  <Count key={waits} n={waits} tone="alert" className="sidebar-bump" />
                  <SignMark sign={sign} className="mr-1 size-3.5" />
                </Pressable>
              </ChannelMenu>
            )
          })}
          {recent.length > LATEST && (
            <Pressable onClick={() => setAllTalks(!allTalks)} className="flex h-7 w-full items-center rounded-control px-2 text-left text-xs text-faint transition-colors duration-120 hover:bg-hover hover:text-default">
              {allTalks ? t('shell.lessTalks') : t('shell.moreTalks', { count: recent.length - listed.length })}
            </Pressable>
          )}
        </div>
      )}
      <PlaceEntry
        icon={PAGE_ICON.todos}
        name={t('shell.todos')}
        count={todos}
        selected={here && place.kind === 'todos'}
        shownCount={shown.length} pane={paneOf((b) => b.kind === 'todos')}
        onClick={open({ kind: 'todos', project: project.path })}
        onAdd={addTodo}
        addLabel={t('shell.newTodo')}
      />
      {/* Its design (Theo, 2026-11-05: « un Design dans le scope du projet »): the canvas of what `.jarvis/design/` holds. */}
      <PlaceEntry icon={PAGE_ICON.design} name={t('shell.design')} selected={here && place.kind === 'design'} shownCount={shown.length} pane={paneOf((b) => b.kind === 'design')} onClick={open({ kind: 'design', project: project.path })} />
    </>
  )
}

/** How many of a project's discussions show under its entry before « see the others ». */
const LATEST = 5

/** A project's place in the sidebar: its icon in the soft ink, its word, 28 px; at its right how many, red when something waits on you, its '+' in their stead under the pointer. */
function PlaceEntry({
  icon: Icon,
  name,
  count = 0,
  waiting = 0,
  selected,
  pane = 0,
  shownCount = 0,
  onClick,
  onAdd,
  addLabel,
  rail = false,
}: {
  icon: LucideIcon
  name: string
  count?: number
  waiting?: number
  selected: boolean
  /** the place of the view showing it among the `shownCount` on screen, when several are */
  pane?: number
  shownCount?: number
  onClick: (e: React.MouseEvent) => void
  onAdd?: () => void
  addLabel?: string
  /** in the sidebar's rail: its icon alone, its name in a tooltip */
  rail?: boolean
}): React.JSX.Element {
  if (rail) return <RailItem mark={<Icon className="size-4" />} label={name} selected={selected} waiting={waiting} onClick={onClick} />
  return (
    <div className="group/entry relative">
      <Pressable
        onClick={onClick}
        aria-current={selected ? 'page' : undefined}
        className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', selected ? 'bg-selected text-strong' : 'text-subtle hover:bg-hover hover:text-default')}
      >
        <Icon className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className={cn('flex shrink-0 items-center gap-2', onAdd && 'group-hover/entry:invisible')}>
          {pane > 0 && <PaneMap n={pane} of={shownCount} active={selected} />}
          {waiting > 0 ? (
            <Count key={waiting} n={waiting} tone="alert" className="sidebar-bump" />
          ) : (
            count > 0 && (
              <span key={count} className="sidebar-tick text-xs text-faint tabular-nums">
                {count}
              </span>
            )
          )}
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
