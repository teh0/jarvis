import { useEffect, useState } from 'react'
import { Cpu, SquareTerminal } from 'lucide-react'
import { siClaude } from 'simple-icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'

type FooterData = Awaited<ReturnType<Window['atelier']['footer']>>

/**
 * The footer, along the window's bottom (Theo, 2026-10-14, after Orca): on the left the Claude plan
 * — the session's five hours, the week, a model's own week — each a small gauge, its share and the
 * time left before it resets, coloured as the server grades it; on the right the sessions at work
 * and the memory Jarvis and its sessions hold. Read every ten seconds; the plan, every minute.
 */
export default function Footer(): React.JSX.Element | null {
  const [d, setD] = useState<FooterData | null>(null)
  const [, tick] = useState(0)
  useEffect(() => {
    // A Jarvis started before the footer has no `footer` yet.
    if (typeof window.atelier.footer !== 'function') return
    const read = (): void => void window.atelier.footer().then(setD).catch(() => undefined)
    read()
    const timer = setInterval(read, 10_000)
    // The countdowns move between two readings.
    const clock = setInterval(() => tick((n) => n + 1), 30_000)
    return () => {
      clearInterval(timer)
      clearInterval(clock)
    }
  }, [])
  if (!d) return <div className="h-8 shrink-0 border-t bg-surface-cadre" />
  return (
    <footer className="flex h-8 shrink-0 items-center gap-5 border-t bg-surface-cadre px-3 text-note text-muted-foreground">
      <span className="flex items-center gap-1.5 text-foreground/80" title={t('footer.planTitle')}>
        <svg viewBox="0 0 24 24" className="size-3.5" role="img" aria-label="Claude">
          <path d={siClaude.path} fill={`#${siClaude.hex}`} />
        </svg>
        <span className="font-medium">Claude</span>
      </span>
      {d.plan.length === 0 ? (
        <span>{t('footer.planUnavailable')}</span>
      ) : (
        d.plan.map((w) => (
          <span key={`${w.kind}:${w.label}`} className="flex items-center gap-2" title={t('footer.windowTitle', { name: nameOf(w), percent: w.percent, reset: resetIn(w.resetsAt) })}>
            <span className="text-foreground/80">{nameOf(w)}</span>
            <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={cn(
                  'absolute inset-y-0 left-0 rounded-full transition-[width] duration-700',
                  w.severity === 'critical' ? 'bg-etat-danger' : w.severity === 'warning' ? 'bg-etat-attention' : 'bg-foreground/55',
                )}
                style={{ width: `${Math.min(100, Math.max(2, w.percent))}%` }}
              />
            </span>
            <span className={cn('font-mono tabular-nums', w.severity === 'critical' ? 'text-etat-danger-texte' : w.severity === 'warning' ? 'text-etat-attention-texte' : 'text-foreground/80')}>
              {w.percent} %
            </span>
            {w.resetsAt && <span className="font-mono tabular-nums">{resetIn(w.resetsAt)}</span>}
          </span>
        ))
      )}
      <span className="flex-1" />
      <span className="flex items-center gap-1.5" title={t('footer.sessionsTitle')}>
        <SquareTerminal className="size-3.5" />
        <span className="font-mono tabular-nums text-foreground/80">{d.sessions}</span>
        {t('footer.sessions', { count: d.sessions })}
      </span>
      <span className="flex items-center gap-1.5" title={t('footer.memoryTitle')}>
        <Cpu className="size-3.5" />
        <span className="font-mono tabular-nums text-foreground/80">{gigabytes(d.memoryBytes)}</span>
      </span>
      <span className="h-3.5 w-px bg-border" />
      <span className="font-mono tabular-nums" title={t('footer.versionTitle')}>
        Jarvis {d.version}
        {d.commit && <span className="text-muted-foreground/70"> · {d.commit}</span>}
      </span>
    </footer>
  )
}

/** A window's name, as people say it: « Session », « Semaine », or the model it counts (« Fable »). */
function nameOf(w: FooterData['plan'][number]): string {
  if (w.kind === 'session') return t('footer.session')
  if (w.kind === 'weekly_all') return t('footer.week')
  return w.label
}

/** « 16 min », « 2 j 3 h »: what's left before a window resets. */
function resetIn(iso: string | null): string {
  if (!iso) return ''
  const min = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)} j ${h % 24} h`
}

const gigabytes = (bytes: number): string =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go` : `${Math.round(bytes / 1024 ** 2)} Mo`
