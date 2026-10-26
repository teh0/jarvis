import { toast } from 'sonner'
import { t } from '../../../../shared/i18n'
import type { Skin } from '../theme'
import { TitleMark, WindowButton } from './window'
import { squareRadius } from './projectSquare'

/** The hue of a toast's rail: amber, it waits on you; green, something is done; none, a plain word from Jarvis. */
export type ToastTone = 'attention' | 'succes' | 'neutre'

/**
 * A toast (langage.md, « Le bureau »; it replaces XP's balloon): a 360 px card bottom right, above the bar — a 2 px
 * rail on its left in the hue of what it tells (amber only for what waits on you), a 28 px square (the project's,
 * else Jarvis's mark), the verb in white at 500, one grey line under it (two at most), a small × —, 8 px corners, the
 * shadow of what floats. Sonner slides it in over 160 ms and keeps it a few seconds; a click anywhere on it does what
 * it says, the × only closes it. No pointer, no sound of its own: Desktop.tsx plays the one chime for what waits.
 */
export function DesktopToast({ square, title, line, tone = 'neutre', onOpen, onClose }: { square?: React.ReactNode; title: string; line: React.ReactNode; tone?: ToastTone; onOpen: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="bureau-tokens light bureau-toast relative w-[360px] font-[family-name:var(--bureau-ui)] text-body text-[var(--bureau-ink)]" data-ton={tone === 'neutre' ? undefined : tone}>
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[28px_minmax(0,1fr)] items-start gap-3 p-3.5 pr-10 text-left">
        {square ?? <LogoSquare size={28} />}
        <span className="min-w-0">
          <b className="block truncate text-body font-medium text-[var(--bureau-ink-strong)]">{title}</b>
          <span className="line-clamp-2 text-small text-[var(--bureau-ink-muted)]">{line}</span>
        </span>
      </button>
      <span className="bureau-feux absolute top-2 right-2">
        <WindowButton role="close" label={t('bureau.close')} onClick={onClose} />
      </span>
    </div>
  )
}

/**
 * The toast for a change of skin (the XP easter egg, ⌘K « xp », or its « Revenir » in the settings): one line to say
 * where you landed — « Bienvenue en 2001. » / « Retour en 2026. » —, Jarvis's square; a click only closes it.
 */
export function toastSkin(skin: Skin): void {
  const key = skin === 'xp' ? 'welcomeXp' : 'welcomeJarvis'
  void toast.custom((id) => <DesktopToast title={t(`bureau.skin.${key}`)} line={t(`bureau.skin.${key}Line`)} onOpen={() => toast.dismiss(id)} onClose={() => toast.dismiss(id)} />, { duration: 5000, unstyled: true })
}

/** Jarvis's own square, for what comes from Jarvis and not from a project: the mark in a square, 28 px in a toast. */
export function LogoSquare({ size = 28 }: { size?: number }): React.JSX.Element {
  return (
    <span className="bureau-carre grid shrink-0 place-items-center" style={{ width: size, height: size, '--carre-r': squareRadius(size) } as React.CSSProperties} data-logo="" aria-hidden>
      <TitleMark size={size >= 40 ? 18 : 14} />
    </span>
  )
}
