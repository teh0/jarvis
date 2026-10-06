import { useEffect, useState } from 'react'
import type { Releve } from '../../partage/types'
import Connexions from './Connexions'

export default function App(): React.JSX.Element {
  const [inv, setInv] = useState<Releve | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const relever = (): void => {
    setErreur(null)
    window.atelier
      .relever()
      .then(setInv)
      .catch((e: Error) => setErreur(e.message))
  }

  useEffect(relever, [])

  return (
    <div className="flex h-full flex-col">
      {/* la barre de titre macOS est masquée : on lui laisse sa place */}
      <header
        className="flex shrink-0 items-center justify-between gap-4 border-b border-bordure bg-surface px-5 pb-3 pt-10"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2.5 pl-16">
          <span className="flex size-6 items-center justify-center rounded-lg bg-primaire">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M4 7h16M4 12h10M4 17h6" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold">L'atelier</span>
        </div>
        <button
          type="button"
          onClick={relever}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="min-h-8 rounded-bouton border border-bordure px-3 text-xs font-medium text-second hover:bg-creux"
        >
          Relever à nouveau
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {erreur && (
          <p className="m-6 rounded-carte border border-alerte-bord bg-alerte-fond px-4 py-3 text-sm text-alerte-texte">
            Le relevé a échoué : {erreur}
          </p>
        )}
        {!inv && !erreur && (
          <p className="m-6 text-sm text-discret">Lecture des dépôts…</p>
        )}
        {inv && <Connexions inv={inv} />}
      </main>
    </div>
  )
}
