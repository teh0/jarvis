import { toast } from 'sonner'
import { t } from '../../../../shared/i18n'
import type { Skin } from '../theme'
import { WindowButton } from './window'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Pressable } from '@/components/ui/pressable'
import { CheckFilled, TriangleAlert } from '@/components/design/icons'

/** What a toast tells: it waits on you (amber sign), something is done (green check), a plain word from Jarvis (no sign). */
export type ToastTone = 'attention' | 'succes' | 'neutre'

/**
 * A toast (langage.md, « Le bureau »; it replaces XP's balloon): a 360 px card bottom right, above the bar — a plain
 * floating surface with its subtle rule, a 28 px square (the project's, else Jarvis's mark), the verb in white at 500
 * after a small sign of what it tells (amber only for what waits on you, no left rail), one grey line under it (two
 * at most), a small × —, 12 px corners, the shadow of what floats. Sonner slides it in over 160 ms and keeps it a few seconds; a click anywhere on it does what
 * it says, the × only closes it. No pointer, no sound of its own.
 */
export function DesktopToast({ square, title, line, tone = 'neutre', onOpen, onClose }: { square?: React.ReactNode; title: string; line: React.ReactNode; tone?: ToastTone; onOpen: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="relative w-[360px] rounded-lg border border-subtle bg-surface-high text-body text-default shadow-float">
      <Pressable onClick={onOpen} className="grid w-full grid-cols-[28px_minmax(0,1fr)] items-start gap-3 p-3.5 pr-10 text-left">
        {square ?? <JarvisMark size={28} />}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-1.5">
            {tone === 'attention' && <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning-text" />}
            {tone === 'succes' && <CheckFilled aria-hidden className="size-4 shrink-0 text-success-text" />}
            <b className="block truncate text-body font-medium text-strong">{title}</b>
          </span>
          <span className="line-clamp-2 text-small text-muted">{line}</span>
        </span>
      </Pressable>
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

