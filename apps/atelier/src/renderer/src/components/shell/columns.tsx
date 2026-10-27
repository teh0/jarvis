// The shell's side column: Home's, or a project's.
import { useState } from 'react'
import type { HomeData } from '../../../../shared/home'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { PROJECT_TOOLS } from '@/lib/navigation'
import { ProjectSquare } from '@/components/project/projectSquare'
import { AppIcon } from '@/components/shell/appIcon'
import { Chat, ChevronDown, FolderOpen, LayoutDashboard, Rocket, Search, Trash2 } from '@/components/ui/icons'
import { Shortcut } from '@/components/ui/kbd'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Category, ChannelRow, MissionMark, TalkMark } from '@/components/shell/rows'
import { sampleMission } from '@/components/mission/missionSample'
import { homeGroups, type HomeChannel, type Talk } from '@/components/shell/lists'
import { GROUPS, groupOf, type Mission } from '@/lib/missions'
import { SHOW_SAMPLE } from '@/components/mission/channel'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import type { Place } from '@/components/shell/place'

/**
 * Home's column: the search on its well (the ⌘K), then the discussions and missions of every project by state —
 * what waits on you, what I am doing, the rest lately —, each row on two lines as Discord's direct messages: its
 * project's square, its title, then what it is (a mission, a discussion) and of which project.
 */
export function HomeColumn({ home, talks, place, onSearch, onOpen }: { home: HomeData | null; talks: Talk[]; place: Place; onSearch: () => void; onOpen: (project: string, session: string) => void }): React.JSX.Element {
  const groups = homeGroups(home, talks)
  const row = (s: HomeChannel): React.JSX.Element => (
    <ChannelRow
      key={s.key}
      mark={<ProjectSquare project={s.project} name={s.projectName} size={32} radius="var(--radius-control)" plain />}
      name={s.title || t('shell.untitled')}
      sub={
        <>
          {s.kind === 'mission' ? <Rocket /> : <Chat />}
          <span className="truncate">{t(s.kind === 'mission' ? 'shell.kind.mission' : 'shell.kind.discussion', { project: s.projectName })}</span>
        </>
      }
      title={`${s.title || t('shell.untitled')} · ${s.projectName}`}
      selected={place.kind === 'channel' && place.session === s.session}
      waiting={s.waiting}
      working={s.working}
      onClick={() => onOpen(s.project, s.session)}
    />
  )
  return (
    <>
      <header className="flex h-12 shrink-0 items-center border-b border-subtle px-2.5">
        <Pressable onClick={onSearch} className="flex h-8 w-full min-w-0 items-center gap-2 rounded-control bg-base-lowest px-2.5 text-left text-small text-muted transition-colors duration-120 hover:text-default">
          <Search className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('shell.search')}</span>
          <Shortcut keys="⌘K" />
        </Pressable>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[76px]">
        {groups.waiting.length > 0 && (
          <Category id="home.waiting" name={t('shell.group.waiting')}>
            {groups.waiting.map(row)}
          </Category>
        )}
        {groups.running.length > 0 && (
          <Category id="home.running" name={t('shell.group.running')}>
            {groups.running.map(row)}
          </Category>
        )}
        <Category id="home.recent" name={t('shell.group.recent')}>
          {groups.recent.length > 0 ? groups.recent.map(row) : <EmptyState inline className="px-2">{t('shell.empty')}</EmptyState>}
        </Category>
      </div>
    </>
  )
}

/** A mission's ring: its tickets shipped out of all, in its group's colour. */
function ringOf(m: Mission): { shipped: number; total: number; state: 'waiting' | 'working' | 'done' | 'idle' } {
  const group = groupOf(m)
  return { shipped: m.tickets.filter((x) => x.status === 'shipped').length, total: m.tickets.length, state: group === 'waiting' || group === 'working' || group === 'done' ? group : 'idle' }
}

/**
 * A project's column: its name as the head, a click opens its menu — foundation, memory, Figma, secrets, MCP, then
 * the Finder and 'Remove from Jarvis' —; the 'overview' entry first and a rule, then its discussions (a bubble each) and its
 * missions (a ring each, tickets shipped out of all), each category with its '+'. A mission's rows go as the project window listed them: what waits on you first, the done
 * ones last and fainter.
 */
export function ProjectColumn({
  project,
  place,
  missions,
  talks,
  waitingOn,
  go,
  onStart,
  onRemove,
}: {
  project: Project
  place: Place
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
  onStart: () => void
  onRemove: () => void
}): React.JSX.Element {
  const sorted = [...(missions ?? [])].sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  const [sampleRing] = useState(() => ringOf({ ...sampleMission().mission, state: '' }))
  const isChannel = (session: string): boolean => place.kind === 'channel' && place.session === session
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Pressable
            title={t('shell.projectMenu', { name: project.name })}
            className="flex h-12 shrink-0 items-center gap-2 border-b border-subtle px-4 text-left transition-colors duration-120 outline-none hover:bg-hover data-[state=open]:bg-hover"
          >
            <span className="min-w-0 flex-1 truncate text-heading font-semibold text-strong">{project.name}</span>
            <ChevronDown className="size-4 shrink-0 text-muted" />
          </Pressable>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={6} className="w-[232px] rounded-control">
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
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-[76px]">
        <ChannelRow mark={<LayoutDashboard />} name={t('shell.overview')} selected={place.kind === 'overview'} onClick={() => go({ kind: 'overview', project: project.path })} />
        <hr className="mx-2 mt-3 border-subtle" />
        <Category id="project.discussions" name={t('shell.group.discussions')} onAdd={onStart} addLabel={t('shell.newDiscussion')}>
          {place.kind === 'new' && <ChannelRow mark={<TalkMark working={false} />} name={t('shell.starting')} selected onClick={() => undefined} />}
          {talks.map((d) => (
            <ChannelRow key={d.session} mark={<TalkMark working={d.state === 'working'} />} name={d.title || t('shell.untitled')} selected={isChannel(d.session)} waiting={waitingOn(d.session)} onClick={() => go({ kind: 'channel', project: project.path, session: d.session })} />
          ))}
          {talks.length === 0 && place.kind !== 'new' && <EmptyState inline className="px-2">{t('shell.empty')}</EmptyState>}
        </Category>
        <Category id="project.missions" name={t('shell.group.missions')} onAdd={onStart} addLabel={t('shell.newMission')}>
          {sorted.map((m) => {
            const group = groupOf(m)
            return (
              <ChannelRow
                key={m.id}
                mark={<MissionMark {...ringOf(m)} />}
                name={m.title || t('shell.untitled')}
                selected={isChannel(m.session)}
                waiting={Math.max(waitingOn(m.session), group === 'waiting' ? 1 : 0)}
                muted={group === 'done' || group === 'paused'}
                onClick={() => go({ kind: 'channel', project: project.path, session: m.session })}
              />
            )
          })}
          {missions && missions.length === 0 && <EmptyState inline className="px-2">{t('shell.empty')}</EmptyState>}
          {/* A mission's channel on a mission of five tickets, one in each state: in development only. */}
          {SHOW_SAMPLE && <ChannelRow mark={<MissionMark {...sampleRing} />} name={t('missionChannel.sampleRow')} selected={place.kind === 'sample'} muted onClick={() => go({ kind: 'sample', project: project.path })} />}
        </Category>
      </div>
    </>
  )
}
