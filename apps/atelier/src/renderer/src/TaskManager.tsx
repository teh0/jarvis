import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { formatDuration, formatTokens } from '../../shared/format'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dot } from './ChatThread'
import { PaneTitle } from './MissionDashboard'
import { Activity, Bot, Rocket, Screen, Stop } from '@/components/design/icons'
import { EmptyState } from '@/components/bureau/pane'
import { nameOf, resetIn } from './lib/plan'

type Tasks = Awaited<ReturnType<Window['atelier']['tasks']>>
type Plan = Awaited<ReturnType<Window['atelier']['footer']>>['plan']

/** « 812 Mo », « 1,2 Go ». */
const size = (bytes: number): string =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go` : `${Math.max(0, Math.round(bytes / 1024 ** 2))} Mo`
const dollars = (n: number): string => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`

/** How many readings the graph keeps: two minutes, one every two seconds. */
const HISTORY = 60

const MISSION_COLS = 'grid-cols-[minmax(0,1.6fr)_100px_80px_72px_72px]'
const AGENT_COLS = 'grid-cols-[120px_minmax(0,1.4fr)_minmax(0,1fr)_64px]'

/** A head row over a list: the columns' names in mono grey. */
function HeadRow({ cols, children }: { cols: string; children: React.ReactNode }): React.JSX.Element {
  return <div className={cn('grid h-8 shrink-0 items-center gap-3 px-5 font-mono text-caption font-medium tracking-[0.08em] uppercase text-[var(--bureau-ink-faint)]', cols)}>{children}</div>
}

/**
 * Jarvis's task manager (Theo, 2026-10-23: « un gestionnaire de tâches à l'ancienne pour voir la consommation de RAM et
 * un détail par mission »), in the bureau's language: « Missions » — every open conversation as a row, its state in a
 * word with its dot, its memory, its tokens and cost in mono, « Fin de tâche » to stop it (reopened, it resumes);
 * « Agents » — those at work, their step and time; « Performances » — the memory over two minutes and the AI plan's
 * windows. Read every two seconds.
 */
export default function TaskManager({ onOpen }: { onOpen: (project: string, session: string) => void }): React.JSX.Element {
  const [d, setD] = useState<Tasks | null>(null)
  const [plan, setPlan] = useState<Plan>([])
  const [selected, setSelected] = useState<string | null>(null)
  const history = useRef<number[]>([])
  const [, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.tasks().then((x) => {
        if (!alive) return
        history.current = [...history.current, x.totalBytes].slice(-HISTORY)
        setD(x)
        setTick((n) => n + 1)
      })
    read()
    void window.atelier.footer?.().then((f) => alive && setPlan(f.plan))
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  const sessions = d?.sessions ?? []
  const agents = sessions.flatMap((s) => s.agents.map((a) => ({ ...a, mission: s.title || t('bureau.discussion'), project: s.projectName })))
  const picked = sessions.find((s) => s.key === selected)
  const now = Date.now()

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)] text-body text-[var(--bureau-ink)]">
      <Tabs defaultValue="missions" className="min-h-0 flex-1">
        <TabsList className="px-3">
          <TabsTrigger value="missions">
            <Rocket className="size-3.5" aria-hidden />
            {t('taskManager.missions')}
          </TabsTrigger>
          <TabsTrigger value="agents">
            <Bot className="size-3.5" aria-hidden />
            {t('taskManager.agents')}
          </TabsTrigger>
          <TabsTrigger value="perf">
            <Activity className="size-3.5" aria-hidden />
            {t('taskManager.performance')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="missions" className="flex min-h-0 flex-1 flex-col">
          <HeadRow cols={MISSION_COLS}>
            <span>{t('taskManager.colTask')}</span>
            <span>{t('taskManager.colState')}</span>
            <span className="text-right">{t('taskManager.colMemory')}</span>
            <span className="text-right">{t('taskManager.colTokens')}</span>
            <span className="text-right">{t('taskManager.colCost')}</span>
          </HeadRow>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
            <div className={cn('grid h-9 shrink-0 items-center gap-3 px-3 text-[var(--bureau-ink-muted)]', MISSION_COLS)}>
              <span>Jarvis</span>
              <span className="flex items-center gap-2 font-mono text-small">
                <Dot state="neutral" />
                {t('taskManager.system')}
              </span>
              <span className="text-right font-mono text-small tabular-nums">{size(d?.jarvisBytes ?? 0)}</span>
              <span className="text-right font-mono text-small">—</span>
              <span className="text-right font-mono text-small">—</span>
            </div>
            {sessions.map((s) => {
              const waits = s.state === 'asks'
              const works = !waits && (s.busy || s.agents.length > 0)
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSelected(s.key)}
                  onDoubleClick={() => onOpen(s.project, s.session)}
                  data-on={selected === s.key ? '' : undefined}
                  className={cn('bureau-rang grid h-9 w-full shrink-0 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 text-left outline-none focus-visible:bg-[var(--bureau-survol)]', MISSION_COLS)}
                >
                  <span className="min-w-0 truncate">
                    <span className={cn('font-medium', selected === s.key ? 'text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>{s.title || t('bureau.discussion')}</span>
                    <span className="font-mono text-small text-[var(--bureau-ink-faint)]"> · {s.projectName}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-2 font-mono text-small">
                    <Dot state={waits ? 'attention' : works ? 'active' : 'neutral'} />
                    <span className={cn('truncate', waits ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>{waits ? t('taskManager.waits') : works ? t('taskManager.working') : t('taskManager.idle')}</span>
                  </span>
                  <span className="text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums" title={s.bytes ? undefined : t('taskManager.asleepTitle')}>
                    {s.bytes ? size(s.bytes) : t('taskManager.asleep')}
                  </span>
                  <span className="text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{formatTokens(s.tokens)}</span>
                  <span className="text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{dollars(s.cost)}</span>
                </button>
              )
            })}
            {sessions.length === 0 && <EmptyState icon={Rocket}>{t('taskManager.none')}</EmptyState>}
          </div>
          <div className="flex h-12 shrink-0 items-center justify-end gap-2 border-t border-[var(--bureau-filet)] px-4">
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled={!picked} onClick={() => picked && onOpen(picked.project, picked.session)}>
              <Screen />
              {t('taskManager.switchTo')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!picked}
              title={t('taskManager.endTitle')}
              onClick={() => {
                if (picked) void window.atelier.endTask(picked.key)
                setSelected(null)
              }}
            >
              <Stop />
              {t('taskManager.end')}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="agents" className="flex min-h-0 flex-1 flex-col">
          <HeadRow cols={AGENT_COLS}>
            <span>{t('taskManager.colAgent')}</span>
            <span>{t('taskManager.colWork')}</span>
            <span>{t('taskManager.colMission')}</span>
            <span className="text-right">{t('taskManager.colTime')}</span>
          </HeadRow>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
            {agents.map((a) => (
              <div key={a.id} className={cn('bureau-rang grid h-9 shrink-0 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3', AGENT_COLS)}>
                <span className="flex min-w-0 items-center gap-2 font-mono text-small">
                  <Dot state="active" />
                  <span className="truncate">{a.agent || 'agent'}</span>
                </span>
                <span className="truncate text-[var(--reading-foreground)]">{a.description}</span>
                <span className="truncate font-mono text-small text-[var(--bureau-ink-muted)]">
                  {a.mission} · {a.project}
                </span>
                <span className="text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{formatDuration(Math.max(0, now - Date.parse(a.startedAt)))}</span>
              </div>
            ))}
            {agents.length === 0 && <EmptyState icon={Bot}>{t('taskManager.noAgent')}</EmptyState>}
          </div>
        </TabsContent>

        <TabsContent value="perf" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto py-2 pb-4">
          <section className="flex flex-col">
            <PaneTitle>{t('taskManager.memoryHistory')}</PaneTitle>
            <div className="px-4">
              <MemoryGraph values={history.current} />
              <span className="mt-1 block text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{size(d?.totalBytes ?? 0)}</span>
            </div>
          </section>
          <section className="flex flex-col">
            <PaneTitle>{t('taskManager.plan')}</PaneTitle>
            <div className="flex flex-col gap-2 px-4">
              {plan.map((w) => (
                <div key={`${w.kind}:${w.label}`} className="grid h-8 grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="truncate text-[var(--reading-foreground)]">{nameOf(w)}</span>
                  <span className="bureau-jauge !w-full" data-ton={w.severity === 'critical' ? 'danger' : w.severity === 'warning' ? 'attention' : undefined}>
                    <i style={{ width: `${Math.min(100, w.percent)}%` }} />
                  </span>
                  <span className="font-mono text-small text-[var(--bureau-ink-muted)] whitespace-nowrap tabular-nums">
                    {w.percent} % · {resetIn(w.resetsAt)}
                  </span>
                </div>
              ))}
              {plan.length === 0 && <span className="text-small text-[var(--bureau-ink-muted)]">{t('bureau.aiNone')}</span>}
            </div>
          </section>
        </TabsContent>
      </Tabs>
      <div className="flex h-8 shrink-0 items-center gap-4 border-t border-[var(--bureau-filet)] px-5 font-mono text-small text-[var(--bureau-ink-muted)]">
        <span>{t('taskManager.statusMissions', { count: sessions.length })}</span>
        <span>{t('taskManager.statusAgents', { count: agents.length })}</span>
        <span>{t('taskManager.statusMemory', { size: size(d?.totalBytes ?? 0) })}</span>
      </div>
    </div>
  )
}

/** The memory over two minutes: one line in the active hue on a well, a faint grid behind it, scrolling as it reads. */
function MemoryGraph({ values }: { values: number[] }): React.JSX.Element {
  const W = 400
  const H = 110
  const max = Math.max(1, ...values) * 1.15
  const step = W / (HISTORY - 1)
  const offset = HISTORY - values.length
  const points = values.map((v, i) => `${((offset + i) * step).toFixed(1)},${(H - (v / max) * H).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[120px] w-full rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)]" role="img" aria-label={t('taskManager.memoryHistory')}>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={`v${i}`} x1={(i + 1) * (W / 10)} x2={(i + 1) * (W / 10)} y1={0} y2={H} className="stroke-[var(--bureau-filet-pale)]" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <line key={`h${i}`} x1={0} x2={W} y1={(i + 1) * (H / 5)} y2={(i + 1) * (H / 5)} className="stroke-[var(--bureau-filet-pale)]" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {values.length > 1 && <polyline points={points} fill="none" className="stroke-[var(--state-active)]" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}
