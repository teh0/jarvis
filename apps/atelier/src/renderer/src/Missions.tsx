import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../shared/entities'
import { missionLead } from './MissionDashboard'
import { Inline } from './AskView'
import type { DiscussionState } from '../../shared/discussion'
import type { Project } from '../../shared/types'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Plus } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { JarvisMark } from '@/components/design/jarvisMark'
import { StateIcon, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'

export type Mission = MissionView & { state: DiscussionState }

export type Group = 'waiting' | 'working' | 'discussion' | 'done'
const GROUPS: { key: Group; state: StateName }[] = [
  { key: 'waiting', state: 'waitingOnYou' },
  { key: 'working', state: 'active' },
  { key: 'discussion', state: 'pending' },
  { key: 'done', state: 'done' },
]

/** Where a mission sits on the page: what it asks of you first, then what moves, then what is still talked, then what is done. */
export function groupOf(m: Mission): Group {
  if (m.state === 'asks' || m.tickets.some((x) => x.status === 'waiting')) return 'waiting'
  if (m.status === 'done') return 'done'
  if (m.state === 'working' || m.status === 'running') return 'working'
  return 'discussion'
}

/**
 * A project's missions, each on its track (Theo, 2026-10-23: « la page qui liste les missions, celle qui a le plus de
 * potentiel pour faire naître une intention design »). Jarvis's mark is a glider: a shape that travels. So is a
 * mission, from the talk to production: each one a line, its tickets a track of squares — shipped full, at work in the
 * active tone, waiting on you in amber, to come drawn —, its title, and what happens now. Grouped by what they ask of
 * you: waiting, at work, in discussion, done.
 */
export default function Missions({
  project,
  onOpen,
  onStart,
}: {
  project: Project
  onOpen: (session: string) => void
  onStart: () => void
}): React.JSX.Element {
  const [missions, setMissions] = useState<Mission[] | null>(null)
  useEffect(() => {
    setMissions(null)
    const read = (): void => void window.atelier.mission.list(project.path).then(setMissions).catch(() => undefined)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [project.path])

  const list = missions ?? []
  return (
    <div className="flex h-full flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]">
        <span className="px-1 text-page font-medium">{t('missions.title')}</span>
        <span className="font-mono text-note text-muted-foreground tabular-nums">{list.length}</span>
        <span className="flex-1" />
        <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={onStart}>
          <Plus className="size-3.5" />
          {t('missions.start')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {missions && list.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <JarvisMark size={40} className="text-foreground" />
            <p className="max-w-sm text-ui text-muted-foreground">{t('missions.empty')}</p>
            <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={onStart}>
              <Plus className="size-3.5" />
              {t('missions.start')}
            </Button>
          </div>
        )}
        {GROUPS.map(({ key, state }) => {
          const here = list.filter((m) => groupOf(m) === key)
          if (here.length === 0) return null
          return (
            <section key={key}>
              <h2 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-6 text-note font-medium">
                <StateIcon state={state} />
                <span>{t(`missions.group.${key}`)}</span>
                <span className="font-mono text-muted-foreground tabular-nums">{here.length}</span>
              </h2>
              {here.map((m) => (
                <MissionLine key={m.id} mission={m} group={key} projectName={project.name} onOpen={() => onOpen(m.session)} />
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** What happens now, in one line: the question, the agent at work and its ticket, the brief while talked, or when it ended. */
export function nowOf(m: Mission, group: Group, projectName: string): string {
  if (group === 'waiting') {
    const x = m.tickets.find((y) => y.status === 'waiting')
    if (x?.wait_text) return `${shortId(projectName, x.number)} · ${x.wait_text}`
    return t('missions.now.asks')
  }
  if (group === 'working') {
    const run = m.runs.filter((r) => !r.ended_at && !r.parent).at(-1)
    const x = run ? m.tickets.find((y) => y.id === run.ticket) : m.tickets.find((y) => y.status === 'running')
    if (x) return `${shortId(projectName, x.number)} · ${x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : ''}${run?.description ? ` · ${run.description}` : ''}`
    return m.state === 'working' ? t('missions.now.thinking') : t('missions.now.between')
  }
  if (group === 'done') return t('missions.now.done', { count: m.tickets.filter((x) => x.status === 'shipped').length })
  return missionLead(m)
}

function MissionLine({ mission: m, group, projectName, onOpen }: { mission: Mission; group: Group; projectName: string; onOpen: () => void }): React.JSX.Element {
  const now = nowOf(m, group, projectName)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group grid w-full grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-5 border-b px-6 py-3.5 text-left transition-colors hover:bg-accent/40"
    >
      <Track tickets={m.tickets} />
      <span className="flex max-w-[860px] min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[15px] font-medium">{m.title || t('mission.untitled')}</span>
          <span className="shrink-0 font-mono text-note text-muted-foreground">{t('mission.number', { n: m.number })}</span>
        </span>
        <span className={cn('truncate text-ui', group === 'waiting' ? 'text-etat-attention-texte' : 'text-muted-foreground')}>
          <Inline text={now} />
        </span>
      </span>
      <span className="font-mono text-note text-muted-foreground tabular-nums">
        <RelativeTime date={m.updated_at} />
      </span>
    </button>
  )
}

/**
 * A mission's track: one square per ticket, in order, nothing rounded — the glider's cells laid along its way. In the
 * text's ink once shipped, in the active tone while at work, amber when it waits on you, faint while to come, fainter
 * still when dropped; always full — a drawn square reads as a box to tick. Before its tickets are cut, one faint square.
 */
function Track({ tickets }: { tickets: TicketRow[] }): React.JSX.Element {
  const cells = tickets.length ? tickets : [null]
  return (
    <span className="flex max-w-[72px] flex-wrap gap-[3px]" aria-hidden>
      {cells.map((x, i) => (
        <span
          key={x?.id ?? i}
          title={x ? x.title : undefined}
          className={cn(
            'size-3 shrink-0',
            (!x || x.status === 'upcoming' || x.status === '') && 'bg-foreground/[0.14]',
            x?.status === 'shipped' && 'bg-foreground/85',
            x?.status === 'running' && 'bg-etat-actif',
            x?.status === 'waiting' && 'bg-etat-attention',
            x?.status === 'dropped' && 'bg-foreground/[0.05]',
          )}
        />
      ))}
    </span>
  )
}
