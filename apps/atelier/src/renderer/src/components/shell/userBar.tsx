import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Settings } from '@/components/design/icons'
import { AiGauge } from '@/components/bureau/aiGauge'
import { Record, useSpotify } from '../../TaskbarPlayer'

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
    <div className="absolute bottom-2 left-2 z-20 flex h-14 w-[304px] items-center gap-1 rounded-control bg-shell-raised pr-1.5 pl-2 shadow-shell select-none">
      <Avatar account={account} name={name} />
      <div className="flex min-w-0 flex-1 flex-col pl-1.5">
        <span className="truncate text-row leading-5 font-semibold text-[var(--strong-foreground)]">{name}</span>
        {song ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              className="flex shrink-0"
              onClick={() => void window.atelier.spotify.command('playpause').then(setSong)}
              title={t('shell.player.toggle')}
              aria-label={t('shell.player.toggle')}
            >
              <Record playing={song.playing} artwork={song.artwork} size={14} />
            </button>
            <button type="button" className="min-w-0 truncate text-left text-small text-muted-foreground transition-colors duration-120 hover:text-[var(--reading-foreground)]" onClick={() => void window.atelier.spotify.open()} title={t('shell.player.open', { track: song.track, artist: song.artist })}>
              {song.track} — {song.artist}
            </button>
          </span>
        ) : (
          <span className="truncate font-mono text-small text-[var(--bureau-ink-faint)]">{version && t('shell.version', { version })}</span>
        )}
      </div>
      <AiGauge />
      <button
        type="button"
        onClick={onSettings}
        title={`${t('shell.settings')}  (⌘,)`}
        aria-label={t('shell.settings')}
        className="grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]"
      >
        <Settings className="size-[18px]" />
      </button>
    </div>
  )
}

/** Your face: GitHub's picture of your account, round, 32 px by default; your initial on the lifted ground without one. */
export function Avatar({ account, name, size = 32 }: { account: string | null; name: string; size?: number }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-shell-selected text-body font-semibold text-[var(--strong-foreground)]" aria-hidden>
      {account && !failed ? <img src={`https://github.com/${account}.png?size=64`} alt="" draggable={false} className="size-full object-cover" onError={() => setFailed(true)} /> : name.charAt(0).toUpperCase()}
    </span>
  )
}
