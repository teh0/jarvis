import { useEffect, useRef, useState } from 'react'
import type { SpotifyState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Tooltip } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { MusicNotesFill, PauseFill, PlayFill, SkipForwardFill } from '@/components/ui/icons'
import './player.css'

/** A button of the player: what it asks Spotify. */
type Command = 'playpause' | 'next' | 'previous'

/** How long a play or pause asked for wins over Spotify's own word: it says the old state for a moment after. */
const HOLD = 2000

/**
 * What the Mac's Spotify plays, read every five seconds; null while nothing does. `run` sends a button's command: play
 * or pause shows at once (Theo, 2026-10-29: the button and Jarvis changed seconds after the click), and holds for a
 * moment against Spotify's answers — right after a pause it still says « playing » (the button went back to play,
 * then to pause again) —, read again once the moment is over to be sure.
 */
function useSpotify(): [SpotifyState, (c: Command, at: number) => void] {
  const [p, setP] = useState<SpotifyState>(null)
  const asked = useRef<{ playing: boolean; until: number } | null>(null)
  const readRef = useRef<() => void>(() => undefined)
  // A reading, kept as it is unless a play or pause just asked for the other state.
  const take = (x: SpotifyState): void => {
    const held = asked.current
    if (x && held && Date.now() < held.until && x.playing !== held.playing) return setP({ ...x, playing: held.playing })
    setP(x)
  }
  useEffect(() => {
    // A Jarvis started before the player has no `spotify` yet.
    if (typeof window.atelier.spotify?.state !== 'function') return
    let alive = true
    const read = (): void => void window.atelier.spotify.state().then((x) => alive && take(x)).catch(() => undefined)
    readRef.current = read
    read()
    const timer = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])
  const run = (c: Command, at: number): void => {
    if (c === 'playpause' && p) {
      asked.current = { playing: !p.playing, until: Date.now() + HOLD }
      setP({ ...p, playing: !p.playing, position: at })
      setTimeout(() => readRef.current(), HOLD + 100)
    }
    void window.atelier.spotify.command(c).then(take)
  }
  return [p, run]
}

/**
 * Where the track is, in seconds: Spotify's last reading, moving on each second while it plays. Taken as the reading is
 * drawn, never one frame late (an effect would first draw the new position plus the old reading's elapsed time, a jump
 * at each reading).
 */
function usePosition(song: SpotifyState): number {
  const [read, setRead] = useState(() => ({ song, at: Date.now() }))
  if (read.song !== song) setRead({ song, at: Date.now() })
  const since = read.song === song ? read.at : Date.now()
  const [, tick] = useState(0)
  const playing = !!song?.playing
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [playing])
  if (!song) return 0
  return Math.min(song.position + (song.playing ? (Date.now() - since) / 1000 : 0), song.duration)
}

/**
 * What plays, at the foot of the sidebar, as Linear would (Theo, 2026-11-04: the DJ tile « en grand en plein milieu,
 * c'est bizarre », « en mode Linear like »): one quiet card the sidebar's width — the cover at 32, the track (opening
 * Spotify) over its artist, three thin bars beside the artist while it plays, play or pause and next at hand, and a
 * hairline along its foot for where the track is. Nothing at all while Spotify plays nothing.
 */
export function SidebarPlayer(): React.JSX.Element | null {
  const [song, run] = useSpotify()
  const at = usePosition(song)
  if (!song) return null
  const command = (c: Command): void => run(c, at)
  return (
    <div title={t('shell.player.now', { track: song.track, artist: song.artist })} className="relative flex h-12 items-center gap-2.5 overflow-hidden rounded-card border border-subtle bg-surface-high pr-1 pl-2">
      <Cover artwork={song.artwork} />
      <div className="grid min-w-0 flex-1">
        <Tooltip label={t('shell.player.open')} side="top">
          <Button variant="link" size="inline" type="button" className="justify-start truncate text-sm font-medium text-strong hover:underline" onClick={() => void window.atelier.spotify.open()}>
            {song.track}
          </Button>
        </Tooltip>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          <span aria-hidden className="player-eq flex h-2 shrink-0 items-end gap-px" data-playing={song.playing || undefined}>
            <i className="block h-full w-0.5 rounded-full bg-current" />
            <i className="block h-full w-0.5 rounded-full bg-current" />
            <i className="block h-full w-0.5 rounded-full bg-current" />
          </span>
          <span className="truncate">{song.artist}</span>
        </span>
      </div>
      <Button variant="quiet" size="icon-md" type="button" aria-label={song.playing ? t('shell.player.pause') : t('shell.player.play')} title={song.playing ? t('shell.player.pause') : t('shell.player.play')} onClick={() => command('playpause')}>
        {song.playing ? <PauseFill className="size-3.5" /> : <PlayFill className="size-3.5" />}
      </Button>
      <Button variant="quiet" size="icon-md" type="button" aria-label={t('shell.player.next')} title={t('shell.player.next')} onClick={() => command('next')}>
        <SkipForwardFill className="size-3.5" />
      </Button>
      {song.duration > 0 && (
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-active">
          <span className="block h-full bg-(--text-muted)" style={{ width: `${(at / song.duration) * 100}%` }} />
        </span>
      )}
    </div>
  )
}

/** The track's cover at 32; notes on the raised ground when Spotify gives none. */
function Cover({ artwork }: { artwork: string }): React.JSX.Element {
  return (
    <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-control bg-surface-higher text-muted">
      {artwork ? <img src={artwork} alt="" draggable={false} className="size-full object-cover" /> : <MusicNotesFill className="size-4" />}
    </span>
  )
}
