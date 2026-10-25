import { useEffect, useRef, useState } from 'react'
import type { SpotifyState } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Pause, Play, SkipForward } from '@/components/design/icons'

/**
 * The Mac's Spotify in the bar, minimal: the track and its artist in mono grey, scrolling while it plays, then two
 * glyphs — play / pause, next; a click on the words brings Spotify itself up (main/spotify.ts). Nothing shows while
 * nothing plays. Read every five seconds.
 */
export default function TaskbarPlayer(): React.JSX.Element | null {
  const [p, setP] = useState<SpotifyState>(null)
  useEffect(() => {
    // A Jarvis started before the player has no `spotify` yet.
    if (typeof window.atelier.spotify?.state !== 'function') return
    const read = (): void => void window.atelier.spotify.state().then(setP).catch(() => undefined)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [])
  if (!p) return null
  return (
    <TaskbarPlayerView
      track={p.track}
      artist={p.artist}
      playing={p.playing}
      onCommand={(c) => void window.atelier.spotify.command(c).then(setP)}
      onOpen={() => void window.atelier.spotify.open()}
    />
  )
}

/** The player itself, drawn from what plays: the bar's, and the design system page's sample. */
export function TaskbarPlayerView({
  track,
  artist,
  playing,
  onCommand,
  onOpen,
}: {
  track: string
  artist: string
  playing: boolean
  onCommand: (c: 'playpause' | 'next' | 'previous') => void
  onOpen: () => void
}): React.JSX.Element {
  return (
    <div className="bureau-lecteur flex h-full shrink-0 items-center gap-0.5 px-1" role="group" aria-label={t('miniPlayer.title')}>
      <button type="button" className="bureau-lecteur-ecran flex h-6 items-center px-1.5 text-left font-mono text-note" onClick={onOpen} title={`${track} — ${artist}\n${t('miniPlayer.inSpotify')}`}>
        <Scrolling playing={playing} width={160}>
          {track} — {artist}
        </Scrolling>
      </button>
      <button type="button" className="bureau-lecteur-bouton grid size-6 place-items-center text-[var(--bureau-encre-douce)] hover:text-[var(--bureau-encre)]" onClick={() => onCommand('playpause')} aria-label={playing ? t('miniPlayer.pause') : t('miniPlayer.play')} title={playing ? t('miniPlayer.pause') : t('miniPlayer.play')}>
        {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </button>
      <button type="button" className="bureau-lecteur-bouton grid size-6 place-items-center text-[var(--bureau-encre-douce)] hover:text-[var(--bureau-encre)]" onClick={() => onCommand('next')} aria-label={t('miniPlayer.next')} title={t('miniPlayer.next')}>
        <SkipForward className="size-3.5" />
      </button>
    </div>
  )
}

/**
 * A narrow strip whose text scrolls in a loop, like a car radio: two copies side by side, gaps between them, moved at
 * a reading pace, on its own layer (`transform` alone, no mask). Short enough to fit, it stays still; on pause, it stops
 * where it is.
 */
export function Scrolling({ playing, width: room = 150, children }: { playing: boolean; width?: number; children: React.ReactNode }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    // The copy carries its gap (32 px): it fits if its words alone do.
    const fits = (box.current?.clientWidth ?? 0) >= (text.current?.scrollWidth ?? 0) - 32
    setWidth(fits ? 0 : (text.current?.scrollWidth ?? 0))
  })
  return (
    <span ref={box} className="relative overflow-hidden whitespace-nowrap" style={{ width: room }}>
      <span
        className="inline-flex"
        style={width ? { animation: `defile ${Math.max(8, width / 25)}s linear infinite`, animationPlayState: playing ? 'running' : 'paused', willChange: 'transform' } : undefined}
      >
        <span ref={text} className="pr-8">
          {children}
        </span>
        {width > 0 && (
          <span className="pr-8" aria-hidden>
            {children}
          </span>
        )}
      </span>
    </span>
  )
}
