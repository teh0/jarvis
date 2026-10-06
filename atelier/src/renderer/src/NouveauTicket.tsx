import { useState } from 'react'
import type { Projet } from '../../partage/types'
import { MODELES, modele, type TypeTicket } from '../../partage/modeles'

/**
 * Un ticket se crée ici, avec le gabarit de son type déjà posé. Le gabarit est
 * un point de départ qu'on écrase, pas un formulaire : les sections qui restent
 * vides disent qu'on n'a pas fini de réfléchir.
 */
export default function NouveauTicket({
  projets,
  fermer,
  cree,
}: {
  projets: Projet[]
  fermer: () => void
  cree: (url: string) => void
}): React.JSX.Element {
  const [type, setType] = useState<TypeTicket>('feature')
  const [slug, setSlug] = useState(projets[0]?.slug ?? '')
  const [titre, setTitre] = useState('')
  const [corps, setCorps] = useState(modele('feature').corps)
  const [touche, setTouche] = useState(false)
  const [pret, setPret] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const m = modele(type)

  // Changer de type réécrit le corps, sauf si on a déjà commencé à l'écrire.
  const choisirType = (t: TypeTicket): void => {
    setType(t)
    if (!touche) setCorps(modele(t).corps)
  }

  const envoyer = (): void => {
    setOccupe(true)
    setErreur(null)
    window.atelier
      .creerTicket({ slug, type, titre: titre.trim(), corps, pret })
      .then((r) => (r.ok ? cree(r.url) : setErreur(r.erreur || 'GitHub a refusé la création.')))
      .finally(() => setOccupe(false))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-encre/25 px-6 py-10">
      <div className="flex w-full max-w-[760px] flex-col rounded-carte border border-bordure bg-surface shadow-haute">
        <div className="flex items-center justify-between gap-3 border-b border-bordure px-6 py-4">
          <h2 className="text-[17px] font-semibold">Un nouveau ticket</h2>
          <button type="button" onClick={fermer} aria-label="Fermer" className="p-1.5 text-trait hover:text-second">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-5 px-6 py-5">
          <div className="flex flex-wrap gap-2.5">
            {MODELES.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => choisirType(x.id)}
                aria-pressed={type === x.id}
                className={`flex min-h-11 items-center gap-2.5 rounded-bouton border px-4 text-[14px] font-medium ${
                  type === x.id ? 'border-primaire bg-primaire-fond text-primaire' : 'border-bordure text-second hover:bg-creux'
                }`}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: x.teinte }} />
                {x.nom}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Dépôt</span>
            <select
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="min-h-10 rounded-bouton border border-bordure bg-surface px-3 font-mono text-[13px] text-encre"
            >
              {projets.map((p) => (
                <option key={p.chemin} value={p.slug}>
                  {p.slug}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Titre</span>
            <input
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder={m.amorce}
              className="min-h-10 rounded-bouton border border-bordure px-3 text-[14px] text-encre placeholder:text-trait"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
              Corps — gabarit {m.nom.toLowerCase()}
            </span>
            <textarea
              value={corps}
              onChange={(e) => {
                setCorps(e.target.value)
                setTouche(true)
              }}
              rows={18}
              spellCheck={false}
              className="rounded-bouton border border-bordure px-3 py-2.5 font-mono text-[12px] leading-relaxed text-encre"
            />
          </label>

          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={pret}
              onChange={(e) => setPret(e.target.checked)}
              className="mt-0.5 size-4 accent-primaire"
            />
            <span className="text-[13px] leading-snug text-second">
              Prêt pour un agent
              <span className="block text-discret">
                Sinon il arrive dans « À trier », avec le label <code className="font-mono">needs-triage</code>.
              </span>
            </span>
          </label>

          {erreur && (
            <p className="rounded-carte border border-alerte-bord bg-alerte-fond px-4 py-3 text-[13px] leading-relaxed text-alerte-texte">
              {erreur}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-bordure px-6 py-4">
          <span className="font-mono text-[11px] text-discret">
            labels : {m.label}, {pret ? 'ready-for-agent' : 'needs-triage'}
          </span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={fermer}
              className="min-h-10 rounded-bouton border border-bordure px-3.5 text-[13px] font-medium text-second hover:bg-creux"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={envoyer}
              disabled={occupe || titre.trim().length === 0 || slug === ''}
              className="min-h-10 rounded-bouton bg-primaire px-4 text-[13px] font-semibold text-white disabled:opacity-40"
            >
              {occupe ? 'Création…' : 'Créer sur GitHub'}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
