import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Activity, Clock, Notification, Rocket, type LucideIcon } from '@/components/design/icons'
import { ProjectSquare } from './projectSquare'

const DAY = 86_400_000

/**
 * The desktop's one widget (Theo, 2026-10-26: « des widgets sur le bureau pour avoir un aperçu […] », « Cette semaine »
 * chosen): what no window shows, every project at once — three big figures in Martian Mono (shipped in seven days, at
 * work, waiting on you, amber when it is not zero), what waits on you a line each, the last tickets shipped, and when
 * Jarvis worked, a cell per hour over seven days, as the home page of 2026-10-22 drew it. A line opens its mission
 * or its project. On the glass of a card, a 1 px rule, at the desktop's top right.
 */
export function WeekWidget({
  home,
  now = Date.now(),
  onMission,
  onProject,
  className,
}: {
  home: HomeData | null
  now?: number
  onMission: (project: string, session: string) => void
  onProject: (project: string) => void
  className?: string
}): React.JSX.Element | null {
  if (!home) return null
  const shipped = home.tickets.filter((x) => x.shipped && x.shippedAt && now - Date.parse(x.shippedAt) < 7 * DAY).sort((a, b) => (b.shippedAt ?? '').localeCompare(a.shippedAt ?? ''))
  const running = home.missions.filter((m) => m.state === 'working' || (m.status === 'running' && m.state !== 'asks')).length
  const waiting = home.waiting
  return (
    <section className={cn('flex w-[320px] flex-col border border-[var(--bureau-filet)] bg-[color-mix(in_oklab,var(--bureau-fenetre)_88%,transparent)] backdrop-blur-md', className)} aria-label={t('bureau.week.title')}>
      <header className="flex h-10 items-center gap-2 border-b border-[var(--bureau-filet)] px-4">
        <span className="text-body font-semibold text-[var(--strong-foreground)]">{t('bureau.week.title')}</span>
        <span className="text-small text-[var(--bureau-ink-muted)]">· {t('bureau.week.lead')}</span>
      </header>
      <div className="grid grid-cols-3 divide-x divide-[var(--bureau-filet)] border-b border-[var(--bureau-filet)]">
        <Figure icon={Rocket} n={shipped.length} label={t('bureau.week.shipped')} />
        <Figure icon={Activity} n={running} label={t('bureau.week.running')} />
        <Figure icon={Notification} n={waiting.length} label={t('bureau.week.waiting')} amber={waiting.length > 0} />
      </div>
      {waiting.length > 0 && (
        <List icon={Notification} title={t('bureau.week.waiting')}>
          {waiting.slice(0, 4).map((w) => (
            // What it waits on you for, in amber: two lines of the same mission say two different things.
            <Line key={`${w.mission}:${w.kind}:${w.label}`} project={w.project} projectName={w.projectName} onClick={() => onMission(w.project, w.session)} fact={t(`mission.wait.${w.kind === 'demo' ? 'test' : w.kind}` as Parameters<typeof t>[0])} amber>
              {w.label}
            </Line>
          ))}
        </List>
      )}
      {shipped.length > 0 && (
        <List icon={Rocket} title={t('bureau.week.lastShipped')}>
          {shipped.slice(0, 4).map((x) => (
            <Line key={x.id} project={x.project} projectName={x.projectName} onClick={() => onProject(x.project)} fact={shortId(x.projectName, x.number)}>
              {x.title}
            </Line>
          ))}
        </List>
      )}
      <Hours activity={home.activity} now={now} />
    </section>
  )
}

/** A big figure, as the home page's cards drew them: its icon, the figure in Martian Mono, its word under it in grey. */
function Figure({ icon: Icon, n, label, amber = false }: { icon: LucideIcon; n: number; label: string; amber?: boolean }): React.JSX.Element {
  return (
    <span className="flex flex-col gap-0.5 px-4 py-3">
      <Icon className={cn('mb-1 size-3.5', amber ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')} />
      <span className={cn('font-display text-[24px] leading-8 font-medium tracking-tight tabular-nums', amber ? 'text-state-attention-text' : 'text-[var(--strong-foreground)]')}>{n}</span>
      <span className="text-small text-[var(--bureau-ink-muted)]">{label}</span>
    </span>
  )
}

function List({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col border-b border-[var(--bureau-filet)] py-2">
      <span className="flex items-center gap-2 px-4 pb-1 font-mono text-small text-[var(--bureau-ink-muted)]">
        <Icon className="size-3.5" />
        {title}
      </span>
      <ul className="flex flex-col">{children}</ul>
    </div>
  )
}

/** A line: its project's square, its words, its fact at the right (amber when it waits on you); a click opens it. */
function Line({ children, project, projectName, fact, amber = false, onClick }: { children: React.ReactNode; project: string; projectName: string; fact: string; amber?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <li>
      <button type="button" onClick={onClick} title={projectName} className="bureau-rang flex h-9 w-full min-w-0 items-center gap-2.5 px-4 text-left text-body">
        <ProjectSquare project={project} name={projectName} size={18} />
        <span className="min-w-0 flex-1 truncate text-[var(--reading-foreground)]">{children}</span>
        <span className={cn('shrink-0 text-small', amber ? 'font-medium text-state-attention-text' : 'font-mono text-[var(--bureau-ink-faint)]')}>{fact}</span>
      </button>
    </li>
  )
}

/** When Jarvis worked: a cell per hour over the last seven days, lit by how much it answered, the current hour breathing. */
function Hours({ activity, now }: { activity: Record<string, number>; now: number }): React.JSX.Element {
  const days = Array.from({ length: 7 }, (_, k) => new Date(now - (6 - k) * DAY))
  const key = (d: Date, h: number): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}|${h}`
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
              const v = activity[key(d, h)] ?? 0
              const live = r === 6 && h === hour
              return <i key={h} className={cn('block aspect-square', live && 'animate-pulse motion-reduce:animate-none')} style={{ background: v > 0 ? `color-mix(in oklab, var(--strong-foreground) ${Math.round(18 + (v / most) * 70)}%, transparent)` : 'rgb(255 255 255 / 0.05)' }} />
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
