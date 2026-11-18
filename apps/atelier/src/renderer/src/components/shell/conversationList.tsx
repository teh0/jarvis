// A project's missions or discussions as a page, as Linear's issue list (Theo, 2026-11-04, the sidebar « Linear
// strict »: under a project, three places only; the conversations themselves listed here, not in the sidebar), drawn
// by one template (listPage.tsx, 2026-11-12): grouped, filtered, each row saying where it stands and what it is about.
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { BellFill, CheckCircleFill, CircleDashedFill, PauseFill, Pencil, PlayCircleFill, Plus, type LucideIcon } from '@/components/ui/icons'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { StateLabel, type StateName } from '@/components/ui/state'
import { ProgressRing } from '@/components/ui/progress'
import { EmptyState } from '@/components/ui/empty-state'
import { ChannelMenu, RenameDialog } from '@/components/shell/channelMenu'
import { ListGroup, ListPage, ListRow } from '@/components/shell/listPage'
import { byPeriod, matchesFilter, type Talk } from '@/components/shell/lists'
import type { Place } from '@/components/shell/place'
import type { Project } from '../../../../shared/types'
import { GROUPS, groupOf, missionDetail, missionWaits, shippedOf, type Group, type Mission } from '@/lib/missions'
import type { Tone } from '@/components/mission/parts'
import { SHOW_SAMPLE } from '@/components/mission/channel'
import { MissionCard } from '@/components/shell/missionCard'

/**
 * A mission's state (Theo, 2026-11-02): in the glyph and ink its tickets' groups use (mission/ticketList.tsx) — waiting
 * on you the bell, at work the play, still talked the dashed circle, at rest the pause, done the check.
 */
export const MISSION_MARK: Record<Group, [LucideIcon, Tone]> = {
  waiting: [BellFill, 'attention'],
  working: [PlayCircleFill, 'active'],
  discussion: [CircleDashedFill, 'neutral'],
  paused: [PauseFill, 'neutral'],
  done: [CheckCircleFill, 'success'],
}

type Props = {
  of: 'missions' | 'discussions'
  project: Project
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
}

/** The page: the missions under way then those done, or the discussions by when they last moved. */
export function ConversationList(props: Props): React.JSX.Element {
  return props.of === 'missions' ? <MissionList {...props} /> : <TalkList {...props} />
}

/** « Nouvelle discussion », the one gesture of either page: a mission too is born of a discussion. */
function NewDiscussion({ onStart, primary = false }: { onStart: () => void; primary?: boolean }): React.JSX.Element {
  return (
    <Button size="sm" variant={primary ? 'primary' : 'secondary'} onClick={onStart}>
      <Plus />
      {t('shell.newDiscussion')}
    </Button>
  )
}

/** A discussion's state at its row's head: at work the one mark that lives, waiting on you in amber, else quiet. */
export const talkState = (d: Talk, waiting: boolean): StateName => (waiting ? 'waitingOnYou' : d.state === 'working' ? 'active' : 'pending')

function TalkList({ project: { path: project, name }, talks, waitingOn, go }: Props): React.JSX.Element {
  const [filter, setFilter] = useState('')
  const [renaming, setRenaming] = useState<Talk | null>(null)
  const onStart = (): void => go({ kind: 'new', project, n: Date.now() })
  const shown = talks.filter((d) => matchesFilter(filter, d.title, d.excerpt))
  return (
    <ListPage
      mark={<PAGE_ICON.discussions />}
      title={t('shell.group.discussions')}
      project={name}
      count={talks.length}
      filter={filter}
      onFilter={setFilter}
      action={talks.length > 0 && <NewDiscussion onStart={onStart} />}
    >
      {talks.length === 0 ? (
        <EmptyState art="talk" action={<NewDiscussion onStart={onStart} primary />}>
          {t('lists.emptyDiscussions')}
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState inline className="mt-space-sm">
          {t('lists.noMatch', { query: filter.trim() })}
        </EmptyState>
      ) : (
        byPeriod(shown, (d) => d.updated_at).map((g) => (
          <ListGroup key={g.period} label={t(`lists.period.${g.period}`)} count={g.items.length}>
            {g.items.map((d) => {
              const waiting = waitingOn(d.session) > 0
              return (
                <ChannelMenu key={d.session} project={project} session={d.session} kind="discussion" name={d.title} onDeleted={() => undefined}>
                  <ListRow
                    mark={<StateLabel state={talkState(d, waiting)} showWord={false} />}
                    title={d.title}
                    twin={d.twin}
                    sub={d.excerpt}
                    trailing={waiting && <Pill tone="attention" size="sm">{t('shell.group.waiting')}</Pill>}
                    date={d.updated_at}
                    actions={
                      <Button variant="quiet" size="icon-md" type="button" onClick={() => setRenaming(d)} title={t('channelMenu.rename.action')} aria-label={t('channelMenu.rename.action')}>
                        <Pencil />
                      </Button>
                    }
                    onClick={() => go({ kind: 'channel', project, session: d.session })}
                  />
                </ChannelMenu>
              )
            })}
          </ListGroup>
        ))
      )}
      {renaming && <RenameDialog project={project} session={renaming.session} name={renaming.title} onClose={() => setRenaming(null)} />}
    </ListPage>
  )
}

/** Under way, what asks of you first, then what moves, what is talked, what rests; each the latest first. */
const byState = (a: Mission, b: Mission): number => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at)

function MissionList({ project: { path: project, name }, missions, waitingOn, go }: Props): React.JSX.Element {
  const [filter, setFilter] = useState('')
  const all = missions ?? []
  const shown = all.filter((m) => matchesFilter(filter, m.title, missionDetail(m, groupOf(m))))
  const groups = [
    { key: 'running' as const, items: shown.filter((m) => groupOf(m) !== 'done').sort(byState) },
    { key: 'done' as const, items: shown.filter((m) => groupOf(m) === 'done').sort(byState) },
  ].filter((g) => g.items.length > 0)
  return (
    <ListPage mark={<PAGE_ICON.missions />} title={t('shell.group.missions')} project={name} count={all.length} filter={filter} onFilter={setFilter}>
      {missions === null ? null : all.length === 0 ? (
        // A mission is never made from here (Theo, 2026-11-05: « on part toujours d'une conversation et c'est le
        // @mission qui la transforme en mission »): only a discussion starts.
        <EmptyState art="tickets" action={<NewDiscussion onStart={() => go({ kind: 'new', project, n: Date.now() })} primary />}>
          {t('shell.emptyMissions')}
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState inline className="mt-space-sm">
          {t('lists.noMatch', { query: filter.trim() })}
        </EmptyState>
      ) : (
        groups.map((g) => (
          <ListGroup key={g.key} label={t(`lists.missions.${g.key}`)} count={g.items.length}>
            {g.key === 'running' ? (
              // Under way, a living card each (missionCard.tsx); done, the quiet rows.
              <div className="@container">
                <div className="grid grid-cols-1 gap-3 px-1 pt-1 pb-2 @2xl:grid-cols-2 @5xl:grid-cols-3">
                  {g.items.map((m) => (
                    <ChannelMenu key={m.id} project={project} session={m.session} kind="mission" name={m.title || t('shell.untitled')} onDeleted={() => undefined}>
                      <MissionCard mission={m} group={missionWaits(m, waitingOn) > 0 ? 'waiting' : groupOf(m)} onClick={() => go({ kind: 'channel', project, session: m.session })} />
                    </ChannelMenu>
                  ))}
                </div>
              </div>
            ) : (
              g.items.map((m) => (
                <ChannelMenu key={m.id} project={project} session={m.session} kind="mission" name={m.title || t('shell.untitled')} onDeleted={() => undefined}>
                  <MissionLine mission={m} waiting={missionWaits(m, waitingOn) > 0} onClick={() => go({ kind: 'channel', project, session: m.session })} />
                </ChannelMenu>
              ))
            )}
          </ListGroup>
        ))
      )}
      {SHOW_SAMPLE && missions !== null && !filter && <ListRow mark={<ProgressRing value={0} total={5} />} title={t('missionChannel.sampleRow')} muted onClick={() => go({ kind: 'sample', project })} />}
    </ListPage>
  )
}

/**
 * A mission: its tickets shipped in a ring, its title, what it is on, its state in a word — amber when it waits on you —,
 * its age. `appear`: its ring fills itself in as it comes (a scene's block).
 */
export function MissionLine({ mission: m, waiting, appear = false, onClick }: { mission: Mission; waiting: boolean; appear?: boolean; onClick: () => void }): React.JSX.Element {
  const group: Group = waiting ? 'waiting' : groupOf(m)
  const { shipped, total } = shippedOf(m)
  return (
    <ListRow
      mark={<ProgressRing appear={appear} value={shipped} total={total} tone={group === 'working' ? 'active' : 'default'} label={t('shell.recap.mission.progress', { shipped, total })} />}
      title={m.title || t('shell.untitled')}
      detail={missionDetail(m, group)}
      trailing={
        group !== 'done' && (
          <Pill tone={group === 'waiting' ? 'attention' : 'neutral'} size="sm">
            {t(`missions.state.${group}`)}
          </Pill>
        )
      }
      date={m.updated_at}
      muted={group === 'done'}
      onClick={onClick}
    />
  )
}
