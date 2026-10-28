import { useMemo } from 'react'
import { cn } from 'cn'
import type { HomeData, HomeMission } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { ProjectSquare } from '@/components/project/projectSquare'
import { ArrowRight } from '@/components/ui/icons'
import { AreaChart } from '@/components/ui/area-chart'
import { formatTokens, plainText } from '../../../../shared/format'
import { resetIn, usePlan } from '../../lib/plan'
import type { Talk } from './lists'
import { StateDot } from '@/components/ui/state-dot'
import { ProgressRing } from '@/components/ui/progress'
import { Row, type Phase } from '@/components/ui/row'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { SectionHeader } from '@/components/ui/section-header'
import { greetingWord, homeSentence } from './homeSay'

const DAY = 86_400_000
const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const DAY_INITIAL = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })

type Waiting = { key: string; project: string; projectName: string; session: string; verb: string; title: string; detail: string }

/** What waits on you and what I am doing, every project at once. */
function recapOf(home: HomeData | null, talks: Talk[]): { waiting: Waiting[]; working: number } {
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

/** '2026-10-27': a local day, as the main process keys the tokens (home.ts, `dayOf`). */
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const sum = (a: number[]): number => a.reduce((s, v) => s + v, 0)

/**
 * Home (GLOSSARY.md, 'The screen'), Jarvis's room, every project at once (Theo, 2026-10-28: too raw, too many
 * figures, 'bonjour, bonsoir, bonne nuit' and your name): I greet you by the hour and say in one sentence what counts
 * — what waits on you, what I did this week, what is left of the plan —; then what waits on you with its verb, the
 * missions under way in the colour of what they do, the fourteen days in one chart beside the plan's ring, and the
 * projects that moved. Nothing said at zero.
 */
export function HomeRecap({
  home,
  talks,
  projects,
  you,
  onOpen,
  onProject,
  now = Date.now(),
}: {
  home: HomeData | null
  talks: Talk[]
  projects: { path: string; name: string }[]
  /** the name I greet you by */
  you: string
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

  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const stateOf = (m: HomeMission): MissionState =>
    waiting.some((w) => w.session === m.session) ? 'waiting' : m.state === 'working' || m.status === 'running' ? 'working' : 'discussion'
  const sorted = [...missions].sort((a, b) => RANK[stateOf(a)] - RANK[stateOf(b)])

  const sentence = home
    ? homeSentence({ waiting, working, shipped7: sum(shippedByDay.slice(7)), tokens7: sum(tokensByDay.slice(7)), plan: week ? { percent: week.percent, resetsAt: week.resetsAt } : null }, now)
    : ''
  const greet = greetingWord(new Date(now).getHours())

  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-space-xxl px-space-xxl pt-space-xxl pb-space-xxl">
        <header className="flex items-center gap-space-lg">
          <JarvisMark size={64} working={working > 0} />
          <span className="flex min-w-0 flex-col gap-space-xs">
            <h2 className="text-display font-semibold text-strong">{you ? t('shell.recap.hello', { greet, name: you }) : greet}</h2>
            {sentence && <p className="text-reading text-muted">{sentence}</p>}
          </span>
        </header>

        {waiting.length > 0 && (
          <section className="flex flex-col gap-space-sm">
            <SectionHeader count={waiting.length > 1 ? waiting.length : undefined}>{t('shell.recap.waiting')}</SectionHeader>
            {waiting.map((w) => (
              <Card key={w.key} className="flex items-center gap-space-md border-warning/45 p-space-md">
                <ProjectSquare project={w.project} name={w.projectName} size={40} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 text-small font-medium text-warning-text">
                    <StateDot state="attention" size="md" />
                    {w.projectName}
                  </span>
                  <span className="truncate text-title font-semibold text-strong">{w.title}</span>
                  {w.detail && <span className="line-clamp-2 text-body text-muted">{plainText(w.detail)}</span>}
                </span>
                <Button size="lg" onClick={() => onOpen(w.project, w.session)}>
                  {w.verb}
                  <ArrowRight />
                </Button>
              </Card>
            ))}
          </section>
        )}

        {sorted.length > 0 && (
          <section className="flex flex-col gap-space-sm">
            <SectionHeader count={sorted.length}>{t('shell.recap.missions')}</SectionHeader>
            <Card tone="sunken" className="flex flex-col gap-0.5 p-1.5">
              {sorted.map((m) => (
                <MissionRow key={m.id} mission={m} state={stateOf(m)} onClick={() => onOpen(m.project, m.session)} />
              ))}
            </Card>
          </section>
        )}

        <section className="flex flex-col gap-space-sm">
          <SectionHeader>{t('shell.recap.fortnight')}</SectionHeader>
          <div className="grid grid-cols-1 gap-space-sm @2xl:grid-cols-3">
            <FortnightCard days={days} tokens={tokensByDay} shipped={shippedByDay} />
            {week && <PlanCard percent={week.percent} resetsAt={week.resetsAt} />}
          </div>
        </section>

        <Projects home={home} waiting={waiting} projects={projects} since={days[0].getTime()} onProject={onProject} />
      </div>
    </div>
  )
}

type MissionState = 'waiting' | 'working' | 'discussion'
const RANK: Record<MissionState, number> = { waiting: 0, working: 1, discussion: 2 }

/** A mission's step, as the phase skin that colours its row while it is at work. */
const PHASE: Record<string, Phase> = { plan: 'plan', foundation: 'plan', code: 'implement', review: 'review', demo: 'demo', test: 'demo', release: 'release' }

/**
 * A mission under way, as the side column draws it: its tickets shipped out of all in a ring, its title, and under it
 * its project and where it stands — amber when it waits on you, in its phase's colour and swept by its light while at
 * work, grey in discussion —, its tokens when it has any.
 */
function MissionRow({ mission: m, state, onClick }: { mission: HomeMission; state: MissionState; onClick: () => void }): React.JSX.Element {
  const phase = state === 'working' ? PHASE[m.step] : undefined
  const where =
    state === 'waiting' ? t('shell.recap.mission.waiting') : state === 'working' ? [m.current, m.step ? t(`mission.step.${m.step}` as Parameters<typeof t>[0]) : ''].filter(Boolean).join(' · ') : t('shell.recap.mission.discussion')
  const sub = [m.projectName, where, m.tokens > 0 ? t('shell.recap.mission.tokens', { tokens: formatTokens(m.tokens) }) : ''].filter(Boolean).join(' · ')
  return (
    <Row
      onClick={onClick}
      skin={state === 'waiting' ? 'attention' : phase}
      className="px-2.5 text-channel"
      mark={<ProgressRing value={m.shipped} total={m.total} tone={state === 'waiting' ? 'attention' : state === 'working' ? 'active' : 'default'} label={t('shell.recap.mission.progress', { shipped: m.shipped, total: m.total })} />}
      sub={sub}
      trailing={m.shipped > 0 ? <span className="shrink-0 font-mono text-small text-muted tabular-nums">{t('shell.recap.mission.shipped', { shipped: m.shipped, total: m.total })}</span> : undefined}
    >
      {m.title || t('shell.untitled')}
    </Row>
  )
}

/** The plan's week as a ring: what is left of it, and when it starts over. */
function PlanCard({ percent, resetsAt }: { percent: number; resetsAt: string | null }): React.JSX.Element {
  const left = Math.max(0, Math.min(100, Math.round(100 - percent)))
  return (
    <Card className="flex flex-col items-center justify-center gap-space-sm p-space-md text-center">
      <ProgressRing value={left} total={100} size={96} tone={left < 20 ? 'attention' : 'active'} />
      <span className="flex flex-col gap-1">
        <span className="text-title font-semibold text-strong tabular-nums">{t('shell.recap.plan.left', { percent: left })}</span>
        <span className="text-body text-muted">{t('shell.recap.plan.title')}</span>
        {resetsAt && <span className="text-small text-faint">{t('shell.recap.plan.resets', { when: resetIn(resetsAt) })}</span>}
      </span>
    </Card>
  )
}

/**
 * The fortnight in one card, as the old desktop's 'Consommation' (Theo liked it): the tokens over the fourteen days
 * large, the tickets shipped beside them in green; then the tokens a day as a smooth line over a soft area, the days
 * that shipped a ticket marked with their count above their point, a day's figures in its bubble under the pointer.
 */
function FortnightCard({ days, tokens, shipped }: { days: Date[]; tokens: number[]; shipped: number[] }): React.JSX.Element {
  const total = sum(shipped)
  const points = days.map((d, k) => ({
    value: tokens[k],
    tick: DAY_INITIAL.format(d).toUpperCase(),
    mark: shipped[k],
    tip: shipped[k] > 0 ? t('shell.recap.chart.tipShipped', { day: DAY_LABEL.format(d), tokens: formatTokens(tokens[k]), count: shipped[k] }) : t('shell.recap.chart.tip', { day: DAY_LABEL.format(d), tokens: formatTokens(tokens[k]) }),
  }))
  return (
    <Card className="flex flex-col gap-space-md p-space-md @2xl:col-span-2">
      <div className="flex flex-wrap items-baseline gap-x-space-md gap-y-1">
        <span className="flex items-baseline gap-2">
          <span className="text-display font-semibold text-strong tabular-nums">{formatTokens(sum(tokens))}</span>
          <span className="text-body text-muted">{t('shell.recap.chart.tokens')}</span>
        </span>
        {total > 0 && (
          <span className="flex items-center gap-1.5 text-body text-success-text">
            <StateDot state="success" />
            {t('shell.recap.chart.shipped', { count: total })}
          </span>
        )}
      </div>
      <AreaChart points={points} height={128} label={t('shell.recap.fortnight')} />
    </Card>
  )
}

/** The projects that moved in fourteen days, each on its card: its square, its name, one or two facts in words; a click opens it. */
function Projects({ home, waiting, projects, since, onProject }: { home: HomeData | null; waiting: Waiting[]; projects: { path: string; name: string }[]; since: number; onProject: (project: string) => void }): React.JSX.Element | null {
  const moved = projects
    .map((p) => {
      const waits = waiting.filter((w) => w.project === p.path).length
      const active = (home?.missions ?? []).filter((m) => m.project === p.path && m.status !== 'done').length
      const shipped = (home?.tickets ?? []).filter((x) => x.project === p.path && x.shipped && x.shippedAt && Date.parse(x.shippedAt) >= since).length
      const tokens = home?.projectTokens?.[p.path] ?? 0
      const facts = [
        waits > 0 && t('shell.recap.fact.waiting', { count: waits }),
        active > 0 && t('shell.recap.fact.missions', { count: active }),
        shipped > 0 && t('shell.recap.fact.shipped', { count: shipped }),
        tokens > 0 && t('shell.recap.fact.tokens', { tokens: formatTokens(tokens) }),
      ].filter((f): f is string => Boolean(f))
      return { ...p, waits, facts: facts.slice(0, 2) }
    })
    .filter((p) => p.facts.length > 0)
  if (moved.length === 0) return null
  return (
    <section className="flex flex-col gap-space-sm">
      <SectionHeader>{t('shell.recap.projects')}</SectionHeader>
      <div className="grid grid-cols-1 gap-space-sm @xl:grid-cols-2 @3xl:grid-cols-3">
        {moved.map((p) => (
          <Card key={p.path} onClick={() => onProject(p.path)} className="flex items-center gap-space-sm p-space-sm">
            <ProjectSquare project={p.path} name={p.name} size={40} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body font-semibold text-strong">{p.name}</span>
              {p.facts.map((f, k) => (
                <span key={f} className={cn('truncate text-small', k === 0 && p.waits > 0 ? 'text-warning-text' : 'text-muted')}>
                  {f}
                </span>
              ))}
            </span>
          </Card>
        ))}
      </div>
    </section>
  )
}

/** A figure on its card: its word in Geist, the figure in Martian Mono, a grey line under it (a project's overview). */
export function Tile({ label, value, foot, tone, live = false, children }: { label: string; value: string; foot: string; tone?: 'attention'; live?: boolean; children?: React.ReactNode }): React.JSX.Element {
  return (
    <Card tone="raised" className={cn('flex min-w-0 flex-col gap-1 px-4 py-3.5', tone === 'attention' && 'border-warning/45')}>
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

/** A section of a recap: its title, its rows on the kit's sunken card (a project's overview). */
export function Panel({ title, count, children }: { title: string; count?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SectionHeader count={count}>{title}</SectionHeader>
      <Card tone="sunken" className="flex flex-col gap-0.5 p-1.5">{children}</Card>
    </section>
  )
}
