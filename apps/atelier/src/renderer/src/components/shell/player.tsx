import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { SpotifyState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Plate } from '@/components/ui/plate'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { MusicNotesFill, PauseFill, PlayFill, SkipBackFill, SkipForwardFill } from '@/components/ui/icons'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { watchFigure } from '@/components/ui/agent-figure-watch'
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
 * What plays, at the foot of the project column (Theo, 2026-10-28: out of the user bar, « tout en bas » of the rail): a
 * 48 px tile in the logo's relief as a project's square, the cover on its face (notes without one), and in its corner
 * three thin cyan bars rising and falling, slowly, while the track plays (Theo: « une petite animation quand c'est en
 * train de jouer ») — frozen on pause, at rest for whoever asked for less motion. On it sits Jarvis the DJ (`Dj`), the
 * cover his record while it plays. Playing, a glow of the cover's own
 * colours beats behind it, waves leave it and now and then a note rises (`Aura`; Theo, 2026-10-29: « une lueur musicale
 * qui émane du widget Spotify »). Hovered, the kit's tooltip names the
 * track; clicked, the mini player. Pushed to the foot under the rail's `rule`; nothing at all while Spotify plays nothing.
 */
export function RailPlayer({ rule }: { rule: React.ReactNode }): React.JSX.Element | null {
  const [song, run] = useSpotify()
  const key = useRef<HTMLButtonElement>(null)
  if (!song) return null
  const now = t('shell.player.now', { track: song.track, artist: song.artist })
  return (
    <div className="mt-auto flex shrink-0 flex-col items-center gap-2 pt-2">
      {rule}
      <Popover>
        <Tooltip label={now} side="right">
          <PopoverTrigger className="relative isolate rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-focus/50" aria-label={now}>
            <Aura artwork={song.artwork} playing={song.playing} />
            <span className="player-vinyl relative block" data-playing={song.playing || undefined}>
              <Cover artwork={song.artwork} className="size-12 rounded-2xl transition-[filter,border-radius] duration-300 hover:brightness-125" />
            </span>
            <Dj playing={song.playing} />
            <span aria-hidden className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-surface-higher ring-3 ring-bg-base-lowest">
              <span className="player-eq flex h-2 items-end gap-px" data-playing={song.playing || undefined}>
                <i className="block h-full w-0.5 rounded-full bg-accent" />
                <i className="block h-full w-0.5 rounded-full bg-accent" />
                <i className="block h-full w-0.5 rounded-full bg-accent" />
              </span>
            </span>
          </PopoverTrigger>
        </Tooltip>
        {/* Opened, the focus goes to play or pause: the keys are at hand from the keyboard, and the track's tooltip
            does not pop up as the first thing focused would make it. */}
        <PopoverContent
          side="right"
          align="end"
          sideOffset={12}
          className="w-64"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            key.current?.focus()
          }}
        >
          <MiniPlayer song={song} onCommand={run} keyRef={key} />
        </PopoverContent>
      </Popover>
    </div>
  )
}

/**
 * Jarvis at the decks (Theo, 2026-10-29: « un petit Jarvis musicien qui joue sur le widget, assis », a DJ): his face,
 * small, sitting on the tile with headphones on; playing, the cover turns into a record spinning under his hand, he
 * scratches it and nods to the beat; on pause he dozes on it, a « z » rising now and then. Transforms only, paused off
 * screen and while the window is hidden (the figures' watcher), still for whoever asked for less motion.
 */
function Dj({ playing }: { playing: boolean }): React.JSX.Element {
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = box.current
    return el ? watchFigure(el) : undefined
  }, [])
  return (
    <span ref={box} aria-hidden className="player-dj" data-playing={playing || undefined}>
      <span className="player-dj-body">
        <JarvisMark size={26} />
        <svg viewBox="0 0 48 34" className="player-dj-gear">
          <path d="M12 15Q24 -1 36 15" className="player-dj-band" />
          <rect x="9.6" y="13" width="4.4" height="7.4" rx="1.8" className="player-dj-cup" />
          <rect x="34" y="13" width="4.4" height="7.4" rx="1.8" className="player-dj-cup" />
        </svg>
      </span>
      <svg viewBox="0 0 48 34" className="player-dj-arms">
        <g className="player-dj-scratch">
          <path d="M13 23Q7 29 10 37" />
        </g>
        <path d="M35 23Q41 27 39 35" />
      </svg>
    </span>
  )
}

/**
 * The glow a playing track gives off, kept faint: the cover itself, blurred and saturated behind the tile so it takes
 * its colours, breathing over 4 s (between 14 and 26 % opacity), over a fainter glow of the accent so a dark cover
 * still glows a little (the accent alone without a cover); a barely visible wave of it leaving the tile every 8 s, and
 * now and then a pale note rising. It fades in on play and out on pause (player.css); still for whoever asked for less
 * motion.
 */
function Aura({ artwork, playing }: { artwork: string; playing: boolean }): React.JSX.Element {
  const glow = artwork ? <img src={artwork} alt="" draggable={false} className="size-full object-cover" /> : <span className="block size-full bg-accent" />
  return (
    <span aria-hidden className="player-aura" data-playing={playing || undefined}>
      <span className="player-aura-beat player-aura-tint" />
      <span className="player-aura-beat">{glow}</span>
      <span className="player-aura-wave">{glow}</span>
      <span className="player-aura-notes">
        <MusicNotesFill />
        <MusicNotesFill />
        <MusicNotesFill />
      </span>
    </span>
  )
}

/** A cover in the relief of the logo's tiles; notes on the raised ground when Spotify gives none. */
function Cover({ artwork, className }: { artwork: string; className: string }): React.JSX.Element {
  return (
    <Plate className={cn('overflow-hidden bg-surface-higher text-muted', className)}>
      {artwork ? <img src={artwork} alt="" draggable={false} className="size-full object-cover" /> : <MusicNotesFill className="size-5" />}
    </Plate>
  )
}

/**
 * The mini player: the cover at 64, the track (opening Spotify) over its artist, a slim cyan line of where the track is
 * — moving each second between two readings — with its times, and previous and next as filled glyphs around play or
 * pause on a round cyan key (Theo: « enlève-moi ces boutons cubiques à l'ancienne »).
 */
function MiniPlayer({ song, onCommand, keyRef }: { song: NonNullable<SpotifyState>; onCommand: (c: Command, at: number) => void; /** play or pause, focused on opening */ keyRef: React.Ref<HTMLButtonElement> }): React.JSX.Element {
  // When this reading came: the line moves on from it. Taken as the reading is drawn, never one frame late (an effect
  // would first draw the new position plus the old reading's elapsed time, a jump at each reading).
  const [read, setRead] = useState(() => ({ song, at: Date.now() }))
  if (read.song !== song) setRead({ song, at: Date.now() })
  const since = read.song === song ? read.at : Date.now()
  const [, tick] = useState(0)
  useEffect(() => {
    if (!song.playing) return
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [song.playing])
  const at = Math.min(song.position + (song.playing ? (Date.now() - since) / 1000 : 0), song.duration)
  const command = (c: Command): void => onCommand(c, at)
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <Cover artwork={song.artwork} className="size-16 rounded-xl" />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <Tooltip label={t('shell.player.open')} side="top">
            <Button variant="link" size="inline" type="button" className="truncate text-sm font-medium text-strong hover:underline" onClick={() => void window.atelier.spotify.open()}>
              {song.track}
            </Button>
          </Tooltip>
          <span className="truncate text-xs text-muted">{song.artist}</span>
        </div>
      </div>
      {song.duration > 0 && (
        <div className="grid gap-1.5">
          <Progress value={(at / song.duration) * 100} tone="active" className="h-1" />
          <span className="flex justify-between text-xs text-muted tabular-nums">
            <span>{clock(at)}</span>
            <span>{clock(song.duration)}</span>
          </span>
        </div>
      )}
      <div className="flex items-center justify-center gap-5">
        <Button variant="glyph" size="glyph" type="button" aria-label={t('shell.player.previous')} onClick={() => command('previous')}>
          <SkipBackFill className="size-5" />
        </Button>
        <Button ref={keyRef} variant="primary" size="icon" type="button" className="rounded-full" aria-label={song.playing ? t('shell.player.pause') : t('shell.player.play')} onClick={() => command('playpause')}>
          {song.playing ? <PauseFill className="size-4" /> : <PlayFill className="size-4" />}
        </Button>
        <Button variant="glyph" size="glyph" type="button" aria-label={t('shell.player.next')} onClick={() => command('next')}>
          <SkipForwardFill className="size-5" />
        </Button>
      </div>
    </div>
  )
}

/** Seconds as a player says them: '0:50', '2:09'. */
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
