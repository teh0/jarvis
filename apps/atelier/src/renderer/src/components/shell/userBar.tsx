import { useEffect, useState } from 'react'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { t } from '../../../../shared/i18n'
import { Settings } from '@/components/ui/icons'
import { AiGauge } from '@/components/shell/aiGauge'
import { Record, useSpotify } from './player'
import { Button } from '@/components/ui/button'
import { StateDot } from '@/components/ui/state-dot'

/**
 * The user bar (GLOSSARY.md, 'The screen'), as Discord's panel (Theo, 2026-10-28: 'everything is too tight'): 56 px
 * floating over the bottom of both left columns, a step lighter than them, 8 px corners, 8 px inside and between its
 * parts. You at its left — your GitHub face at 32 with its green dot, your name at 14/500, and under it, at 12, what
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
    <div className="absolute bottom-2 left-2 z-20 flex h-14 w-[304px] items-center gap-2 rounded-control border border-muted bg-base-low px-2 select-none">
      <span className="relative shrink-0">
        <Avatar name={name} src={githubPicture(account)} size={32} relief />
        <StateDot state="success" size="md" className="absolute -right-0.5 -bottom-0.5 ring-2 ring-bg-base-low" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium text-default">{name}</span>
        {song ? (
          <span className="flex min-w-0 items-center gap-1.5 text-muted">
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
            <Button variant="link" size="inline" type="button" className="min-w-0 truncate text-xs" onClick={() => void window.atelier.spotify.open()} title={t('shell.player.open', { track: song.track, artist: song.artist })}>
              {song.track} — {song.artist}
            </Button>
          </span>
        ) : (
          <span className="truncate font-mono text-xs text-muted">{version && t('shell.version', { version })}</span>
        )}
      </div>
      <span className="ml-1 flex shrink-0 items-center gap-1">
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
      </span>
    </div>
  )
}
