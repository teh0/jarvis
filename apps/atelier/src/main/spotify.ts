import { execFile } from 'node:child_process'
import type { SpotifyState } from '../shared/types.js'

/**
 * A mini player (2026-10-15: with as little code as possible): the Spotify app
 * already open on the Mac, driven by AppleScript — no account to link, no token. Jarvis never opens
 * Spotify: closed, there is nothing to show.
 */

const osa = (script: string): Promise<string> =>
  new Promise((done) => execFile('osascript', ['-e', script], { timeout: 4000 }, (e, out) => done(e ? '' : out.trim())))

const READ = `if application "Spotify" is running then
  tell application "Spotify"
    if player state is stopped then return ""
    return (player state as string) & linefeed & (name of current track) & linefeed & (artist of current track) & linefeed & (artwork url of current track) & linefeed & (album of current track) & linefeed & (player position as string) & linefeed & ((duration of current track) as string)
  end tell
end if
return ""`

/** What plays: null when Spotify is closed or stopped. */
export const spotifyState = async (): Promise<SpotifyState> => stateOf(await osa(READ))

/** The reading's lines as what plays. */
function stateOf(out: string): SpotifyState {
  if (!out) return null
  const [state, track = '', artist = '', artwork = '', album = '', position = '0', duration = '0'] = out.split('\n')
  // AppleScript writes decimals the Mac's way ("12,5" in French); the duration is in milliseconds.
  const seconds = (x: string): number => Number(x.replace(',', '.')) || 0
  return { playing: state === 'playing', track, artist, artwork, album, position: seconds(position), duration: seconds(duration) / 1000 }
}

const COMMANDS = { playpause: 'playpause', next: 'next track', previous: 'previous track' } as const

/**
 * A button pressed: sent to Spotify only if it runs, and what plays read back in the same script — one `osascript`
 * instead of two, each costing its start (the click's answer came seconds late).
 */
export async function spotifyCommand(c: keyof typeof COMMANDS): Promise<SpotifyState> {
  if (!(c in COMMANDS)) return spotifyState()
  // A short pause before reading back: Spotify updates its state just after the command, not with it.
  return stateOf(await osa(`if application "Spotify" is running then tell application "Spotify" to ${COMMANDS[c]}\ndelay 0.15\n${READ}`))
}

/** Spotify opened, on the person's click only. */
export const spotifyOpen = (): Promise<void> => new Promise((done) => execFile('open', ['-a', 'Spotify'], () => done()))
