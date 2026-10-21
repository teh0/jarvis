import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, MessagesSquare, Plus, Rocket } from '@/components/design/icons'
import { cn } from 'cn'
import type { HomeData, HomeTicket } from '../../shared/home'
import { formatDuration, formatTokens, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Card as GlassCard, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { ProjectIcon } from '@/components/design/projectIcon'
import { dollars } from './SessionUsage'
import Shade, { useMotif } from './Shade'

/**
 * The home page (Theo, 2026-10-14): what waits on you and what moves without you, every project at
 * once, with the data that says how the work goes — what shipped, how long it took, how much it
 * weighed, when Jarvis worked. Each thing links to where it is handled: nothing here is a second board.
 */
export default function Home({
  onOpenTicket,
  onOpenReleases,
  onOpenFactory,
  onNewTicket,
  onNewDiscussion,
  onOpenDiscussion,
}: {
  /** `view`: the side view to bring in front (`demo`, for a ticket to test) */
  onOpenTicket: (id: string, view?: string) => void
  onOpenReleases: () => void
  onOpenFactory: (project: string) => void
  onNewTicket: () => void
  onNewDiscussion: () => void
  onOpenDiscussion: (project: string, session: string) => void
}): React.JSX.Element {
  const [d, setD] = useState<HomeData | null>(null)
  const motif = useMotif()
  useEffect(() => {
    // A Jarvis started before the home page has no `home` yet: the page waits for its restart.
    if (typeof window.atelier.home !== 'function') return
    const read = (): void => void window.atelier.home().then(setD)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [])

  if (!d) return <div className="h-full bg-surface-travail" />

  const now = Date.now()
  const week = 7 * 24 * 3600_000
  const shippedWeek = d.tickets.filter((x) => x.shippedAt && now - Date.parse(x.shippedAt) < week)
  const leads = d.tickets.filter((x) => x.shippedAt).map((x) => Date.parse(x.shippedAt!) - Date.parse(x.createdAt))
  const working = d.tickets.filter((x) => x.alive || x.board === 'inProgress').filter((x) => !x.shipped)
  const runningReleases = d.releases.filter((r) => r.state === 'running')
  const tokens = d.tickets.reduce((n, x) => n + x.tokens, 0)
  const cost = d.tickets.reduce((n, x) => n + x.cost, 0)

  return (
    <div className="relative h-full bg-surface-travail">
      {/* Jarvis behind the whole page (Theo, 2026-10-16: « le nouveau Jarvis sur la home »): the same
          living terrain as the setup and the discussion, beating while something works; the glass
          cards let it show through. */}
      <Shade
        activity={Object.values(d.activity).reduce((n, x) => n + x, 0)}
        busy={working.length + runningReleases.length > 0}
        waiting={d.waiting.length > 0}
        motif={motif}
        clearCentre={false}
      />
      <div className="relative h-full overflow-y-auto">
      <div className="@container mx-auto flex max-w-[1280px] flex-col gap-6 px-8 pt-10 pb-16">
        <Hero
          waiting={d.waiting.length}
          shipped={shippedWeek.length}
          onNewTicket={onNewTicket}
          onNewDiscussion={onNewDiscussion}
        />

        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-5">
          <Stat label={t('home.stats.waiting')} value={String(d.waiting.length)} hint={d.waiting.length ? waitingHint(d.waiting) : t('home.stats.waitingNone')} tone={d.waiting.length ? 'attention' : undefined} />
          <Stat label={t('home.stats.working')} value={String(working.length + runningReleases.length)} hint={[t('home.stats.workingTickets', { count: working.length }), t('home.stats.workingReleases', { count: runningReleases.length })].join(' · ')} />
          <Stat label={t('home.stats.shipped')} value={String(shippedWeek.length)} hint={t('home.stats.shippedHint', { count: d.tickets.length })} />
          <Stat label={t('home.stats.lead')} value={leads.length ? formatDuration(median(leads)) : '—'} hint={t('home.stats.leadHint')} />
          <Stat label={t('home.stats.weight')} value={formatTokens(tokens)} hint={t('home.stats.weightHint', { cost: dollars(cost) })} />
        </div>

        <div className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Card title={t('home.waiting')} count={d.waiting.length}>
              {d.waiting.length === 0 ? (
                <Empty icon="done" text={t('home.waitingEmpty')} />
              ) : (
                d.waiting.map((w) => (
                  <Row
                    key={`${w.where}:${w.id}:${w.detail}`}
                    onClick={() =>
                      w.where === 'ticket' ? onOpenTicket(w.id, w.kind === 'demo' ? 'demo' : undefined) : w.where === 'factory' ? onOpenFactory(w.id) : onOpenReleases()
                    }
                    lead={<StateIcon state="waitingOnYou" />}
                    title={w.label}
                    meta={w.kind === 'demo' ? t('home.demoToTest') : w.detail}
                    side={w.project}
                  />
                ))
              )}
            </Card>

            <Card title={t('home.activity')} hint={t('home.activityHint')}>
              <Heatmap activity={d.activity} busy={working.length + runningReleases.length > 0} />
            </Card>

            <Card title={t('home.weight')} hint={t('home.weightHint')}>
              <WeightBars tickets={d.tickets.filter((x) => x.tokens > 0)} onOpen={onOpenTicket} />
            </Card>

            <Card title={t('home.paths')} hint={t('home.pathsHint')}>
              <Paths tickets={d.tickets} onOpen={onOpenTicket} />
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <Card title={t('home.discussions')} count={d.discussions.length}>
              {d.discussions.length === 0 ? (
                <Empty icon="pending" text={t('home.discussionsEmpty')} />
              ) : (
                d.discussions.slice(0, 5).map((x) => (
                  <Row
                    key={x.session}
                    onClick={() => onOpenDiscussion(x.project, x.session)}
                    lead={<ProjectIcon project={x.project} name={x.projectName} size={14} />}
                    title={x.title || t('chat.untitled')}
                    meta={ago(x.updatedAt)}
                    side={x.alive ? <span className="size-1.5 bg-etat-actif" /> : null}
                  />
                ))
              )}
            </Card>

            <Card title={t('home.working')} count={working.length + runningReleases.length}>
              {working.length + runningReleases.length === 0 ? (
                <Empty icon="stopped" text={t('home.workingEmpty')} />
              ) : (
                <>
                  {working.map((x) => (
                    <Row
                      key={x.id}
                      onClick={() => onOpenTicket(x.id)}
                      lead={<StateIcon state={x.interrupted ? 'error' : 'active'} />}
                      title={x.title}
                      meta={x.lifeNote}
                      side={shortId(x.projectName, x.number)}
                    />
                  ))}
                  {runningReleases.map((r) => (
                    <Row key={r.id} onClick={onOpenReleases} lead={<Rocket className="size-3.5 text-etat-actif" />} title={r.name} meta={r.stage} side={r.projectName} />
                  ))}
                </>
              )}
            </Card>

            <Card title={t('home.releases')} count={d.releases.length} action={{ label: t('home.seeAll'), run: onOpenReleases }}>
              {d.releases.length === 0 ? (
                <Empty icon="pending" text={t('home.releasesEmpty')} />
              ) : (
                d.releases.slice(0, 5).map((r) => (
                  <Row
                    key={r.id}
                    onClick={onOpenReleases}
                    lead={<StateIcon state={r.state === 'done' ? 'done' : r.state === 'failed' ? 'error' : 'active'} />}
                    title={r.name}
                    meta={[t('home.releaseTickets', { count: r.tickets }), r.endedAt ? formatDuration(Date.parse(r.endedAt) - Date.parse(r.createdAt)) : ''].filter(Boolean).join(' · ')}
                    side={
                      <span className="flex items-center gap-1.5">
                        <ProjectIcon project={r.project} name={r.projectName} size={14} />
                        {r.projectName}
                      </span>
                    }
                  />
                ))
              )}
            </Card>


          </div>
        </div>
      </div>
      </div>
    </div>
  )
}

// ── The top ───────────────────────────────────────────────────────────────

/** Good morning, and what waits; Jarvis lives behind the whole page. */
function Hero({
  waiting,
  shipped,
  onNewTicket,
  onNewDiscussion,
}: {
  waiting: number
  shipped: number
  onNewTicket: () => void
  onNewDiscussion: () => void
}): React.JSX.Element {
  const h = new Date().getHours()
  const hello = h < 6 ? t('home.hello.night') : h < 12 ? t('home.hello.morning') : h < 18 ? t('home.hello.afternoon') : t('home.hello.evening')
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className="relative flex flex-wrap items-end gap-6 py-4">
      <div className="relative min-w-[16rem] flex-1">
        <p className="text-note font-medium tracking-wide text-muted-foreground uppercase">{date}</p>
        <h1 className="mt-1.5 font-display text-[26px] leading-9 font-medium tracking-tight">{hello}</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {waiting > 0 ? t('home.lead.waiting', { count: waiting }) : t('home.lead.calm', { count: shipped })}
        </p>
      </div>
      <div className="relative flex flex-wrap gap-2">
        <Button variant="outline" className="h-9 gap-2 text-ui" onClick={onNewDiscussion}>
          <MessagesSquare className="size-4" />
          {t('home.newDiscussion')}
        </Button>
        <Button className="h-9 gap-2 text-ui" onClick={onNewTicket}>
          <Plus className="size-4" />
          {t('home.newTicket')}
        </Button>
      </div>
    </div>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: 'attention' }): React.JSX.Element {
  return (
    <GlassCard className={cn('gap-1 px-4 py-3.5', tone === 'attention' && 'border-etat-attention/50 bg-etat-attention-fond dark:border-etat-attention/50 dark:bg-etat-attention-fond')}>
      <span className="flex items-center gap-1.5 text-note text-muted-foreground">
        {tone === 'attention' && <StateIcon state="waitingOnYou" size={12} />}
        {label}
      </span>
      <span className="font-display text-[24px] leading-8 font-medium tabular-nums tracking-tight">{value}</span>
      <span className="truncate text-note text-muted-foreground">{hint}</span>
    </GlassCard>
  )
}

// ── Cards and rows ────────────────────────────────────────────────────────

function Card({
  title,
  count,
  hint,
  action,
  children,
}: {
  title: string
  count?: number
  hint?: string
  action?: { label: string; run: () => void }
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <GlassCard className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {count !== undefined && <span className="font-mono text-note text-muted-foreground">{count}</span>}
        {hint && <CardDescription>· {hint}</CardDescription>}
        <span className="flex-1" />
        {action && (
          <button type="button" onClick={action.run} className="flex items-center gap-1 text-note text-muted-foreground hover:text-foreground">
            {action.label}
            <ArrowRight className="size-3" />
          </button>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </GlassCard>
  )
}

function Row({ lead, title, meta, side, onClick }: { lead: React.ReactNode; title: string; meta?: string; side?: React.ReactNode; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="mx-1.5 flex min-w-0 items-start gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-accent">
      <span className="mt-[3px] flex shrink-0">{lead}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui">{title}</span>
        {meta && <span className="truncate text-note text-muted-foreground">{meta}</span>}
      </span>
      {side && <span className="mt-[2px] flex shrink-0 items-center text-note text-muted-foreground">{side}</span>}
    </button>
  )
}

function Empty({ icon, text }: { icon: StateName; text: string }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3">
      <StateLabel state={icon} showWord={false} muted />
      <span className="text-ui text-muted-foreground">{text}</span>
    </div>
  )
}

// ── When Jarvis worked: fourteen days by hour ─────────────────────────────

/**
 * One square cell per hour of the last fourteen days, lighter as Jarvis answered more: the tissue's
 * ink in five steps (monome's grays), zero left as the empty surface. While something runs, the
 * current hour's cell breathes — the only thing that moves on the page. Hovering a cell says its
 * day, hour and count.
 */
const INK_STEPS = [0, 16, 30, 48, 70, 92]
const ink = (p: number): string => `color-mix(in oklab, var(--foreground) ${p}%, transparent)`

function Heatmap({ activity, busy }: { activity: Record<string, number>; busy: boolean }): React.JSX.Element {
  const days = useMemo(() => {
    const out: { key: string; label: string; weekday: string }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      out.push({ key, label: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), weekday: d.toLocaleDateString('fr-FR', { weekday: 'narrow' }) })
    }
    return out
  }, [])
  const max = Math.max(1, ...Object.values(activity))
  const [hover, setHover] = useState<{ day: string; hour: number; n: number } | null>(null)
  const total = Object.values(activity).reduce((n, x) => n + x, 0)
  const step = (n: number): number => (n === 0 ? 0 : Math.min(5, 1 + Math.floor((n / max) * 4.999)))
  const nowHour = new Date().getHours()
  return (
    <div className="flex flex-col gap-2 px-4 pt-1 pb-2">
      <div className="flex gap-2">
        <div className="flex flex-col justify-between py-[1px] text-micro text-muted-foreground">
          {days.map((d, i) => (
            <span key={d.key} className={cn('h-[14px] leading-[14px]', (days.length - 1 - i) % 2 === 1 && 'invisible')}>
              {i === days.length - 1 ? t('home.today') : d.label}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]" onMouseLeave={() => setHover(null)}>
          {days.map((d, i) => (
            <div key={d.key} className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
              {Array.from({ length: 24 }, (_, h) => {
                const n = activity[`${d.key}|${h}`] ?? 0
                const live = busy && i === days.length - 1 && h === nowHour
                return (
                  <span
                    key={h}
                    onMouseEnter={() => setHover({ day: d.label, hour: h, n })}
                    className={cn('h-[14px]', n === 0 && !live && 'bg-foreground/[0.05]', live && 'anim-case-vit')}
                    style={n || live ? { backgroundColor: ink(INK_STEPS[Math.max(step(n), live ? 3 : 0)]) } : undefined}
                  />
                )
              })}
            </div>
          ))}
          <div className="grid text-micro text-muted-foreground" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h}>{h % 6 === 0 ? `${h} h` : ''}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 text-note text-muted-foreground">
        <span className="min-w-0 flex-1 truncate">
          {hover ? t('home.activityCell', { day: hover.day, hour: hover.hour, count: hover.n }) : t('home.activityTotal', { count: total })}
        </span>
        <span>{t('home.less')}</span>
        {INK_STEPS.map((p) => (
          <span key={p} className="size-[10px]" style={{ backgroundColor: ink(p || 5) }} />
        ))}
        <span>{t('home.more')}</span>
      </div>
    </div>
  )
}

// ── What each ticket weighed ──────────────────────────────────────────────

/**
 * A bar per ticket, its tokens, cut into square cells like the hours above: the session's own part
 * in ink, its subagents' in a lighter ink — two series of one ink, a legend above, the total written
 * at the end of each bar.
 */
const cells = (p: number): React.CSSProperties => ({ backgroundImage: `repeating-linear-gradient(to right, ${ink(p)} 0 10px, transparent 10px 12px)` })

function WeightBars({ tickets, onOpen }: { tickets: HomeTicket[]; onOpen: (id: string) => void }): React.JSX.Element {
  const list = [...tickets].sort((a, b) => b.tokens - a.tokens).slice(0, 8)
  const max = Math.max(1, ...list.map((x) => x.tokens))
  if (list.length === 0) return <Empty icon="pending" text={t('home.weightEmpty')} />
  return (
    <div className="flex flex-col gap-1 px-4 pb-1">
      <div className="mb-1 flex gap-4 text-note text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 bg-foreground/70" />
          {t('home.weightMain')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 bg-foreground/25" />
          {t('home.weightSub')}
        </span>
      </div>
      {list.map((x) => {
        const main = Math.max(0, x.tokens - x.subagentTokens)
        return (
          <button key={x.id} type="button" onClick={() => onOpen(x.id)} title={`${x.title} — ${formatTokens(x.tokens)}`} className="group grid grid-cols-[56px_minmax(0,1fr)_64px] items-center gap-3 rounded-md py-1 text-left hover:bg-accent/60">
            <span className="font-mono text-note text-muted-foreground">{shortId(x.projectName, x.number)}</span>
            <span className="flex h-2.5 min-w-0 gap-[2px]">
              <span className="h-full transition-[width] duration-700" style={{ width: `${(main / max) * 100}%`, ...cells(70) }} />
              {x.subagentTokens > 0 && <span className="h-full transition-[width] duration-700" style={{ width: `${(x.subagentTokens / max) * 100}%`, ...cells(25) }} />}
            </span>
            <span className="text-right font-mono text-note tabular-nums">{formatTokens(x.tokens)}</span>
          </button>
        )
      })}
    </div>
  )
}

// ── Each ticket's way, from request to production ─────────────────────────

/**
 * Each ticket on a shared time axis (the last seven days): a line from its request to its shipping,
 * a square cell at each end — hollow while it isn't in production. Hovering says its dates and its lead time.
 */
function Paths({ tickets, onOpen }: { tickets: HomeTicket[]; onOpen: (id: string) => void }): React.JSX.Element {
  const now = Date.now()
  const start = now - 7 * 24 * 3600_000
  const list = [...tickets].filter((x) => Date.parse(x.createdAt) > start || x.shippedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-8)
  if (list.length === 0) return <Empty icon="pending" text={t('home.pathsEmpty')} />
  const pos = (ms: number): number => Math.max(0, Math.min(100, ((ms - start) / (now - start)) * 100))
  const ticks = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(start + i * 24 * 3600_000)
    return { at: pos(d.getTime()), label: d.toLocaleDateString('fr-FR', { weekday: 'short' }) }
  })
  return (
    <div className="flex flex-col gap-1 px-4 pb-2">
      {list.map((x) => {
        const a = pos(Date.parse(x.createdAt))
        const end = x.shippedAt ? Date.parse(x.shippedAt) : now
        const b = pos(end)
        return (
          <button
            key={x.id}
            type="button"
            onClick={() => onOpen(x.id)}
            title={`${x.title}\n${x.shippedAt ? t('home.pathShipped', { lead: formatDuration(end - Date.parse(x.createdAt)) }) : t('home.pathOpen')}`}
            className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 rounded-md py-1.5 text-left hover:bg-accent/60"
          >
            <span className="font-mono text-note text-muted-foreground">{shortId(x.projectName, x.number)}</span>
            <span className="relative h-3">
              <span className="absolute inset-y-[5px] inset-x-0 bg-foreground/[0.06]" />
              <span className={cn('absolute inset-y-[5px]', x.shipped ? 'bg-etat-succes/70' : 'bg-etat-actif/60')} style={{ left: `${a}%`, width: `${Math.max(0.8, b - a)}%` }} />
              <span className="absolute top-[2px] size-2 -translate-x-1/2 outline-2 outline-surface-panneau bg-foreground/70" style={{ left: `${a}%` }} />
              <span
                className={cn('absolute top-[1px] size-2.5 -translate-x-1/2', x.shipped ? 'bg-etat-succes outline-2 outline-surface-panneau' : 'border-2 border-etat-actif bg-surface-panneau')}
                style={{ left: `${b}%` }}
              />
            </span>
          </button>
        )
      })}
      <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-3">
        <span />
        <span className="relative h-4 text-micro text-muted-foreground">
          {ticks.map((k) => (
            <span key={k.at} className="absolute -translate-x-1/2" style={{ left: `${k.at}%` }}>
              {k.label}
            </span>
          ))}
        </span>
      </div>
      <div className="mt-1 flex gap-4 text-note text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2 bg-foreground/70" />
          {t('home.pathRequest')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 bg-etat-succes" />
          {t('home.pathProd')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 border-2 border-etat-actif" />
          {t('home.pathNotYet')}
        </span>
      </div>
    </div>
  )
}

// ── Small helpers ─────────────────────────────────────────────────────────

const median = (l: number[]): number => {
  const s = [...l].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

/** « il y a 2 h »: how long ago, as people say it. */
function ago(iso: string): string {
  const ms = Date.now() - Date.parse(iso)
  const min = Math.round(ms / 60_000)
  if (min < 1) return t('home.ago.now')
  if (min < 60) return t('home.ago.minutes', { count: min })
  const h = Math.round(min / 60)
  if (h < 24) return t('home.ago.hours', { count: h })
  return t('home.ago.days', { count: Math.round(h / 24) })
}


/** What waits on you, counted by kind: « 1 question · 2 tickets à tester ». */
function waitingHint(w: HomeData['waiting']): string {
  const questions = w.filter((x) => x.kind === 'question').length
  const demos = w.filter((x) => x.kind === 'demo').length
  return [
    questions ? t('home.stats.waitingQuestions', { count: questions }) : '',
    demos ? t('home.stats.waitingDemos', { count: demos }) : '',
  ].filter(Boolean).join(' · ')
}
