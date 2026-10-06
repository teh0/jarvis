import { useEffect, useMemo, useState } from 'react'
import type { Candidat } from '../../partage/types'

export default function AjoutProjet({
  fermer,
  ajoute,
}: {
  fermer: () => void
  ajoute: (c: Candidat) => void
}): React.JSX.Element {
  const [tous, setTous] = useState<Candidat[] | null>(null)
  const [q, setQ] = useState('')
  const [choisi, setChoisi] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.candidats().then(setTous)
  }, [])

  const groupes = useMemo(() => {
    if (!tous) return []
    const filtres = q
      ? tous.filter((c) => (c.slug + c.nom).toLowerCase().includes(q.toLowerCase()))
      : tous
    const par = new Map<string, Candidat[]>()
    for (const c of filtres) {
      const org = c.slug.split('/')[0]
      par.set(org, [...(par.get(org) ?? []), c])
    }
    return [...par.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [tous, q])

  const retenu = tous?.find((c) => c.chemin === choisi) ?? null

  return (
    <div className="fixed inset-0 z-10 flex items-start justify-center bg-[rgb(2_6_23/0.35)] px-6 py-14">
      <div className="flex max-h-full w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-surface shadow-[0_16px_40px_rgb(2_6_23/0.25)]">
        <div className="flex items-center justify-between gap-3 border-b border-creux px-6 py-4">
          <h2 className="text-base font-semibold">Ajouter un projet</h2>
          <button type="button" onClick={fermer} aria-label="Fermer" className="p-1.5 text-trait hover:text-second">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <p className="mb-4 text-sm leading-relaxed text-discret">
            Les dépôts trouvés sur cette machine qui ont un remote GitHub. Les périmètres seront lus au moment de
            l'ajout.
          </p>

          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tous ? `Chercher parmi ${tous.length} dépôts` : 'Lecture du disque…'}
            className="mb-4 min-h-11 w-full rounded-bouton border border-bordure bg-surface px-3.5 text-sm outline-none focus:border-primaire"
          />

          {!tous && <p className="text-sm text-discret">Lecture du disque…</p>}
          {tous && tous.length === 0 && (
            <p className="text-sm text-discret">Tous les dépôts trouvés sont déjà ajoutés.</p>
          )}

          <div className="overflow-hidden rounded-carte border border-bordure">
            {groupes.map(([org, liste]) => (
              <div key={org}>
                <div className="border-b border-creux bg-creux px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
                  {org}
                </div>
                {liste.map((c) => {
                  const actif = c.chemin === choisi
                  return (
                    <button
                      key={c.chemin}
                      type="button"
                      onClick={() => setChoisi(c.chemin)}
                      aria-pressed={actif}
                      className={`flex min-h-14 w-full items-center gap-3 border-b border-creux px-4 py-3 text-left ${
                        actif ? 'border-l-2 border-l-primaire bg-primaire-fond/40' : 'border-l-2 border-l-transparent'
                      }`}
                    >
                      <span
                        className={`size-[15px] shrink-0 rounded-full border-[1.5px] ${
                          actif ? 'border-[5px] border-primaire' : 'border-trait'
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-[13px] text-encre">{c.slug}</span>
                        <span className="block font-mono text-[11px] text-discret">
                          {c.chemin.replace(/^\/Users\/[^/]+/, '~')} · {c.branche}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-creux px-6 py-4">
          <button
            type="button"
            onClick={fermer}
            className="min-h-10 rounded-bouton border border-bordure px-4 text-sm font-medium text-second hover:bg-creux"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!retenu}
            onClick={() => retenu && ajoute(retenu)}
            className="min-h-10 rounded-bouton bg-primaire px-4 text-sm font-semibold text-white shadow-haute disabled:opacity-40 disabled:shadow-none"
          >
            {retenu ? `Ajouter ${retenu.nom}` : 'Choisis un dépôt'}
          </button>
        </div>
      </div>
    </div>
  )
}
