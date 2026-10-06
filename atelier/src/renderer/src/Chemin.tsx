import { useEffect, useRef, useState } from 'react'
import type { Editeur } from '../../partage/types'

/** Les éditeurs sont lus une fois pour toute la session. */
let cache: Editeur[] | null = null

/**
 * Un chemin cliquable : ouvre un menu pour aller voir le dossier dans le
 * Finder, l'ouvrir dans un éditeur, ou copier le chemin.
 */
export default function Chemin({
  chemin,
  libelle,
  mono = true,
}: {
  chemin: string
  libelle?: string
  mono?: boolean
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const [editeurs, setEditeurs] = useState<Editeur[]>(cache ?? [])
  const [copie, setCopie] = useState(false)
  const ancre = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ouvert || cache) return
    window.atelier.editeurs().then((l) => {
      cache = l
      setEditeurs(l)
    })
  }, [ouvert])

  useEffect(() => {
    if (!ouvert) return
    const auClavier = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOuvert(false)
    }
    document.addEventListener('keydown', auClavier)
    return () => document.removeEventListener('keydown', auClavier)
  }, [ouvert])

  const affiche = libelle ?? chemin.replace(/^\/Users\/[^/]+/, '~')
  const ligne =
    'flex w-full min-h-9 items-center gap-2.5 px-3 text-left text-[13px] text-second hover:bg-creux'

  return (
    <div ref={ancre} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        title="Ouvrir ce dossier"
        className={`rounded-chip px-2 py-0.5 text-[13px] hover:bg-bordure ${
          mono ? 'font-mono' : ''
        } ${ouvert ? 'bg-bordure' : 'bg-creux'} text-encre`}
      >
        {affiche}
      </button>

      {ouvert && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOuvert(false)} />
          <div className="absolute left-0 top-[calc(100%+6px)] z-20 w-[248px] overflow-hidden rounded-carte border border-bordure bg-surface py-1 shadow-[0_16px_40px_rgb(2_6_23/0.12)]">
            <button
              type="button"
              className={ligne}
              onClick={() => {
                window.atelier.finder(chemin)
                setOuvert(false)
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-trait)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
              </svg>
              Révéler dans le Finder
            </button>

            {editeurs.length > 0 && <div className="my-1 h-px bg-creux" />}

            {editeurs.map((e) => (
              <button
                key={e.id}
                type="button"
                className={ligne}
                onClick={() => {
                  window.atelier.ouvrirDans(chemin, e.chemin)
                  setOuvert(false)
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-trait)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  <path d="M15 3h6v6M21 3l-9 9M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
                </svg>
                Ouvrir dans {e.nom}
              </button>
            ))}

            <div className="my-1 h-px bg-creux" />

            <button
              type="button"
              className={ligne}
              onClick={() => {
                window.atelier.copier(chemin)
                setCopie(true)
                setTimeout(() => {
                  setCopie(false)
                  setOuvert(false)
                }, 700)
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-trait)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </svg>
              {copie ? 'Copié' : 'Copier le chemin'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
