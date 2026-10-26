import { cn } from 'cn'
import type { HomeData } from '../../../../shared/home'
import { formatTokens } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { ArrowRight, ChartBar } from '@/components/design/icons'

const DAY = 86_400_000
/** The curve's box, in px: its width inside the widget, its height. */
const W = 288
const H = 84

/** « 2026-10-14 »: a local day, as the main process keys the tokens (home.ts, `dayOf`). */
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * The desktop's token use (Theo, 2026-10-26: « un graph de notre consommation de tokens en fonction du temps, les 7
 * derniers jours, et un petit CTA vers une page de consommation plus poussée »; « plutôt en forme de graph que des
 * barres »): the week's total in Martian Mono, then a curve over the seven days — a thin line, a faint area under it, a
 * small square per day, today's in the strong ink —, each day's initial under it and its figure on hover; « Voir le
 * détail » opens the consumption page. Every project's sessions, their subagents included, cache reads aside.
 */
export function TokensWidget({ home, now = Date.now(), onDetail, className }: { home: HomeData | null; now?: number; onDetail: () => void; className?: string }): React.JSX.Element | null {
  if (!home) return null
  const days = Array.from({ length: 7 }, (_, k) => new Date(now - (6 - k) * DAY))
  const values = days.map((d) => home.tokens?.[dayKey(d)] ?? 0)
  const total = values.reduce((a, b) => a + b, 0)
  return (
    <section className={cn('flex w-[320px] flex-col border border-[var(--bureau-filet)] bg-[color-mix(in_oklab,var(--bureau-fenetre)_88%,transparent)] backdrop-blur-md', className)} aria-label={t('bureau.tokens.title')}>
      <header className="flex h-10 items-center gap-2 border-b border-[var(--bureau-filet)] px-4">
        <ChartBar className="size-3.5 text-[var(--bureau-ink-muted)]" />
        <span className="text-body font-semibold text-[var(--strong-foreground)]">{t('bureau.tokens.title')}</span>
        <span className="text-small text-[var(--bureau-ink-muted)]">· {t('bureau.tokens.lead')}</span>
      </header>
      <div className="flex flex-col gap-3 px-4 py-3">
        <span className="flex items-baseline gap-2">
          <span className="font-display text-[24px] leading-8 font-medium tracking-tight text-[var(--strong-foreground)] tabular-nums">{formatTokens(total)}</span>
          <span className="text-small text-[var(--bureau-ink-muted)]">{t('bureau.tokens.unit')}</span>
        </span>
        <Curve days={days} values={values} />
      </div>
      <button type="button" onClick={onDetail} className="bureau-rang flex h-9 items-center gap-2 border-t border-[var(--bureau-filet)] px-4 text-left text-body text-[var(--reading-foreground)]">
        <span className="flex-1">{t('bureau.tokens.detail')}</span>
        <ArrowRight className="size-3.5 text-[var(--bureau-ink-muted)]" />
      </button>
    </section>
  )
}

/** The week as a curve: a point per day, its height that day's use against the busiest, the line and its area. */
function Curve({ days, values }: { days: Date[]; values: number[] }): React.JSX.Element {
  const most = Math.max(1, ...values)
  const pad = 6
  const x = (k: number): number => pad + (k * (W - 2 * pad)) / (values.length - 1)
  const y = (v: number): number => H - pad - (v / most) * (H - 2 * pad)
  const line = values.map((v, k) => `${k === 0 ? 'M' : 'L'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(values.length - 1).toFixed(1)},${H - pad} L${x(0).toFixed(1)},${H - pad} Z`
  return (
    <div className="flex flex-col gap-1.5">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="tokens-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.16" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* The floor and two faint guides, at a third and two thirds of the busiest day. */}
        {[1 / 3, 2 / 3].map((f) => (
          <line key={f} x1={pad} x2={W - pad} y1={y(most * f)} y2={y(most * f)} stroke="white" strokeOpacity="0.05" />
        ))}
        <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="white" strokeOpacity="0.12" />
        <path d={area} fill="url(#tokens-area)" />
        <path d={line} fill="none" stroke="white" strokeOpacity="0.7" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        {values.map((v, k) => (
          <rect key={k} x={x(k) - 2.5} y={y(v) - 2.5} width="5" height="5" rx="1" fill="white" fillOpacity={k === values.length - 1 ? 1 : 0.55}>
            <title>{`${days[k].toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })} · ${formatTokens(v)}`}</title>
          </rect>
        ))}
      </svg>
      <span className="flex justify-between px-[3px]">
        {days.map((d, k) => (
          <span key={k} className={cn('w-3 text-center font-mono text-small', k === days.length - 1 ? 'text-[var(--strong-foreground)]' : 'text-[var(--bureau-ink-faint)]')}>
            {d.toLocaleDateString('fr-FR', { weekday: 'narrow' })}
          </span>
        ))}
      </span>
    </div>
  )
}
