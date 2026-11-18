import { useState } from 'react'
import { cn } from 'cn'
import type { HomeMission } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { formatTokens, plainText } from '../../../../shared/format'
import { resetIn } from '../../lib/plan'
import { ProjectSquare } from '@/components/project/projectSquare'
import { ArrowRight, Plus } from '@/components/ui/icons'
import { AreaChart } from '@/components/ui/area-chart'
import { StateDot } from '@/components/ui/state-dot'
import { ProgressRing } from '@/components/ui/progress'
import { Row, type Phase } from '@/components/ui/row'
import { Card } from '@/components/ui/card'
import { LiveCard } from '@/components/ui/scene'

const DAY_LABEL = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const DAY_INITIAL = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })

export type Waiting = { key: string; project: string; projectName: string; session: string; verb: string; title: string; detail: string }
export type MissionState = 'waiting' | 'working' | 'discussion'

const sum = (a: number[]): number => a.reduce((s, v) => s + v, 0)

/**
 * What waits on you, a living card each (Theo, 2026-11-18, the add-project scene's cards): the project's square and
 * name, what it is, a grey line of why, and at its foot the verb that leads to it with its amber dot — the one colour,
 * where one acts —; under the pointer its light, its rim, its tilt and the arrow; one click opens it. `late`: it came
 * once the scene was open, and rises on its own. `bare`: in its project's own page, without the project's line.
 */
export function WaitingCard({ w, late, bare = false, onOpen }: { w: Waiting; late: boolean; bare?: boolean; onOpen: () => void }): React.JSX.Element {
  const [arrive] = useState(late)
  return (
    <LiveCard onClick={onOpen} className={cn('flex min-w-0 flex-col gap-2 p-4', arrive && 'scene-arrive')}>
      {!bare && (
        <span className="mb-1 flex items-center gap-2 text-sm text-muted">
          <ProjectSquare project={w.project} name={w.projectName} size={20} radius="5px" />
          <span className="min-w-0 truncate">{w.projectName}</span>
        </span>
      )}
      <span className="line-clamp-2 text-md font-medium text-strong">{w.title}</span>
      {w.detail && <span className="line-clamp-2 text-sm text-muted">{plainText(w.detail)}</span>}
      <span className="mt-auto flex items-center gap-2 pt-2 text-sm font-medium text-default">
        <StateDot state="attention" size="md" />
        {w.verb}
        <ArrowRight className="scene-go size-3.5" aria-hidden />
      </span>
    </LiveCard>
  )
}

/** A mission's step, as the phase skin that colours its row while it is at work. */
const PHASE: Record<string, Phase> = { plan: 'plan', foundation: 'plan', code: 'implement', review: 'review', demo: 'demo', test: 'demo', release: 'release' }

/**
 * A mission under way, as the side column draws it: its tickets shipped out of all in a ring that fills itself as it
 * comes, its title, and under it its project and where it stands — amber when it waits on you, in its phase's colour
 * and swept by its light while at work, grey in discussion —, its tokens when it has any.
 */
export function MissionRow({ mission: m, state, onClick }: { mission: HomeMission; state: MissionState; onClick: () => void }): React.JSX.Element {
  const phase = state === 'working' ? PHASE[m.step] : undefined
  const where =
    state === 'waiting' ? t('shell.recap.mission.waiting') : state === 'working' ? [m.current, m.step ? t(`mission.step.${m.step}` as Parameters<typeof t>[0]) : ''].filter(Boolean).join(' · ') : t('shell.recap.mission.discussion')
  const sub = [m.projectName, where, m.tokens > 0 ? t('shell.recap.mission.tokens', { tokens: formatTokens(m.tokens) }) : ''].filter(Boolean).join(' · ')
  return (
    <Row
      onClick={onClick}
      skin={phase}
      className="px-2.5 text-md"
      mark={<ProgressRing appear value={m.shipped} total={m.total} tone={state === 'waiting' ? 'attention' : state === 'working' ? 'active' : 'default'} label={t('shell.recap.mission.progress', { shipped: m.shipped, total: m.total })} />}
      sub={sub}
      trailing={m.shipped > 0 ? <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{t('shell.recap.mission.shipped', { shipped: m.shipped, total: m.total })}</span> : undefined}
    >
      {m.title || t('shell.untitled')}
    </Row>
  )
}

/**
 * The plan's week as a ring filling itself in: what is left of it, and when it starts over; on one line when it is alone,
 * its name then said by the section's head.
 */
export function PlanCard({ percent, resetsAt, alone = false }: { percent: number; resetsAt: string | null; alone?: boolean }): React.JSX.Element {
  const left = Math.max(0, Math.min(100, Math.round(100 - percent)))
  return (
    <Card className={cn('flex items-center gap-space-md p-space-md', alone ? 'flex-row' : 'flex-col justify-center text-center')}>
      <ProgressRing appear value={left} total={100} size={alone ? 56 : 96} tone={left < 20 ? 'attention' : 'active'} />
      <span className="flex flex-col gap-1">
        <span className="heading-lg text-strong tabular-nums">{t('shell.recap.plan.left', { percent: left })}</span>
        {!alone && <span className="text-sm text-muted">{t('shell.recap.plan.title')}</span>}
        {resetsAt && <span className="text-xs text-faint">{t('shell.recap.plan.resets', { when: resetIn(resetsAt) })}</span>}
      </span>
    </Card>
  )
}

/**
 * The fortnight in one card, as the old desktop's 'Consommation' (Theo liked it): the tokens over the fourteen days
 * large, the tickets shipped beside them in green; then the tokens a day as a smooth line drawing itself in, the days
 * that shipped a ticket marked with their count above their point, a day's figures in its bubble under the pointer.
 */
export function FortnightCard({ days, tokens, shipped }: { days: Date[]; tokens: number[]; shipped: number[] }): React.JSX.Element {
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
          <span className="heading-xl text-strong tabular-nums">{formatTokens(sum(tokens))}</span>
          <span className="text-sm text-muted">{t('shell.recap.chart.tokens')}</span>
        </span>
        {total > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-success-text">
            <StateDot state="success" />
            {t('shell.recap.chart.shipped', { count: total })}
          </span>
        )}
      </div>
      <AreaChart appear points={points} height={128} label={t('shell.recap.fortnight')} />
    </Card>
  )
}

/** A project to open, as a living card: its square, its name, one or two facts in words — the first in amber when something of it waits on you. */
export function ProjectCard({ path, name, facts, waits, onOpen }: { path: string; name: string; facts: string[]; waits: boolean; onOpen: () => void }): React.JSX.Element {
  return (
    <LiveCard onClick={onOpen} className="flex min-w-0 items-center gap-space-sm p-space-sm">
      <ProjectSquare project={path} name={name} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-strong">{name}</span>
        {facts.map((f, k) => (
          <span key={f} className={cn('truncate text-xs', k === 0 && waits ? 'text-warning-text' : 'text-muted')}>
            {f}
          </span>
        ))}
      </span>
      <ArrowRight className="scene-go size-4 shrink-0 text-default" aria-hidden />
    </LiveCard>
  )
}

/** Adding a project, as one more card at the end of yours: the dashed square with its +, and what it leads to. */
export function AddProjectCard({ onAdd }: { onAdd: () => void }): React.JSX.Element {
  return (
    <LiveCard onClick={onAdd} className="flex min-w-0 items-center gap-space-sm border-dashed p-space-sm">
      <span className="grid size-10 shrink-0 place-items-center rounded-control border border-dashed border-strong text-muted">
        <Plus className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-strong">{t('shell.addProject')}</span>
        <span className="truncate text-xs text-muted">{t('shell.recap.addLead')}</span>
      </span>
      <ArrowRight className="scene-go size-4 shrink-0 text-default" aria-hidden />
    </LiveCard>
  )
}
