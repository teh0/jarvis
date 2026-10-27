import { useEffect, useState } from 'react'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { t } from '../../../../shared/i18n'
import { Settings } from '@/components/design/icons'
import { AiGauge } from '@/components/bureau/aiGauge'
import { Record, useSpotify } from '../../TaskbarPlayer'
import { Button } from '@/components/ui/button'

/**
 * The user bar (GLOSSARY.md, « L'écran »), as Discord's: 56 px floating over the bottom of both left columns, a step
 * lighter than them, 8 px corners, a soft shadow. You at its left — your GitHub face, your name, and under it what
 * plays as Discord says what one listens to (the record turns, a click on it plays or pauses, on the words opens
 * Spotify), else Jarvis's version —; the AI gauge and the gear of the settings at its right.
 */
export function UserBar({ account, onSettings }: { account: string | null; onSettings: () => void }): React.JSX.Element {
  const [song, setSong] = useSpotify()
  const [version, setVersion] = useState('')
  useEffect(() => {
    void window.atelier.footer?.().then((f) => setVersion(f.version ? `v${f.version}` : '')).catch(() => undefined)
  }, [])
  const name = account ?? t('shell.you')
  return (
    <div className="absolute bottom-2 left-2 z-20 flex h-14 w-[304px] items-center gap-1 rounded-control border border-muted bg-base-low pr-1.5 pl-2 select-none">
      <Avatar name={name} src={githubPicture(account)} />
      <div className="flex min-w-0 flex-1 flex-col pl-1.5">
        <span className="truncate text-body leading-5 font-semibold text-default">{name}</span>
        {song ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <Button
              variant="link"
              size="inline"
              type="button"
              className="flex"
              onClick={() => void window.atelier.spotify.command('playpause').then(setSong)}
              title={t('shell.player.toggle')}
              aria-label={t('shell.player.toggle')}
            >
              <Record playing={song.playing} artwork={song.artwork} size={14} />
            </Button>
            <Button variant="link" size="inline" type="button" className="min-w-0 truncate text-small" onClick={() => void window.atelier.spotify.open()} title={t('shell.player.open', { track: song.track, artist: song.artist })}>
              {song.track} — {song.artist}
            </Button>
          </span>
        ) : (
          <span className="truncate font-mono text-small text-faint">{version && t('shell.version', { version })}</span>
        )}
      </div>
      <AiGauge />
      <Button
        variant="quiet"
        size="icon-sm"
        type="button"
        onClick={onSettings}
        title={`${t('shell.settings')}  (⌘,)`}
        aria-label={t('shell.settings')}
      >
        <Settings className="size-[18px]" />
      </Button>
    </div>
  )
}
