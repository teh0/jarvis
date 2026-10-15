import { useEffect, useState } from 'react'
import { Cpu, ListTodo, MessagesSquare, Pause, Play, Rocket, SkipBack, SkipForward, Sparkles, SquareTerminal } from 'lucide-react'
import { siClaude } from 'simple-icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import type { FooterSession } from '../../shared/types'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { StateIcon } from '@/components/design/state'

type FooterData = Awaited<ReturnType<Window['atelier']['footer']>>

/**
 * The footer, along the window's bottom (Theo, 2026-10-14, after Orca): on the left the Claude plan
 * — the session's five hours, the week, a model's own week — each a small gauge, its share and the
 * time left before it resets, coloured as the server grades it; on the right the sessions at work
 * and the memory Jarvis and its sessions hold. Read every ten seconds; the plan, every minute.
 */
export default function Footer({ onOpenSession }: { onOpenSession: (s: FooterSession) => void }): React.JSX.Element | null {
  const [listOpen, setListOpen] = useState(false)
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
      <MiniPlayer />
      {/* The sessions at work; a click lists every open one, each a way back to it. */}
      <Popover open={listOpen} onOpenChange={setListOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="flex items-center gap-1.5 rounded px-1 hover:bg-accent hover:text-foreground" title={t('footer.sessionsTitle')}>
            <SquareTerminal className="size-3.5" />
            <span className="font-mono tabular-nums text-foreground/80">{d.sessions}</span>
            {t('footer.sessions', { count: d.sessions })}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-[360px] p-1">
          <div className="px-2 py-1.5 text-note font-medium text-muted-foreground">{t('footer.openSessions')}</div>
          {(d.open ?? []).length === 0 ? (
            <div className="px-2 pb-2 text-ui text-muted-foreground">{t('footer.noSession')}</div>
          ) : (
            (d.open ?? []).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setListOpen(false)
                  onOpenSession(s)
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-ui hover:bg-accent"
              >
                {(() => {
                  const Icon = KIND_ICON[s.kind]
                  return <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t(`footer.kinds.${s.kind}`)} />
                })()}
                <span className="min-w-0 flex-1 truncate">
                  {/* « Livraison du 15 octobre » already says what it is. */}
                  {s.kind !== 'release' && <span className="text-muted-foreground">{t(`footer.kinds.${s.kind}`)} · </span>}
                  {/* A Jarvis started before the kinds were shown names them in its label too. */}
                  {s.label.replace(/^(Discussion|Mise en place) · /, '')}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-note text-muted-foreground">
                  <StateIcon state={s.busy ? 'active' : 'pending'} muted={!s.busy} size={11} />
                  {s.busy ? t('footer.working') : t('footer.idle')}
                </span>
              </button>
            ))
          )}
        </PopoverContent>
      </Popover>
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

/** Each kind of session with the icon of its page in the sidebar; the setup with its « Réviser la fondation » one. */
const KIND_ICON: Record<FooterSession['kind'], typeof Cpu> = { discussion: MessagesSquare, ticket: ListTodo, release: Rocket, setup: Sparkles }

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

type Playing = Awaited<ReturnType<Window['atelier']['spotify']['state']>>

/**
 * The Spotify app of the Mac, if it plays or pauses a track (main/spotify.ts): its cover, the track
 * and the artist, and three buttons. Closed or stopped, nothing shows. Read every five seconds.
 */
function MiniPlayer(): React.JSX.Element | null {
  const [p, setP] = useState<Playing>(null)
  useEffect(() => {
    // A Jarvis started before the player has no `spotify` yet.
    if (typeof window.atelier.spotify?.state !== 'function') return
    const read = (): void => void window.atelier.spotify.state().then(setP).catch(() => undefined)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [])
  if (!p) return null
  const send = (c: 'playpause' | 'next' | 'previous'): void => void window.atelier.spotify.command(c).then(setP)
  const button = 'flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground'
  return (
    <span className="flex min-w-0 items-center gap-2">
      {/* A click: the track up close — its cover, its album, how far it has played. */}
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className="flex min-w-0 items-center gap-2 rounded px-1 hover:bg-accent" title={`${p.track} — ${p.artist}`}>
            {p.artwork && <img src={p.artwork} alt="" className="size-4 shrink-0 rounded-sm" />}
            <span className="max-w-[220px] truncate">
              <span className="text-foreground/80">{p.track}</span> · {p.artist}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-[280px] p-3">
          {p.artwork && <img src={p.artwork} alt="" className="mb-3 aspect-square w-full rounded-md object-cover" />}
          <div className="truncate text-ui font-medium">{p.track}</div>
          <div className="truncate text-note text-muted-foreground">{p.artist}</div>
          {p.album && <div className="truncate text-note text-muted-foreground">{p.album}</div>}
          {p.duration > 0 && (
            <div className="mt-3 flex items-center gap-2 font-mono text-micro text-muted-foreground tabular-nums">
              <span>{clockOf(p.position)}</span>
              <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-foreground/10">
                <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/55" style={{ width: `${Math.min(100, (p.position / p.duration) * 100)}%` }} />
              </span>
              <span>{clockOf(p.duration)}</span>
            </div>
          )}
        </PopoverContent>
      </Popover>
      <span className="flex items-center">
        <button type="button" className={button} onClick={() => send('previous')} aria-label={t('footer.previous')}>
          <SkipBack className="size-3" />
        </button>
        <button type="button" className={button} onClick={() => send('playpause')} aria-label={p.playing ? t('footer.pause') : t('footer.play')}>
          {p.playing ? <Pause className="size-3" /> : <Play className="size-3" />}
        </button>
        <button type="button" className={button} onClick={() => send('next')} aria-label={t('footer.next')}>
          <SkipForward className="size-3" />
        </button>
      </span>
    </span>
  )
}

/** « 2:07 »: a track's time. */
const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
