import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Activity, Clock, Rocket, type LucideIcon } from '@/components/design/icons'
import { ProjectSquare } from './projectSquare'
import { WidgetFrame } from './widgetFrame'

const DAY = 86_400_000

/**
 * What lives right now, every project at once (Theo, 2026-10-26: « un widget pour la liste des conversations/missions
 * en cours et un autre pour le récap de l'activité de cette semaine »): the missions not done — what waits on you
 * first, its reason in amber (a question, to test, a release to validate), then what works in blue, then what is
 * talked —, and the discussions a session is open in. A row: its project's square, its title, its state at the
 * right; a click opens its window. Nothing alive: one grey line.
 */
export function NowWidget({ home, onOpen }: { home: HomeData | null; onOpen: (project: string, session: string) => void }): React.JSX.Element | null {
  if (!home) return null
  const reason = (session: string): string => {
    const w = home.waiting.find((x) => x.session === session)
    return w ? t(`mission.wait.${w.kind === 'demo' ? 'test' : w.kind}` as Parameters<typeof t>[0]) : ''
  }
  const rank = (session: string, state: string, status: string): number => (reason(session) || state === 'asks' ? 0 : state === 'working' || status === 'running' ? 1 : 2)
  const missions = home.missions
    .filter((m) => m.status !== 'done')
    .sort((a, b) => rank(a.session, a.state, a.status) - rank(b.session, b.state, b.status))
  const talks = home.discussions.filter((d) => d.alive)
  const rows = [
    ...missions.map((m) => {
      const why = reason(m.session) || (m.state === 'asks' ? t('mission.wait.question') : '')
      return { key: m.id, project: m.project, projectName: m.projectName, session: m.session, title: m.title || t('mission.untitled'), state: why || (m.state === 'working' || m.status === 'running' ? t('mission.state.running').toLowerCase() : t('mission.state.discussion').toLowerCase()), tone: why ? 'attention' : m.state === 'working' || m.status === 'running' ? 'active' : 'quiet' }
    }),
    ...talks.map((d) => ({ key: d.session, project: d.project, projectName: d.projectName, session: d.session, title: d.title || t('missions.untitled'), state: t('bureau.now.discussion'), tone: 'quiet' })),
  ].slice(0, 7)
  return (
    <WidgetFrame id="now" icon={Activity} title={t('bureau.now.title')} lead={t('bureau.now.lead')}>
      {rows.length === 0 ? (
        <p className="px-4 py-3 text-body text-[var(--bureau-ink-muted)]">{t('bureau.now.none')}</p>
      ) : (
        <ul className="flex flex-col py-1">
          {rows.map((r) => (
            <li key={r.key}>
              <button type="button" onClick={() => onOpen(r.project, r.session)} title={r.projectName} className="bureau-rang flex h-9 w-full min-w-0 items-center gap-2.5 px-4 text-left text-body">
                <ProjectSquare project={r.project} name={r.projectName} size={18} />
                <span className="min-w-0 flex-1 truncate text-[var(--reading-foreground)]">{r.title}</span>
                <span className={cn('shrink-0 text-small font-medium', r.tone === 'attention' ? 'text-state-attention-text' : r.tone === 'active' ? 'text-state-active-text' : 'font-normal text-[var(--bureau-ink-faint)]')}>{r.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  )
}

/**
 * The week's activity, every project at once: two big figures in Martian Mono under their icons — tickets shipped in
 * seven days, hours Jarvis worked —, the last tickets shipped with their project's square (a click opens the project),
 * and when Jarvis worked, a cell per hour over seven days, the current hour breathing, as the home page of 2026-10-22
 * drew it.
 */
export function WeekWidget({ home, now = Date.now(), onProject }: { home: HomeData | null; now?: number; onProject: (project: string) => void }): React.JSX.Element | null {
  if (!home) return null
  const shipped = home.tickets.filter((x) => x.shipped && x.shippedAt && now - Date.parse(x.shippedAt) < 7 * DAY).sort((a, b) => (b.shippedAt ?? '').localeCompare(a.shippedAt ?? ''))
  const days = Array.from({ length: 7 }, (_, k) => new Date(now - (6 - k) * DAY))
  const hours = days.reduce((n, d) => n + Array.from({ length: 24 }, (_, h) => home.activity[slot(d, h)] ?? 0).filter((v) => v > 0).length, 0)
  return (
    <WidgetFrame id="week" icon={Clock} title={t('bureau.week.title')} lead={t('bureau.week.lead')}>
      <div className="grid grid-cols-2 divide-x divide-[color-mix(in_oklab,var(--bureau-filet)_70%,transparent)] border-b border-[color-mix(in_oklab,var(--bureau-filet)_70%,transparent)]">
        <Figure icon={Rocket} n={shipped.length} label={t('bureau.week.shipped')} />
        <Figure icon={Clock} n={hours} label={t('bureau.week.hoursWorked')} />
      </div>
      {shipped.length > 0 && (
        <div className="flex flex-col border-b border-[color-mix(in_oklab,var(--bureau-filet)_70%,transparent)] py-2">
          <span className="flex items-center gap-2 px-4 pb-1 font-mono text-small text-[var(--bureau-ink-muted)]">
            <Rocket className="size-3.5" />
            {t('bureau.week.lastShipped')}
          </span>
          <ul className="flex flex-col">
            {shipped.slice(0, 4).map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => onProject(x.project)} title={x.projectName} className="bureau-rang flex h-9 w-full min-w-0 items-center gap-2.5 px-4 text-left text-body">
                  <ProjectSquare project={x.project} name={x.projectName} size={18} />
                  <span className="min-w-0 flex-1 truncate text-[var(--reading-foreground)]">{x.title}</span>
                  <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{shortId(x.projectName, x.number)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Hours activity={home.activity} days={days} now={now} />
    </WidgetFrame>
  )
}

/** « 2026-10-14|9 »: a local day and hour, as the main process keys the activity (home.ts, `slotOf`). */
const slot = (d: Date, h: number): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}|${h}`

/** A big figure, as the home page's cards drew them: its icon, the figure in Martian Mono, its word under it in grey. */
function Figure({ icon: Icon, n, label }: { icon: LucideIcon; n: number; label: string }): React.JSX.Element {
  return (
    <span className="flex flex-col gap-0.5 px-4 py-3">
      <Icon className="mb-1 size-3.5 text-[var(--bureau-ink-muted)]" />
      <span className="font-display text-[24px] leading-8 font-medium tracking-tight text-[var(--strong-foreground)] tabular-nums">{n}</span>
      <span className="text-small text-[var(--bureau-ink-muted)]">{label}</span>
    </span>
  )
}

/** When Jarvis worked: a cell per hour over the last seven days, lit by how much it answered, the current hour breathing. */
function Hours({ activity, days, now }: { activity: Record<string, number>; days: Date[]; now: number }): React.JSX.Element {
  const most = Math.max(1, ...Object.values(activity))
  const hour = new Date(now).getHours()
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <span className="flex items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
        <Clock className="size-3.5" />
        {t('bureau.week.hours')}
      </span>
      <div className="grid grid-rows-7 gap-[2px]" aria-hidden>
        {days.map((d, r) => (
          <div key={r} className="grid grid-cols-24 gap-[2px]">
            {Array.from({ length: 24 }, (_, h) => {
              const v = activity[slot(d, h)] ?? 0
              const live = r === 6 && h === hour
              return <i key={h} className={cn('block aspect-square rounded-[1.3px]', live && 'animate-pulse motion-reduce:animate-none')} style={{ background: v > 0 ? `color-mix(in oklab, var(--strong-foreground) ${Math.round(18 + (v / most) * 70)}%, transparent)` : 'rgb(255 255 255 / 0.05)' }} />
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
