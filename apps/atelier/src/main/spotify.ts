import { execFile } from 'node:child_process'
import type { SpotifyState } from '../shared/types.js'

/**
 * A mini player for the footer (Theo, 2026-10-15: « avec le moins de dev possible »): the Spotify app
 * already open on the Mac, driven by AppleScript — no account to link, no token. Jarvis never opens
 * Spotify: closed, there is nothing to show.
 */

const osa = (script: string): Promise<string> =>
  new Promise((done) => execFile('osascript', ['-e', script], { timeout: 4000 }, (e, out) => done(e ? '' : out.trim())))

const READ = `if application "Spotify" is running then
  tell application "Spotify"
    if player state is stopped then return ""
    return (player state as string) & linefeed & (name of current track) & linefeed & (artist of current track) & linefeed & (artwork url of current track)
  end tell
end if
return ""`

/** What plays: null when Spotify is closed or stopped. */
export async function spotifyState(): Promise<SpotifyState> {
  const out = await osa(READ)
  if (!out) return null
  const [state, track = '', artist = '', artwork = ''] = out.split('\n')
  return { playing: state === 'playing', track, artist, artwork }
}

const COMMANDS = { playpause: 'playpause', next: 'next track', previous: 'previous track' } as const

/** A button pressed: sent to Spotify only if it runs. */
export async function spotifyCommand(c: keyof typeof COMMANDS): Promise<SpotifyState> {
  if (!(c in COMMANDS)) return spotifyState()
  await osa(`if application "Spotify" is running then tell application "Spotify" to ${COMMANDS[c]}`)
  return spotifyState()
}
