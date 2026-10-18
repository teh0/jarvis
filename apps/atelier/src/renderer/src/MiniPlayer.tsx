import { useEffect, useRef, useState } from 'react'
import { Music, Pause, Play, SkipBack, SkipForward } from '@/components/design/icons'
import { Progress } from '@/components/ui/progress'
import { t } from '../../shared/i18n'
import type { SpotifyState } from '../../shared/types'
import { siSpotify } from 'simple-icons'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * The Spotify app of the Mac, as a small icon in the footer (Theo, 2026-10-15; there since 2026-10-18): the track's cover,
 * and on a click a small landscape card — its cover, title, artist, album, how far it has played — with
 * its three buttons (main/spotify.ts). Closed or stopped, nothing shows. Read every five seconds,
 * every second while open.
 */
export default function MiniPlayer({ side = 'bottom' }: { /** where its card opens: above, from the footer */ side?: 'top' | 'bottom' }): React.JSX.Element | null {
  const [p, setP] = useState<SpotifyState>(null)
  const [open, setOpen] = useState(false)
  // Shown as long as the Mac has Spotify, even closed: one click opens it.
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    if (typeof window.atelier.spotify?.installed !== 'function') return
    void window.atelier.spotify.installed().then(setInstalled)
  }, [])
  useEffect(() => {
    // A Jarvis started before the player has no `spotify` yet.
    if (typeof window.atelier.spotify?.state !== 'function') return
    const read = (): void => void window.atelier.spotify.state().then(setP).catch(() => undefined)
    read()
    const timer = setInterval(read, open ? 1000 : 5000)
    return () => clearInterval(timer)
  }, [open])
  if (!p) {
    if (!installed) return null
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="size-6 text-muted-foreground" aria-label={t('miniPlayer.title')}>
            <svg viewBox="0 0 24 24" className="size-4" role="img" aria-hidden>
              <path d={siSpotify.path} fill="currentColor" />
            </svg>
          </Button>
        </PopoverTrigger>
        <PopoverContent side={side} align="end" sideOffset={8} className="flex w-[240px] flex-col items-start gap-2 p-3">
          <span className="text-ui text-muted-foreground">{t('miniPlayer.nothing')}</span>
          <Button
            size="sm"
            className="h-7 text-ui"
            onClick={() => {
              setOpen(false)
              void window.atelier.spotify.open()
            }}
          >
            {t('miniPlayer.open')}
          </Button>
        </PopoverContent>
      </Popover>
    )
  }
  const send = (c: 'playpause' | 'next' | 'previous'): void => void window.atelier.spotify.command(c).then(setP)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-6 gap-2 px-1.5 text-note font-normal text-muted-foreground" title={`${p.track} — ${p.artist}`} aria-label={t('miniPlayer.title')}>
          {p.artwork ? (
            // A record: round, a hole in its middle, turning while it plays, still where it stopped on pause.
            <span className="relative flex size-[18px] items-center justify-center">
              <img
                src={p.artwork}
                alt=""
                className="size-[18px] rounded-full ring-1 ring-foreground/20"
                style={{ animation: 'spin 4s linear infinite', animationPlayState: p.playing ? 'running' : 'paused' }}
              />
              <span className="absolute size-1 rounded-full bg-background ring-1 ring-foreground/30" />
            </span>
          ) : (
            <Music className="size-4" />
          )}
          {/* What plays, at a glance: the track, then who, scrolling in a narrow strip while it plays. */}
          <Scrolling playing={p.playing}>
            <span className="text-foreground/80">{p.track}</span> · {p.artist}
          </Scrolling>
        </Button>
      </PopoverTrigger>
      {/* Landscape and small (Theo, 2026-10-18: the tall card with its big cover was « énorme, en 9:16 »):
          the cover beside the track, the time across, the buttons on one line, Spotify itself at the end. */}
      <PopoverContent side={side} align="end" sideOffset={8} className="w-[320px] p-3">
        <div className="flex items-center gap-3">
          {p.artwork ? <img src={p.artwork} alt="" className="size-14 shrink-0 object-cover" /> : <Music className="size-6 shrink-0 text-muted-foreground" />}
          <div className="min-w-0 flex-1">
            <div className="truncate text-ui font-medium">{p.track}</div>
            <div className="truncate text-note text-muted-foreground">{p.artist}</div>
            {p.album && <div className="truncate text-note text-muted-foreground/70">{p.album}</div>}
          </div>
        </div>
        {p.duration > 0 && (
          <div className="mt-3 flex items-center gap-2 font-mono text-micro text-muted-foreground tabular-nums">
            <span>{clockOf(p.position)}</span>
            <Progress value={(p.position / p.duration) * 100} className="flex-1" />
            <span>{clockOf(p.duration)}</span>
          </div>
        )}
        <div className="mt-2 flex items-center gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={() => send('previous')} aria-label={t('miniPlayer.previous')}>
            <SkipBack className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8" onClick={() => send('playpause')} aria-label={p.playing ? t('miniPlayer.pause') : t('miniPlayer.play')}>
            {p.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="size-8" onClick={() => send('next')} aria-label={t('miniPlayer.next')}>
            <SkipForward className="size-4" />
          </Button>
          <span className="flex-1" />
          {/* Spotify itself, brought to the front: for what the player doesn't do (a playlist, a search). */}
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            title={t('miniPlayer.inSpotify')}
            aria-label={t('miniPlayer.inSpotify')}
            onClick={() => {
              setOpen(false)
              void window.atelier.spotify.open()
            }}
          >
            <svg viewBox="0 0 24 24" className="size-4" role="img" aria-hidden>
              <path d={siSpotify.path} fill="currentColor" />
            </svg>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** « 2:07 »: a track's time. */
const clockOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/**
 * A narrow strip whose text scrolls in a loop, like a car radio: two copies side by side, gaps
 * between them, moved at a reading pace. Short enough to fit, it stays still; on pause, it stops where
 * it is, as the record does.
 */
function Scrolling({ playing, children }: { playing: boolean; children: React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    // The copy carries its gap (32 px): it fits if its words alone do.
    const fits = (box.current?.clientWidth ?? 0) >= (text.current?.scrollWidth ?? 0) - 32
    setWidth(fits ? 0 : (text.current?.scrollWidth ?? 0))
  })
  return (
    <span ref={box} className="relative w-[150px] overflow-hidden whitespace-nowrap [mask-image:linear-gradient(to_right,transparent,black_8px,black_calc(100%-8px),transparent)]">
      <span
        className="inline-flex"
        style={width ? { animation: `defile ${Math.max(8, width / 25)}s linear infinite`, animationPlayState: playing ? 'running' : 'paused' } : undefined}
      >
        <span ref={text} className="pr-8">
          {children}
        </span>
        {width > 0 && <span className="pr-8" aria-hidden>{children}</span>}
      </span>
    </span>
  )
}
