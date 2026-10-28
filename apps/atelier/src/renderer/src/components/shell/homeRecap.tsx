import { useMemo } from 'react'
import { cn } from 'cn'
import type { HomeData, HomeMission } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ProjectSquare } from '@/components/project/projectSquare'
import { ArrowRight } from '@/components/ui/icons'
import { Chart } from '@/components/content/chart'
import { formatTokens, plainText } from '../../../../shared/format'
import { resetIn, usePlan } from '../../lib/plan'
import type { Talk } from './lists'
import { StateDot } from '@/components/ui/state-dot'
import { Progress } from '@/components/ui/progress'
import { Pressable } from '@/components/ui/pressable'
import { Row } from '@/components/ui/row'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { SectionHeader } from '@/components/ui/section-header'

const DAY = 86_400_000
const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })

type Waiting = { key: string; project: string; projectName: string; session: string; verb: string; title: string; detail: string }

/** What waits on you and what I am doing, every project at once: the recap's rows and the header's sentence. */
export function recapOf(home: HomeData | null, talks: Talk[]): { waiting: Waiting[]; working: number } {
  const declared = home?.waiting ?? []
  const waiting: Waiting[] = [
    ...declared.map((w) => ({ key: `${w.mission}:${w.kind}:${w.detail}`, project: w.project, projectName: w.projectName, session: w.session, verb: t(`desktop.verb.${w.kind}`), title: w.label, detail: w.detail })),
    // A mission's brain asking without a declared wait: its question all the same.
    ...(home?.missions ?? []).filter((m) => m.status !== 'done' && m.state === 'asks' && !declared.some((w) => w.session === m.session)).map((m) => ({ key: m.id, project: m.project, projectName: m.projectName, session: m.session, verb: t('shell.recap.answer'), title: m.title || t('shell.untitled'), detail: '' })),
    ...talks.filter((d) => d.state === 'asks').map((d) => ({ key: d.session, project: d.project, projectName: d.projectName, session: d.session, verb: t('shell.recap.answer'), title: d.title || t('shell.untitled'), detail: '' })),
  ]
  const busy = (home?.missions ?? []).filter((m) => m.status !== 'done' && m.state !== 'asks' && (m.state === 'working' || m.status === 'running') && !declared.some((w) => w.session === m.session))
  return { waiting, working: busy.length + talks.filter((d) => d.state === 'working').length }
}

/** The header's sentence, in my first person: 'Hello. One thing waits on you. I'm free for what comes next.' */
export function greetingOf(home: HomeData | null, talks: Talk[], now = Date.now()): string {
  const { waiting, working } = recapOf(home, talks)
  const hour = new Date(now).getHours()
  return [
    `${t(hour >= 18 || hour < 5 ? 'shell.recap.evening' : 'shell.recap.morning')}.`,
    waiting.length > 0 ? t('shell.recap.waitingSay', { count: waiting.length }) : t('shell.recap.waitingNone'),
    working > 0 ? t('shell.recap.runningSay', { count: working }) : t('shell.recap.runningNone'),
  ].join(' ')
}

/** '2026-10-27': a local day, as the main process keys the tokens (home.ts, `dayOf`). */
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * Home (GLOSSARY.md, 'The screen'), every project at once, a dev's control room: the week in figures — shipped, at
 * work, waiting on you, tokens, the plan's week —, what waits on you with the verb that leads there, the missions under
 * way with their progress, each project in a row, and the fourteen days in two aligned charts — tickets shipped and
 * tokens, one axis each (Theo, 2026-10-27: Home was still a little timid and could hold
 * more stats).
 */
export function HomeRecap({
  home,
  talks,
  projects,
  onOpen,
  onProject,
  now = Date.now(),
}: {
  home: HomeData | null
  talks: Talk[]
  projects: { path: string; name: string }[]
  onOpen: (project: string, session: string) => void
  onProject: (project: string) => void
  now?: number
}): React.JSX.Element {
  const { waiting, working } = recapOf(home, talks)
  const plan = usePlan()
  const week = plan?.windows.find((w) => w.kind === 'weekly_all') ?? null

  // The fourteen days, oldest first, today last.
  const today = Math.floor(now / DAY)
  const days = useMemo(() => {
    const d = new Date(now)
    return Array.from({ length: 14 }, (_, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 13 + k))
  }, [today])
  const shippedTickets = (home?.tickets ?? []).filter((x) => x.shipped && x.shippedAt)
  const shippedByDay = days.map((d) => shippedTickets.filter((x) => new Date(x.shippedAt as string).toDateString() === d.toDateString()).length)
  const tokensByDay = days.map((d) => home?.tokens[dayKey(d)] ?? 0)
  const shipped7 = sum(shippedByDay.slice(7))
  const tokens7 = sum(tokensByDay.slice(7))

  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const stateOf = (m: HomeMission): MissionState =>
    waiting.some((w) => w.session === m.session) ? 'waiting' : m.state === 'working' || m.status === 'running' ? 'working' : 'discussion'
  const sorted = [...missions].sort((a, b) => RANK[stateOf(a)] - RANK[stateOf(b)])
  const talking = missions.filter((m) => m.status === 'discussion').length

  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-8 pt-6 pb-12">
        <div className={cn('grid grid-cols-2 gap-3', week ? '@3xl:grid-cols-5' : '@3xl:grid-cols-4')}>
          <Tile label={t('shell.recap.kpi.shipped')} value={String(shipped7)} foot={delta(shipped7, sum(shippedByDay.slice(0, 7)), false)} />
          <Tile label={t('shell.recap.kpi.working')} value={String(working)} foot={talking > 0 ? t('shell.recap.kpi.talking', { count: talking }) : t('shell.recap.kpi.workingNone')} live={working > 0} />
          <Tile
            label={t('shell.recap.kpi.waiting')}
            value={String(waiting.length)}
            foot={waiting.length > 0 ? t('shell.recap.kpi.waitingIn', { count: new Set(waiting.map((w) => w.project)).size }) : t('shell.recap.kpi.waitingNone')}
            tone={waiting.length > 0 ? 'attention' : undefined}
          />
          <Tile label={t('shell.recap.kpi.tokens')} value={formatTokens(tokens7)} foot={delta(tokens7, sum(tokensByDay.slice(0, 7)), true)} />
          {week && (
            <Tile label={t('shell.recap.kpi.plan')} value={t('shell.recap.kpi.percent', { percent: Math.round(week.percent) })} foot={week.resetsAt ? t('shell.recap.kpi.resets', { when: resetIn(week.resetsAt) }) : ''}>
              <Progress value={week.percent} tone={week.percent > 80 ? 'attention' : 'default'} className="my-1" />
            </Tile>
          )}
        </div>

        {waiting.length > 0 && (
          <Panel title={t('shell.recap.waiting')} count={waiting.length}>
            {waiting.map((w) => (
              <RecapRow key={w.key} project={w.project} projectName={w.projectName} title={w.title} detail={w.detail || w.projectName} onClick={() => onOpen(w.project, w.session)}>
                {/* The verb that leads there, as a button would say it: the row is the button. */}
                <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-warning/45 bg-warning/12 px-3 text-body font-medium text-warning-text transition-colors duration-120 group-hover:border-warning">
                  {w.verb}
                  <ArrowRight className="size-3.5 transition-transform duration-120 group-hover:translate-x-0.5" />
                </span>
              </RecapRow>
            ))}
          </Panel>
        )}

        <div className="grid grid-cols-1 items-start gap-8 @5xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex min-w-0 flex-col gap-8">
            <Panel title={t('shell.recap.missions')} count={missions.length}>
              {sorted.length === 0 ? (
                <EmptyState inline className="px-2.5">{t('shell.recap.noneRunning')}</EmptyState>
              ) : (
                sorted.map((m) => <MissionRow key={m.id} mission={m} state={stateOf(m)} onClick={() => onOpen(m.project, m.session)} />)
              )}
            </Panel>
            <ByProject home={home} waiting={waiting} projects={projects} since={days[0].getTime()} onProject={onProject} />
          </div>
          <section className="flex min-w-0 flex-col gap-3">
            <SectionHeader>{t('shell.recap.fortnight')}</SectionHeader>
            <div className="flex flex-col gap-5 rounded-card border border-muted bg-input px-4 pt-4 pb-2">
              <DayChart title={t('shell.recap.chart.shipped')} total={String(sum(shippedByDay))} days={days} data={shippedByDay} color="var(--accent)" />
              <DayChart title={t('shell.recap.chart.tokens')} total={formatTokens(sum(tokensByDay))} days={days} data={tokensByDay} color="var(--chart-2)" />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

type MissionState = 'waiting' | 'working' | 'discussion'
const RANK: Record<MissionState, number> = { waiting: 0, working: 1, discussion: 2 }

const sum = (a: number[]): number => a.reduce((s, v) => s + v, 0)

/** '+2 on the week before', '−18 % …', 'same as the week before': grey, up is neither good nor bad here. */
function delta(now: number, before: number, share: boolean): string {
  if (now === before) return t('shell.recap.kpi.same')
  const sign = now > before ? '+' : '−'
  if (share && before > 0) return t('shell.recap.kpi.delta', { delta: `${sign}${Math.round((Math.abs(now - before) / before) * 100)} %` })
  return t('shell.recap.kpi.delta', { delta: `${sign}${share ? formatTokens(Math.abs(now - before)) : Math.abs(now - before)}` })
}

/** A figure on its card: its word in Geist, the figure in Martian Mono, a grey line under it. */
export function Tile({ label, value, foot, tone, live = false, children }: { label: string; value: string; foot: string; tone?: 'attention'; live?: boolean; children?: React.ReactNode }): React.JSX.Element {
  return (
    <Card tone="sunken" className={cn('flex min-w-0 flex-col gap-1 px-4 py-3.5', tone === 'attention' && 'border-warning/45')}>
      <span className="flex items-center gap-2 truncate text-body text-muted">
        {label}
        {live && <StateDot state="active" size="md" pulse />}
      </span>
      <span className={cn('mb-1 text-display font-semibold tabular-nums', tone === 'attention' ? 'text-warning-text' : 'text-default')}>{value}</span>
      {children}
      <span className="mt-auto truncate text-small text-muted">{foot}</span>
    </Card>
  )
}

/** A section of the recap: its title, its rows on the kit's sunken card. */
export function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader count={count}>{title}</SectionHeader>
      <Card tone="sunken" className="flex flex-col gap-0.5 p-1.5">{children}</Card>
    </section>
  )
}

/** A row of the recap: the project's square, what it is and where, then what ends it; a click opens it. */
function RecapRow({ project, projectName, title, detail, onClick, children }: { project: string; projectName: string; title: string; detail: string; onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <Row variant="rich" onClick={onClick} title={projectName} mark={<ProjectSquare project={project} name={projectName} size={32} radius="var(--radius-control)" />} detail={plainText(detail)} trailing={children}>
      {title}
    </Row>
  )
}

/**
 * A mission under way: its project's square, its title, the ticket at work and its step or where it stands — amber when
 * it waits on you, blue at work, grey in discussion —, its tickets shipped out of all in a rounded bar, its tokens.
 */
function MissionRow({ mission: m, state, onClick }: { mission: HomeMission; state: MissionState; onClick: () => void }): React.JSX.Element {
  const step = m.step ? t(`mission.step.${m.step}` as Parameters<typeof t>[0]) : ''
  const where = t(`shell.recap.state.${state}`)
  const detail = state === 'discussion' || !m.current ? m.projectName : [m.current, step].filter(Boolean).join(' · ')
  return (
    <RecapRow project={m.project} projectName={m.projectName} title={m.title || t('shell.untitled')} detail={detail} onClick={onClick}>
      <span className={cn('hidden shrink-0 items-center gap-1.5 text-small font-medium @lg:flex', state === 'waiting' ? 'text-warning-text' : state === 'working' ? 'text-accent-text' : 'font-normal text-muted')}>
        <StateDot state={state === 'waiting' ? 'attention' : state === 'working' ? 'active' : 'neutral'} pulse={state === 'working'} size="md" />
        {where}
      </span>
      <span className="flex w-28 shrink-0 items-center gap-2" title={t('shell.recap.progress', { shipped: m.shipped, total: m.total })}>
        <span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-border-muted">
          {m.shipped > 0 && <i className="block h-full rounded-full bg-text-default" style={{ width: `${(m.shipped / Math.max(1, m.total)) * 100}%` }} />}
        </span>
        <span className="font-mono text-small text-muted tabular-nums">
          {m.shipped}/{m.total}
        </span>
      </span>
      <span className="w-14 shrink-0 text-right font-mono text-small text-muted tabular-nums">{m.tokens > 0 ? formatTokens(m.tokens) : '—'}</span>
    </RecapRow>
  )
}

/** One chart of the fortnight: its name and its total over the days, a bar a day, nothing on a day at zero, in its own colour (the accent for tickets, the second series for tokens). */
function DayChart({ title, total, days, data, color }: { title: string; total: string; days: Date[]; data: number[]; color: string }): React.JSX.Element {
  const key = data.join(',')
  const source = useMemo(() => JSON.stringify({ type: 'bar', title, x: days.map((d) => DAY_LABEL.format(d)), series: [{ name: title, data }] }), [title, days, key])
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-3 px-1 text-body">
        <span className="text-default">{title}</span>
        <span className="font-mono text-small text-muted tabular-nums">{total}</span>
      </span>
      <Chart source={source} bare height={132} gutter={48} colors={[color]} />
    </div>
  )
}

const PROJECT_GRID = 'grid grid-cols-[minmax(0,1fr)_repeat(4,4.5rem)] items-center gap-3 @lg:grid-cols-[minmax(0,1fr)_repeat(4,6.5rem)]'

/** Each project in a row: its missions under way, its tickets shipped and its tokens over fourteen days, what waits on you there; a click opens it. */
function ByProject({ home, waiting, projects, since, onProject }: { home: HomeData | null; waiting: Waiting[]; projects: { path: string; name: string }[]; since: number; onProject: (project: string) => void }): React.JSX.Element | null {
  if (projects.length === 0) return null
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader>{t('shell.recap.byProject')}</SectionHeader>
      <div className="flex flex-col gap-0.5 rounded-card border border-muted bg-input p-1.5">
        <div className={cn(PROJECT_GRID, 'h-8 px-2.5 text-small text-muted')}>
          <span>{t('shell.recap.col.project')}</span>
          <span className="text-right">{t('shell.recap.col.missions')}</span>
          <span className="text-right">{t('shell.recap.col.shipped')}</span>
          <span className="text-right">{t('shell.recap.col.waiting')}</span>
          <span className="text-right">{t('shell.recap.col.tokens')}</span>
        </div>
        {projects.map((p) => {
          const active = (home?.missions ?? []).filter((m) => m.project === p.path && m.status !== 'done').length
          const shipped = (home?.tickets ?? []).filter((x) => x.project === p.path && x.shipped && x.shippedAt && Date.parse(x.shippedAt) >= since).length
          const waits = waiting.filter((w) => w.project === p.path).length
          const tokens = home?.projectTokens?.[p.path]
          return (
            <Pressable key={p.path} onClick={() => onProject(p.path)} className={cn(PROJECT_GRID, 'h-12 w-full rounded-control px-2.5 text-left transition-colors duration-120 hover:bg-hover')}>
              <span className="flex min-w-0 items-center gap-3">
                <ProjectSquare project={p.path} name={p.name} size={28} radius="var(--radius-control)" />
                <span className="truncate text-body font-medium text-default">{p.name}</span>
              </span>
              <Cell n={active} />
              <Cell n={shipped} />
              <Cell n={waits} tone={waits > 0 ? 'attention' : undefined} />
              <span className="text-right font-mono text-body text-default tabular-nums">{tokens === undefined ? '—' : tokens > 0 ? formatTokens(tokens) : <Zero />}</span>
            </Pressable>
          )
        })}
      </div>
    </section>
  )
}

function Cell({ n, tone }: { n: number; tone?: 'attention' }): React.JSX.Element {
  return <span className={cn('text-right font-mono text-body tabular-nums', tone === 'attention' ? 'font-medium text-warning-text' : 'text-default')}>{n > 0 ? n : <Zero />}</span>
}

/** A zero, faint: the figures that count stand out. */
function Zero(): React.JSX.Element {
  return <span className="text-muted/50">0</span>
}

