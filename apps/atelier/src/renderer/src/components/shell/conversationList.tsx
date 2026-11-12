// A project's missions or discussions as a page, as Linear's issue list (Theo, 2026-11-04, the sidebar « Linear
// strict »: under a project, three places only; the conversations themselves listed here, not in the sidebar).
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { BellFill, Chat, CheckCircleFill, CircleDashedFill, PauseFill, PlayCircleFill, Plus, Rocket, type LucideIcon } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/pill'
import { RelativeTime } from '@/components/ui/misc'
import { StateDot } from '@/components/ui/state-dot'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/section-header'
import { ChannelMenu } from '@/components/shell/channelMenu'
import { Twin } from '@/components/shell/rows'
import type { Talk } from '@/components/shell/lists'
import type { Place } from '@/components/shell/place'
import type { Project } from '../../../../shared/types'
import { GROUPS, groupOf, type Group, type Mission } from '@/lib/missions'
import { TONE_TEXT, type Tone } from '@/components/mission/parts'
import { SHOW_SAMPLE } from '@/components/mission/channel'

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

/** The page: its breadcrumb and its '+', then the missions in their state's groups (a band each, as the tickets'), or the discussions, the latest first. */
export function ConversationList({
  of,
  project: { path: project, name: projectName },
  missions,
  talks,
  waitingOn,
  go,
}: {
  of: 'missions' | 'discussions'
  project: Project
  missions: Mission[] | null
  talks: Talk[]
  waitingOn: (session: string) => number
  go: (p: Place) => void
}): React.JSX.Element {
  const onOpen = (session: string): void => go({ kind: 'channel', project, session })
  const onStart = (): void => go({ kind: 'new', project, n: Date.now() })
  const onSample = (): void => go({ kind: 'sample', project })
  const isMissions = of === 'missions'
  const empty = isMissions ? (missions ?? []).length === 0 : talks.length === 0
  return (
    <>
      <PageHeader
        size="shell"
        mark={isMissions ? <Rocket /> : <Chat />}
        title={t(`shell.group.${of}`)}
        sub={projectName}
        // A mission is never made from here (Theo, 2026-11-05: « on part toujours d'une conversation et c'est le
        // @mission qui la transforme en mission »): only a discussion starts.
        right={
          isMissions ? undefined : (
            <Button size="sm" variant="secondary" onClick={onStart}>
              <Plus />
              {t('shell.newDiscussion')}
            </Button>
          )
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-space-md">
        {empty && missions !== null ? (
          <EmptyState className="pt-10">{isMissions ? t('shell.emptyMissions') : t('shell.empty')}</EmptyState>
        ) : isMissions ? (
          GROUPS.map((g) => {
            const list = (missions ?? []).filter((m) => groupOf(m) === g).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
            if (list.length === 0) return null
            const [Icon, tone] = MISSION_MARK[g]
            return (
              <section key={g} aria-label={t(`missions.state.${g}`)} className="flex flex-col">
                <h3 className="flex h-9 items-center gap-2 bg-surface-high px-4 text-sm font-medium text-default">
                  <Icon className={cn('size-3.5 shrink-0', TONE_TEXT[tone])} aria-hidden />
                  {t(`missions.state.${g}`)}
                  <span className="font-normal text-muted tabular-nums">{list.length}</span>
                </h3>
                {list.map((m) => (
                  <ChannelMenu key={m.id} project={project} session={m.session} kind="mission" name={m.title || t('shell.untitled')} onDeleted={() => undefined}>
                    <ConversationLine mark={<Icon className={cn('size-4', TONE_TEXT[tone])} aria-label={t(`missions.state.${g}`)} />} name={m.title || t('shell.untitled')} date={m.updated_at} waiting={Math.max(waitingOn(m.session), g === 'waiting' ? 1 : 0)} muted={g === 'done'} onClick={() => onOpen(m.session)} />
                  </ChannelMenu>
                ))}
              </section>
            )
          }).concat(SHOW_SAMPLE ? [<ConversationLine key="sample" name={t('missionChannel.sampleRow')} date="" waiting={0} muted onClick={onSample} />] : [])
        ) : (
          talks.map((d) => (
            <ChannelMenu key={d.session} project={project} session={d.session} kind="discussion" name={d.title || t('shell.untitled')} onDeleted={() => undefined}>
              <ConversationLine name={d.title || t('shell.untitled')} twin={d.twin} date={d.updated_at} waiting={waitingOn(d.session)} working={d.state === 'working'} onClick={() => onOpen(d.session)} />
            </ChannelMenu>
          ))
        )}
      </div>
    </>
  )
}

/** One conversation: one line of 40 px on a hairline, a mission's state glyph, its name, at its right what waits on you or the dot while I work, its age. */
function ConversationLine({ mark, name, twin, date, waiting, working = false, muted = false, onClick }: { mark?: React.ReactNode; name: string; twin?: string; date: string; waiting: number; working?: boolean; muted?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <Pressable onClick={onClick} title={name} className="flex h-10 w-full min-w-0 items-center gap-3 border-b border-subtle px-4 text-left transition-colors duration-120 hover:bg-hover">
      {mark}
      <span className={cn('min-w-0 flex-1 truncate text-sm', muted ? 'text-muted' : 'text-strong')}>
        {name}
        <Twin of={twin} />
      </span>
      {waiting > 0 ? <Count n={waiting} tone="alert" /> : working && <StateDot state="active" size="md" />}
      {date && <RelativeTime date={date} className="w-16 shrink-0 text-right text-xs whitespace-nowrap text-faint" />}
    </Pressable>
  )
}
