import { useEffect, useRef, useState } from 'react'
import type { SpotifyState } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Og } from '@/components/bureau/og'

/**
 * The Mac's Spotify in the taskbar, as Windows Media Player's mini-mode toolbar sat there on XP: docked left of the
 * notification area behind an etched rule — the round play / pause button, the previous and next ones, and a narrow
 * sunken screen where the track and its artist scroll while it plays; a click on the screen brings Spotify itself up
 * (main/spotify.ts). Nothing shows while nothing plays. Read every five seconds.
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

/** The toolbar itself, drawn from what plays: the taskbar's, and the design system page's sample. */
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
    <div className="bureau-lecteur flex h-full shrink-0 items-center gap-1 pr-1.5 pl-2" role="group" aria-label={t('miniPlayer.title')}>
      <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground disabled:opacity-40 grid size-[22px] place-items-center" onClick={() => onCommand('playpause')} aria-label={playing ? t('miniPlayer.pause') : t('miniPlayer.play')} title={playing ? t('miniPlayer.pause') : t('miniPlayer.play')}>
        <Og name={playing ? 'control-pause' : 'control'} size={12} />
      </button>
      <button type="button" className="bureau-lecteur-bouton grid h-[18px] w-5 place-items-center" onClick={() => onCommand('previous')} aria-label={t('miniPlayer.previous')} title={t('miniPlayer.previous')}>
        <Og name="control-skip-180" size={12} />
      </button>
      <button type="button" className="bureau-lecteur-bouton grid h-[18px] w-5 place-items-center" onClick={() => onCommand('next')} aria-label={t('miniPlayer.next')} title={t('miniPlayer.next')}>
        <Og name="control-skip" size={12} />
      </button>
      <button type="button" className="bureau-lecteur-ecran flex h-[20px] items-center px-1.5 text-left text-micro" onClick={onOpen} title={`${track} — ${artist}\n${t('miniPlayer.inSpotify')}`}>
        <Scrolling playing={playing} width={140}>
          <b className="font-semibold">{track}</b> — {artist}
        </Scrolling>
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
