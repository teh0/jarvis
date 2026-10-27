import { useEffect, useState } from 'react'
import type { SpotifyState } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Pause, Play, SkipForward } from '@/components/design/icons'

/**
 * The Mac's Spotify in the bar, minimal: a record that turns while it plays and stops where it is on pause (Theo,
 * 2026-10-25: « sur l'ancienne version il y avait un disque qui tournait, une finesse dans l'UI »), the track and its
 * artist in sans on a strip of fixed width (the title in the plain ink, the artist in grey), cut with an ellipsis when too long (a scrolling title cut mid-word read
 * as a glitch: no marquee), then two glyphs — play / pause, next; a click on the words brings Spotify itself up
 * (main/spotify.ts). Nothing shows while nothing plays. Read every five seconds.
 */
export default function TaskbarPlayer(): React.JSX.Element | null {
  const [p, setP] = useSpotify()
  if (!p) return null
  return (
    <TaskbarPlayerView
      track={p.track}
      artist={p.artist}
      artwork={p.artwork}
      playing={p.playing}
      onCommand={(c) => void window.atelier.spotify.command(c).then(setP)}
      onOpen={() => void window.atelier.spotify.open()}
    />
  )
}

/** What the Mac's Spotify plays, read every five seconds; null while nothing does. The setter takes a command's answer. */
export function useSpotify(): [SpotifyState, (p: SpotifyState) => void] {
  const [p, setP] = useState<SpotifyState>(null)
  useEffect(() => {
    // A Jarvis started before the player has no `spotify` yet.
    if (typeof window.atelier.spotify?.state !== 'function') return
    const read = (): void => void window.atelier.spotify.state().then(setP).catch(() => undefined)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [])
  return [p, setP]
}

/** The player itself, drawn from what plays: the bar's, and the design system page's sample. */
export function TaskbarPlayerView({
  track,
  artist,
  artwork,
  playing,
  onCommand,
  onOpen,
}: {
  track: string
  artist: string
  /** the album's cover, on the record's face when Spotify gives one */
  artwork?: string | null
  playing: boolean
  onCommand: (c: 'playpause' | 'next' | 'previous') => void
  onOpen: () => void
}): React.JSX.Element {
  return (
    <div className="bureau-lecteur flex h-full shrink-0 items-center gap-0.5 px-1" role="group" aria-label={t('miniPlayer.title')}>
      <button type="button" className="bureau-lecteur-ecran flex h-7 items-center gap-2.5 rounded-[var(--bureau-r-controle)] px-2 text-left text-small" onClick={onOpen} title={`${track} — ${artist}\n${t('miniPlayer.inSpotify')}`}>
        <Record playing={playing} artwork={artwork} />
        <span className="block w-40 truncate">
          <span className="text-[var(--bureau-ink)]">{track}</span> <span className="text-[var(--bureau-ink-muted)]">— {artist}</span>
        </span>
      </button>
      <button type="button" className="bureau-lecteur-bouton grid size-7 place-items-center text-[var(--bureau-ink-muted)] hover:text-[var(--bureau-ink)]" onClick={() => onCommand('playpause')} aria-label={playing ? t('miniPlayer.pause') : t('miniPlayer.play')} title={playing ? t('miniPlayer.pause') : t('miniPlayer.play')}>
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <button type="button" className="bureau-lecteur-bouton grid size-7 place-items-center text-[var(--bureau-ink-muted)] hover:text-[var(--bureau-ink)]" onClick={() => onCommand('next')} aria-label={t('miniPlayer.next')} title={t('miniPlayer.next')}>
        <SkipForward className="size-4" />
      </button>
    </div>
  )
}

/**
 * The record, 22 px: a disc with a thin rim and a hole in its middle, the cover on its face when there is one, else
 * grooves drawn by the skin (bureau.css, `.bureau-disque`); it turns slowly while the track plays and stays where it
 * stopped on pause — still altogether when the Mac asks for less motion.
 */
export function Record({ playing, artwork, size = 22 }: { playing: boolean; artwork?: string | null; size?: number }): React.JSX.Element {
  return (
    <span className="bureau-disque relative grid shrink-0 place-items-center overflow-hidden rounded-full" style={{ width: size, height: size }} data-playing={playing ? '' : undefined} aria-hidden>
      {artwork && <img src={artwork} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />}
      <span className="bureau-disque-trou relative size-1.5 rounded-full" />
    </span>
  )
}
