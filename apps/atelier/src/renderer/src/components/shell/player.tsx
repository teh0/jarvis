import { useEffect, useState } from 'react'
import type { SpotifyState } from '../../../../shared/types'
import './player.css'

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

/**
 * The record, 22 px: a disc with a thin rim and a hole in its middle, the cover on its face when there is one, else
 * grooves drawn by the skin (player.css, `.player-disc`); it turns slowly while the track plays and stays where it
 * stopped on pause — still altogether when the Mac asks for less motion.
 */
export function Record({ playing, artwork, size = 22 }: { playing: boolean; artwork?: string | null; size?: number }): React.JSX.Element {
  return (
    <span className="player-disc relative grid shrink-0 place-items-center overflow-hidden rounded-full" style={{ width: size, height: size }} data-playing={playing ? '' : undefined} aria-hidden>
      {artwork && <img src={artwork} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />}
      <span className="player-disc-hole relative size-1.5 rounded-full" />
    </span>
  )
}
