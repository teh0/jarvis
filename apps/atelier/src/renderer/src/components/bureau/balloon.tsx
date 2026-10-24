import { t } from '../../../../shared/i18n'

/**
 * XP's balloon tip (docs/design/references-xp.md): a pale yellow balloon over the notification area, its point toward
 * it; an icon, a bold title and the small grey ✕ at its head, the text under them, and a click anywhere on it does what
 * it says (« Cliquez sur cette bulle pour… »). The one XP had for a full desktop: « Il y a des icônes inutilisées sur
 * votre Bureau ».
 */
export function Balloon({ icon, title, children, onOpen, onClose }: { icon: React.ReactNode; title: string; children: React.ReactNode; onOpen: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="relative w-[330px] pb-[14px] font-[family-name:var(--bureau-ui)] text-[11.5px] text-[var(--bureau-bulle-encre)]">
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => e.key === 'Enter' && onOpen()}
        className="cursor-pointer rounded-[var(--bureau-r-bulle)] [backdrop-filter:var(--bureau-flou)] border border-[var(--bureau-bulle-bord)] bg-[var(--bureau-bulle)] px-2.5 pt-2 pb-2.5 shadow-[var(--bureau-ombre-bulle)]"
      >
        <div className="mb-1 flex items-center gap-2">
          {icon}
          <b className="min-w-0 flex-1 font-bold">{title}</b>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="grid size-[15px] place-items-center rounded-[var(--bureau-r-item)] border border-[var(--bureau-bulle-fermer-bord)] text-[10px] leading-none text-[var(--bureau-bulle-fermer-encre)] hover:border-[var(--bureau-bulle-fermer-survol)] hover:text-[var(--bureau-bulle-encre)]"
            aria-label={t('bureau.close')}
          >
            ✕
          </button>
        </div>
        <div className="leading-snug">{children}</div>
      </div>
      {/* The point, toward the notification area. */}
      <svg width="22" height="16" viewBox="0 0 22 16" className="bureau-bulle-pointe absolute right-6 bottom-0" aria-hidden>
        <path d="M0 0 L20 15 L14 0" className="fill-[var(--bureau-bulle)] stroke-[var(--bureau-bulle-bord)]" strokeWidth="1" />
        <path d="M1 -1 L14 -1" className="stroke-[var(--bureau-bulle)]" strokeWidth="2.5" />
      </svg>
    </div>
  )
}
