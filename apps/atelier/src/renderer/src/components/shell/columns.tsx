// A project's places and its menu, unfolded under its name in the sidebar (sidebar.tsx).
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { AppIcon } from '@/components/shell/appIcon'
import { BellFill, CheckCircleFill, CircleDashedFill, FolderOpen, LayoutDashboard, PauseFill, PlayCircleFill, Trash2, type LucideIcon } from '@/components/ui/icons'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Category, ChannelRow } from '@/components/shell/rows'
import { ChannelMenu } from '@/components/shell/channelMenu'
import type { Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, type Group, type Mission } from '@/lib/missions'
import { TONE_TEXT, type Tone } from '@/components/mission/parts'
import { SHOW_SAMPLE } from '@/components/mission/channel'
import { EmptyState } from '@/components/ui/empty-state'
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
  return (
    <>
      <ChannelRow mark={<LayoutDashboard />} name={t('shell.overview')} selected={place.kind === 'overview' && place.project === project.path} onClick={() => go({ kind: 'overview', project: project.path })} />
      <Category compact id="project.missions" name={t('shell.group.missions')} onAdd={onStart} addLabel={t('shell.newMission')}>
        {sorted.map((m) => {
          const group = groupOf(m)
          const [Icon, tone] = MISSION_MARK[group]
          return (
            <ChannelMenu key={m.id} project={project.path} session={m.session} kind="mission" name={m.title || t('shell.untitled')} onDeleted={() => isChannel(m.session) && go({ kind: 'overview', project: project.path })}>
              <ChannelRow
                // Its state in the glyph before it, at work included: no second dot at its end.
                mark={<Icon className={TONE_TEXT[tone]} aria-label={t(`missions.state.${group}`)} />}
                title={`${t(`missions.state.${group}`)} · ${m.title || t('shell.untitled')}`}
                name={m.title || t('shell.untitled')}
                selected={isChannel(m.session)}
                waiting={Math.max(waitingOn(m.session), group === 'waiting' ? 1 : 0)}
                muted={group === 'done' || group === 'paused'}
                onClick={() => go({ kind: 'channel', project: project.path, session: m.session })}
              />
            </ChannelMenu>
          )
        })}
        {missions && missions.length === 0 && <EmptyState inline className="px-2">{t('shell.empty')}</EmptyState>}
        {/* A mission's channel on a mission of five tickets, one in each state: in development only. */}
        {SHOW_SAMPLE && <ChannelRow name={t('missionChannel.sampleRow')} selected={place.kind === 'sample' && place.project === project.path} muted onClick={() => go({ kind: 'sample', project: project.path })} />}
      </Category>
      <Category compact id="project.discussions" name={t('shell.group.discussions')} onAdd={onStart} addLabel={t('shell.newDiscussion')}>
        {place.kind === 'new' && place.project === project.path && <ChannelRow name={t('shell.starting')} selected onClick={() => undefined} />}
        {talks.map((d) => (
          <ChannelMenu key={d.session} project={project.path} session={d.session} kind="discussion" name={d.title || t('shell.untitled')} onDeleted={() => isChannel(d.session) && go({ kind: 'overview', project: project.path })}>
            <ChannelRow name={d.title || t('shell.untitled')} working={d.state === 'working'} selected={isChannel(d.session)} waiting={waitingOn(d.session)} onClick={() => go({ kind: 'channel', project: project.path, session: d.session })} />
          </ChannelMenu>
        ))}
        {talks.length === 0 && place.kind !== 'new' && <EmptyState inline className="px-2">{t('shell.empty')}</EmptyState>}
      </Category>
    </>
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
