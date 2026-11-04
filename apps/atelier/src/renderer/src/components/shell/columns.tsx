// A project's places and its menu, unfolded under its name in the sidebar (sidebar.tsx).
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { useState } from 'react'
import { cn } from 'cn'
import { BellFill, Chat, CheckCircleFill, ChevronDown, CircleDashedFill, FolderOpen, LayoutDashboard, PauseFill, PlayCircleFill, Plus, Rocket, Trash2, type LucideIcon } from '@/components/ui/icons'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { ChannelRow, useFolded } from '@/components/shell/rows'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { ChannelMenu } from '@/components/shell/channelMenu'
import type { Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, type Group, type Mission } from '@/lib/missions'
import { TONE_TEXT, type Tone } from '@/components/mission/parts'
import { SHOW_SAMPLE } from '@/components/mission/channel'
import type { Place } from '@/components/shell/place'

/**
 * A mission's state before its name (Theo, 2026-11-02): in the glyph and ink its tickets' groups use (mission/ticketList.tsx)
 * — waiting on you the bell, at work the play, still talked the dashed circle, at rest the pause, done the check —, its
 * word on hover.
 */
const MISSION_MARK: Record<Group, [LucideIcon, Tone]> = {
  waiting: [BellFill, 'attention'],
  working: [PlayCircleFill, 'active'],
  discussion: [CircleDashedFill, 'neutral'],
  paused: [PauseFill, 'neutral'],
  done: [CheckCircleFill, 'success'],
}

/** A project's places, as its column lists them and as the sidebar unfolds them under its name: the overview, its
 *  missions, its discussions. */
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
  const sorted = [...(missions ?? [])].sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const isChannel = (session: string): boolean => place.kind === 'channel' && place.session === session
  const open = (session: string) => () => go({ kind: 'channel', project: project.path, session })
  const gone = (session: string) => () => isChannel(session) && go({ kind: 'overview', project: project.path })
  const waitingMissions = sorted.reduce((n, m) => n + Math.max(waitingOn(m.session), groupOf(m) === 'waiting' ? 1 : 0), 0)
  return (
    <>
      <Entry icon={LayoutDashboard} name={t('shell.overview')} selected={place.kind === 'overview' && place.project === project.path} onClick={() => go({ kind: 'overview', project: project.path })} />
      <Branch
        id={`project.missions.${project.path}`}
        icon={Rocket}
        name={t('shell.group.missions')}
        waiting={waitingMissions}
        onAdd={onStart}
        addLabel={t('shell.newMission')}
        keep={(i) => isChannel(sorted[i]?.session ?? '') || sorted[i]?.status !== 'done'}
        rows={sorted.map((m) => {
          const group = groupOf(m)
          const [Icon, tone] = MISSION_MARK[group]
          return (
            <ChannelMenu key={m.id} project={project.path} session={m.session} kind="mission" name={m.title || t('shell.untitled')} onDeleted={gone(m.session)}>
              <ChannelRow
                // Its state in the glyph before it, at work included: no second dot at its end.
                mark={<Icon className={TONE_TEXT[tone]} aria-label={t(`missions.state.${group}`)} />}
                title={`${t(`missions.state.${group}`)} · ${m.title || t('shell.untitled')}`}
                name={m.title || t('shell.untitled')}
                selected={isChannel(m.session)}
                waiting={Math.max(waitingOn(m.session), group === 'waiting' ? 1 : 0)}
                muted={group === 'done' || group === 'paused'}
                onClick={open(m.session)}
                className={LEAF}
              />
            </ChannelMenu>
          )
        })}
        after={
          // A mission's channel on a mission of five tickets, one in each state: in development only.
          SHOW_SAMPLE && <ChannelRow name={t('missionChannel.sampleRow')} selected={place.kind === 'sample' && place.project === project.path} muted onClick={() => go({ kind: 'sample', project: project.path })} className={LEAF} />
        }
      />
      <Branch
        id={`project.discussions.${project.path}`}
        icon={Chat}
        name={t('shell.group.discussions')}
        waiting={talks.reduce((n, d) => n + waitingOn(d.session), 0)}
        onAdd={onStart}
        addLabel={t('shell.newDiscussion')}
        keep={(i) => isChannel(talks[i]?.session ?? '') || waitingOn(talks[i]?.session ?? '') > 0 || talks[i]?.state === 'working'}
        before={place.kind === 'new' && place.project === project.path && <ChannelRow name={t('shell.starting')} selected onClick={() => undefined} className={LEAF} />}
        rows={talks.map((d) => (
          <ChannelMenu key={d.session} project={project.path} session={d.session} kind="discussion" name={d.title || t('shell.untitled')} onDeleted={gone(d.session)}>
            <ChannelRow name={d.title || t('shell.untitled')} working={d.state === 'working'} selected={isChannel(d.session)} waiting={waitingOn(d.session)} onClick={open(d.session)} className={LEAF} />
          </ChannelMenu>
        ))}
      />
    </>
  )
}

/** A conversation's row under its branch: 28 px, as Linear's sidebar. */
const LEAF = 'h-7'
/** How many of a branch's conversations show before « N more »: the most recent, plus any that is open, asks or works. */
const SHOWN = 5

/** A project's place in the sidebar, under its name: its icon in the soft ink, its word, 28 px. */
function Entry({ icon: Icon, name, selected, onClick }: { icon: LucideIcon; name: string; selected: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <Pressable
      onClick={onClick}
      className={cn('flex h-7 w-full min-w-0 items-center gap-2 rounded-control px-2 text-left text-sm transition-colors duration-120', selected ? 'bg-selected text-strong' : 'text-subtle hover:bg-hover hover:text-default')}
    >
      <Icon className="size-4 shrink-0 text-muted" />
      <span className="truncate">{name}</span>
    </Pressable>
  )
}

/**
 * A project's missions or discussions, as Linear's team entries (Theo, 2026-11-04: « pas très clair le niveau de
 * hiérarchie de cette barre ») — a place among the others (its icon, its word, its '⌄' folding it), not a category's
 * grey title; its '+' under the pointer, the red count of what asks inside while folded. Its conversations stand one
 * step in, under its word: the few most recent, the rest behind « N more ».
 */
function Branch({
  id,
  icon: Icon,
  name,
  waiting,
  onAdd,
  addLabel,
  rows,
  keep,
  before,
  after,
}: {
  id: string
  icon: LucideIcon
  name: string
  waiting: number
  onAdd: () => void
  addLabel: string
  rows: React.ReactNode[]
  /** whether the row at that rank shows even past the first few: the one open, one that asks or works */
  keep: (i: number) => boolean
  before?: React.ReactNode
  after?: React.ReactNode
}): React.JSX.Element {
  const [folded, toggle] = useFolded(id)
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.filter((_, i) => i < SHOWN || keep(i))
  const hidden = rows.length - shown.length
  return (
    <div className="flex flex-col">
      <div className="group/branch relative">
        <Pressable
          onClick={toggle}
          aria-expanded={!folded}
          title={t('shell.fold', { name })}
          className="flex h-7 w-full min-w-0 items-center gap-2 rounded-control pr-8 pl-2 text-left text-sm text-subtle transition-colors duration-120 hover:bg-hover hover:text-default"
        >
          <Icon className="size-4 shrink-0 text-muted" />
          <span className="truncate">{name}</span>
          <ChevronDown className={cn('size-3 shrink-0 text-faint transition-transform duration-150', folded && '-rotate-90')} />
          {folded && <Count n={waiting} tone="alert" className="ml-auto" />}
        </Pressable>
        <Button variant="quiet" size="icon-xs" onClick={onAdd} title={addLabel} aria-label={addLabel} className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-hover/branch:opacity-100 focus-visible:opacity-100">
          <Plus />
        </Button>
      </div>
      {!folded && (
        <div className="flex flex-col gap-px pl-6">
          {before}
          {shown}
          {rows.length === 0 && !before && <p className="flex h-7 items-center px-2 text-sm text-faint">{t('shell.empty')}</p>}
          {(hidden > 0 || all) && (
            <Pressable onClick={() => setAll(!all)} className="flex h-7 items-center rounded-control px-2 text-left text-sm text-faint transition-colors duration-120 hover:bg-hover hover:text-muted">
              {all ? t('shell.showLess') : t('shell.showMore', { count: hidden })}
            </Pressable>
          )}
          {after}
        </div>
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
