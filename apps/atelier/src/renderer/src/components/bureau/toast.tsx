import { toast } from 'sonner'
import { t } from '../../../../shared/i18n'
import type { Skin } from '../theme'
import { TitleMark } from './window'

/**
 * A toast (langage.md, « Jarvis OS »; it replaces XP's balloon): a card bottom right, above the bar — a square on the
 * left (the project's, else Jarvis's mark), the verb in white, one grey line under it. Sonner slides it in and keeps
 * it a few seconds; a click anywhere on it does what it says, the small × only closes it. No pointer, no sound of
 * its own: Desktop.tsx plays the one chime for what waits on you.
 */
export function DesktopToast({ square, title, line, onOpen, onClose }: { square?: React.ReactNode; title: string; line: React.ReactNode; onOpen: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="bureau-tokens light bureau-toast relative w-[320px] font-[family-name:var(--bureau-ui)] text-ui text-[var(--bureau-encre)]">
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[32px_minmax(0,1fr)] items-center gap-3 p-3 pr-8 text-left">
        {square ?? <LogoSquare />}
        <span className="min-w-0">
          <b className="block truncate font-medium text-[var(--bureau-encre-forte)]">{title}</b>
          <span className="line-clamp-2 text-note text-[var(--bureau-encre-douce)]">{line}</span>
        </span>
      </button>
      <button type="button" onClick={onClose} className="absolute top-2 right-2 grid size-5 place-items-center text-[var(--bureau-encre-douce)] hover:text-[var(--bureau-encre)]" aria-label={t('bureau.close')}>
        ×
      </button>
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

/** Jarvis's own square, for what comes from Jarvis and not from a project: the mark in a 32 px square. */
export function LogoSquare({ size = 32 }: { size?: number }): React.JSX.Element {
  return (
    <span className="bureau-carre grid shrink-0 place-items-center" style={{ width: size, height: size }} data-logo="" aria-hidden>
      <TitleMark />
    </span>
  )
}
