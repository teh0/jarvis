import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { formatDuration, formatTokens } from '../../shared/format'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { nameOf, resetIn } from './lib/plan'

type Tasks = Awaited<ReturnType<Window['atelier']['tasks']>>
type Plan = Awaited<ReturnType<Window['atelier']['footer']>>['plan']

/** « 812 Mo », « 1,2 Go ». */
const size = (bytes: number): string =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go` : `${Math.max(0, Math.round(bytes / 1024 ** 2))} Mo`
const dollars = (n: number): string => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`

/** How many readings the graph keeps: two minutes, one every two seconds. */
const HISTORY = 60

/**
 * Jarvis's task manager (Theo, 2026-10-23: « un gestionnaire de tâches à l'ancienne pour voir la consommation de RAM et
 * un détail par mission »), as Windows XP's: « Missions » — every open conversation, its state, its memory, its tokens
 * and cost, « Fin de tâche » to stop it (reopened, it resumes); « Agents » — those at work, their step and time;
 * « Performances » — the memory over two minutes, green on black, and the AI plan's windows. Read every two seconds.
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
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-gris-chaud)]/40 text-[12px]">
      <Tabs defaultValue="missions" className="min-h-0 flex-1 px-2 pt-2">
        <TabsList className="h-7 border-[var(--bureau-bord-gris-fonce)]">
          <TabsTrigger value="missions">{t('taskManager.missions')}</TabsTrigger>
          <TabsTrigger value="agents">{t('taskManager.agents')}</TabsTrigger>
          <TabsTrigger value="perf">{t('taskManager.performance')}</TabsTrigger>
        </TabsList>

        <TabsContent value="missions" className="flex min-h-0 flex-1 flex-col gap-2 pt-2">
          <div className="min-h-0 flex-1 overflow-y-auto border border-[var(--bureau-bord-xp)] bg-[var(--bureau-fenetre)]">
            <table className="w-full border-collapse text-left tabular-nums">
              <thead className="sticky top-0 bg-[image:var(--bureau-entete-table)] text-[11.5px] text-[var(--bureau-encre-bandeau)]">
                <tr>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 font-normal">{t('taskManager.colTask')}</th>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 font-normal">{t('taskManager.colState')}</th>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 text-right font-normal">{t('taskManager.colMemory')}</th>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 text-right font-normal">{t('taskManager.colTokens')}</th>
                  <th className="border-b border-[var(--bureau-filet)] px-2 py-1 text-right font-normal">{t('taskManager.colCost')}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-[var(--bureau-encre-douce)]">
                  <td className="px-2 py-0.5">Jarvis</td>
                  <td className="px-2 py-0.5">{t('taskManager.system')}</td>
                  <td className="px-2 py-0.5 text-right">{size(d?.jarvisBytes ?? 0)}</td>
                  <td className="px-2 py-0.5 text-right">—</td>
                  <td className="px-2 py-0.5 text-right">—</td>
                </tr>
                {sessions.map((s) => (
                  <tr
                    key={s.key}
                    onClick={() => setSelected(s.key)}
                    onDoubleClick={() => onOpen(s.project, s.session)}
                    className={cn('cursor-default', selected === s.key ? 'bg-[var(--bureau-highlight)] text-[var(--bureau-sur-couleur)]' : 'hover:bg-[var(--bureau-survol)]')}
                  >
                    <td className="max-w-0 truncate px-2 py-0.5">
                      {s.title || t('bureau.discussion')} <span className={selected === s.key ? 'text-[var(--bureau-sur-couleur)]/75' : 'text-[var(--bureau-encre-pale)]'}>· {s.projectName}</span>
                    </td>
                    <td className="px-2 py-0.5 whitespace-nowrap">{s.state === 'asks' ? t('taskManager.waits') : s.busy || s.agents.length ? t('taskManager.working') : t('taskManager.idle')}</td>
                    <td className="px-2 py-0.5 text-right whitespace-nowrap" title={s.bytes ? undefined : t('taskManager.asleepTitle')}>
                      {s.bytes ? size(s.bytes) : t('taskManager.asleep')}
                    </td>
                    <td className="px-2 py-0.5 text-right whitespace-nowrap">{formatTokens(s.tokens)}</td>
                    <td className="px-2 py-0.5 text-right whitespace-nowrap">{dollars(s.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {sessions.length === 0 && <p className="px-2 py-3 text-[var(--bureau-encre-douce)] italic">{t('taskManager.none')}</p>}
          </div>
          <div className="flex justify-end gap-1.5 pb-2">
            <Button variant="gel" size="xs" className="h-[23px] px-3 text-[11.5px]" disabled={!picked} onClick={() => picked && onOpen(picked.project, picked.session)}>
              {t('taskManager.switchTo')}
            </Button>
            <Button
              variant="gel"
              size="xs"
              className="h-[23px] px-3 text-[11.5px]"
              disabled={!picked}
              title={t('taskManager.endTitle')}
              onClick={() => {
                if (picked) void window.atelier.endTask(picked.key)
                setSelected(null)
              }}
            >
              {t('taskManager.end')}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="agents" className="flex min-h-0 flex-1 flex-col pt-2 pb-2">
          <div className="min-h-0 flex-1 overflow-y-auto border border-[var(--bureau-bord-xp)] bg-[var(--bureau-fenetre)]">
            <table className="w-full border-collapse text-left tabular-nums">
              <thead className="sticky top-0 bg-[image:var(--bureau-entete-table)] text-[11.5px] text-[var(--bureau-encre-bandeau)]">
                <tr>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 font-normal">{t('taskManager.colAgent')}</th>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 font-normal">{t('taskManager.colWork')}</th>
                  <th className="border-r border-b border-[var(--bureau-filet)] px-2 py-1 font-normal">{t('taskManager.colMission')}</th>
                  <th className="border-b border-[var(--bureau-filet)] px-2 py-1 text-right font-normal">{t('taskManager.colTime')}</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id} className="hover:bg-[var(--bureau-survol)]">
                    <td className="px-2 py-0.5 font-mono whitespace-nowrap">{a.agent || 'agent'}</td>
                    <td className="max-w-0 truncate px-2 py-0.5">{a.description}</td>
                    <td className="max-w-0 truncate px-2 py-0.5 text-[var(--bureau-encre-douce)]">{a.mission} · {a.project}</td>
                    <td className="px-2 py-0.5 text-right font-mono whitespace-nowrap">{formatDuration(Math.max(0, now - Date.parse(a.startedAt)))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {agents.length === 0 && <p className="px-2 py-3 text-[var(--bureau-encre-douce)] italic">{t('taskManager.noAgent')}</p>}
          </div>
        </TabsContent>

        <TabsContent value="perf" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-2 pb-2">
          <fieldset className="border border-[var(--bureau-filet)] px-2 pb-2">
            <legend className="px-1 text-[var(--bureau-encre-bandeau)]">{t('taskManager.memoryHistory')}</legend>
            <MemoryGraph values={history.current} />
            <span className="mt-1 block text-right font-mono text-[11px] text-[var(--bureau-encre-douce)]">{size(d?.totalBytes ?? 0)}</span>
          </fieldset>
          <fieldset className="border border-[var(--bureau-filet)] px-2 pb-2">
            <legend className="px-1 text-[var(--bureau-encre-bandeau)]">{t('taskManager.plan')}</legend>
            <div className="grid gap-2">
              {plan.map((w) => (
                <div key={`${w.kind}:${w.label}`} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-2">
                  <span>{nameOf(w)}</span>
                  <span className="h-3 overflow-hidden border border-[var(--bureau-bord-xp)] bg-[var(--bureau-fenetre)] p-px">
                    <span
                      className={cn('block h-full', w.severity === 'critical' ? 'bg-[image:var(--bureau-jauge-danger)]' : w.severity === 'warning' ? 'bg-[image:var(--bureau-jauge-attention)]' : 'bg-[image:var(--bureau-jauge-ok)]')}
                      style={{ width: `${Math.min(100, w.percent)}%` }}
                    />
                  </span>
                  <span className="font-mono text-[11px] whitespace-nowrap">
                    {w.percent} % · {resetIn(w.resetsAt)}
                  </span>
                </div>
              ))}
            </div>
          </fieldset>
        </TabsContent>
      </Tabs>
      <div className="flex shrink-0 gap-4 border-t border-[var(--bureau-filet)] bg-[image:var(--bureau-statut-taches)] px-2 py-0.5 text-[11px] text-[var(--bureau-encre-douce)]">
        <span>{t('taskManager.statusMissions', { count: sessions.length })}</span>
        <span>{t('taskManager.statusAgents', { count: agents.length })}</span>
        <span>{t('taskManager.statusMemory', { size: size(d?.totalBytes ?? 0) })}</span>
      </div>
    </div>
  )
}

/** The memory over two minutes, Windows XP's graph: a green line on a black grid that scrolls. */
function MemoryGraph({ values }: { values: number[] }): React.JSX.Element {
  const W = 400
  const H = 110
  const max = Math.max(1, ...values) * 1.15
  const step = W / (HISTORY - 1)
  const offset = HISTORY - values.length
  const points = values.map((v, i) => `${((offset + i) * step).toFixed(1)},${(H - (v / max) * H).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[120px] w-full bg-[var(--bureau-graphe)]" role="img" aria-label={t('taskManager.memoryHistory')}>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={`v${i}`} x1={(i + 1) * (W / 10)} x2={(i + 1) * (W / 10)} y1={0} y2={H} className="stroke-[var(--bureau-graphe-grille)]" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <line key={`h${i}`} x1={0} x2={W} y1={(i + 1) * (H / 5)} y2={(i + 1) * (H / 5)} className="stroke-[var(--bureau-graphe-grille)]" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {values.length > 1 && <polyline points={points} fill="none" className="stroke-[var(--bureau-graphe-trait)]" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}
