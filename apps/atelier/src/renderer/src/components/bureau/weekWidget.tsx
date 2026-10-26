import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'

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
        <Figure n={shipped.length} label={t('bureau.week.shipped')} />
        <Figure n={running} label={t('bureau.week.running')} />
        <Figure n={waiting.length} label={t('bureau.week.waiting')} amber={waiting.length > 0} />
      </div>
      {waiting.length > 0 && (
        <List title={t('bureau.week.waiting')}>
          {waiting.slice(0, 4).map((w) => (
            <Line key={`${w.mission}:${w.kind}:${w.label}`} onClick={() => onMission(w.project, w.session)} fact={w.projectName} amber>
              {w.label}
            </Line>
          ))}
        </List>
      )}
      {shipped.length > 0 && (
        <List title={t('bureau.week.lastShipped')}>
          {shipped.slice(0, 4).map((x) => (
            <Line key={x.id} onClick={() => onProject(x.project)} fact={shortId(x.projectName, x.number)}>
              {x.title}
            </Line>
          ))}
        </List>
      )}
      <Hours activity={home.activity} now={now} />
    </section>
  )
}

/** A big figure, as the home page's cards drew them: Martian Mono, its word under it in grey. */
function Figure({ n, label, amber = false }: { n: number; label: string; amber?: boolean }): React.JSX.Element {
  return (
    <span className="flex flex-col gap-0.5 px-4 py-3">
      <span className={cn('font-display text-[24px] leading-8 font-medium tracking-tight tabular-nums', amber ? 'text-state-attention-text' : 'text-[var(--strong-foreground)]')}>{n}</span>
      <span className="text-small text-[var(--bureau-ink-muted)]">{label}</span>
    </span>
  )
}

function List({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col border-b border-[var(--bureau-filet)] py-2">
      <span className="px-4 pb-1 font-mono text-small text-[var(--bureau-ink-muted)]">{title}</span>
      <ul className="flex flex-col">{children}</ul>
    </div>
  )
}

/** A line: its words, its fact in mono grey at the right; a click opens what it is about. */
function Line({ children, fact, amber = false, onClick }: { children: React.ReactNode; fact: string; amber?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <li>
      <button type="button" onClick={onClick} className="bureau-rang flex h-8 w-full min-w-0 items-center gap-2 px-4 text-left text-body">
        {amber && <span aria-hidden className="size-1.5 shrink-0 bg-[var(--state-attention)]" />}
        <span className="min-w-0 flex-1 truncate text-[var(--reading-foreground)]">{children}</span>
        <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{fact}</span>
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
      <span className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('bureau.week.hours')}</span>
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
