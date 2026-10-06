export type Page = 'projets' | 'tickets' | 'decisions' | 'connexions'

const ICONES: Record<Page, React.JSX.Element> = {
  projets: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  tickets: <path d="M4 5h5v14H4zM10 5h5v9h-5zM16 5h4v6h-4z" />,
  decisions: <path d="M12 3v3M12 18v3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h3M18 12h3M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />,
  connexions: <path d="M9 12h6M6 9a3 3 0 0 0 0 6h2M18 9a3 3 0 0 1 0 6h-2" />,
}

const LIBELLES: Record<Page, string> = {
  projets: 'Les projets',
  tickets: 'Les tickets',
  decisions: 'Les décisions',
  connexions: 'Les connexions',
}

export default function Rail({
  page,
  aller,
  alertes,
  ouvrirReglages,
}: {
  page: Page
  aller: (p: Page) => void
  alertes: Partial<Record<Page, number>>
  ouvrirReglages: () => void
}): React.JSX.Element {
  return (
    <nav className="flex w-[216px] shrink-0 flex-col gap-0.5 border-r border-bordure bg-surface px-3 py-3">
      {(Object.keys(LIBELLES) as Page[]).map((p) => {
        const actif = p === page
        const n = alertes[p]
        return (
          <button
            key={p}
            type="button"
            onClick={() => aller(p)}
            aria-current={actif ? 'page' : undefined}
            className={`flex min-h-9 items-center justify-between gap-2.5 rounded-bouton px-2.5 text-sm ${
              actif ? 'bg-primaire-fond font-medium text-primaire' : 'text-second hover:bg-creux'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke={actif ? 'currentColor' : 'var(--color-trait)'}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                {ICONES[p]}
              </svg>
              {LIBELLES[p]}
            </span>
            {n ? (
              <span className="rounded-full bg-alerte px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-white">
                {n}
              </span>
            ) : null}
          </button>
        )
      })}

      <div className="mt-auto border-t border-bordure pt-2">
        <button
          type="button"
          onClick={ouvrirReglages}
          className="flex min-h-9 w-full items-center gap-2.5 rounded-bouton px-2.5 text-sm text-second hover:bg-creux"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-trait)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
          Réglages
        </button>
      </div>
    </nav>
  )
}
