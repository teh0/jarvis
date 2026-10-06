import { useEffect, useMemo, useState } from 'react'
import type { Ticket, Colonne, Projet } from '../../partage/types'

type Entete = { id: Colonne; titre: string; teinte: string }

export default function Tickets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [colonnes, setColonnes] = useState<Entete[]>([])
  const [filtre, setFiltre] = useState<string>('Tous')
  const [choisi, setChoisi] = useState<number | null>(null)
  const [occupe, setOccupe] = useState(false)

  const charger = (): void => {
    setOccupe(true)
    Promise.all([window.atelier.tickets(), window.atelier.colonnes()])
      .then(([t, c]) => {
        setTickets(t)
        setColonnes(c)
      })
      .finally(() => setOccupe(false))
  }

  useEffect(charger, [])

  const visibles = useMemo(
    () => (tickets ?? []).filter((t) => filtre === 'Tous' || t.projet === filtre),
    [tickets, filtre],
  )
  const retenu = visibles.find((t) => t.numero === choisi && t.projet === (filtre === 'Tous' ? t.projet : filtre))

  if (projets.length === 0)
    return <Vide titre="Les tickets" texte="Ajoute d'abord un projet : les tickets viennent des issues de son dépôt." />

  if (!tickets) return <p className="m-8 text-sm text-discret">Lecture des issues…</p>

  return (
    <div className="flex h-full">
      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-medium leading-tight">Les tickets</h1>
            <p className="mt-2 text-sm leading-snug text-discret">
              {visibles.length} issue{visibles.length > 1 ? 's' : ''} ouverte{visibles.length > 1 ? 's' : ''}, rangées
              par leur label de triage. Une issue dont une PR est ouverte passe en revue, quel que soit son label.
            </p>
          </div>
          <button
            type="button"
            onClick={charger}
            disabled={occupe}
            className="min-h-9 rounded-bouton border border-bordure px-3 text-xs font-medium text-second hover:bg-creux disabled:opacity-50"
          >
            {occupe ? 'Lecture…' : 'Relire GitHub'}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {['Tous', ...projets.map((p) => p.nom)].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setFiltre(n)}
              aria-pressed={filtre === n}
              className={`min-h-9 rounded-full border px-3.5 text-[13px] font-medium ${
                filtre === n
                  ? 'border-encre bg-encre text-white'
                  : 'border-bordure bg-surface text-second hover:bg-creux'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-start gap-3">
          {colonnes.map((c) => {
            const cartes = visibles.filter((t) => t.colonne === c.id)
            return (
              <section key={c.id} className="flex min-w-0 flex-1 basis-[180px] flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-second">
                    <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.teinte }} />
                    {c.titre}
                  </span>
                  <span className="text-[11px] tabular-nums text-discret">{cartes.length}</span>
                </div>
                <div className="flex min-h-[80px] flex-col gap-2 rounded-carte bg-creux p-2">
                  {cartes.map((t) => (
                    <Carte key={t.slug + t.numero} t={t} actif={t.numero === choisi} choisir={() => setChoisi(t.numero)} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      {retenu && <Peek t={retenu} fermer={() => setChoisi(null)} />}
    </div>
  )
}

function Carte({ t, actif, choisir }: { t: Ticket; actif: boolean; choisir: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={choisir}
      aria-pressed={actif}
      className={`flex w-full flex-col items-start gap-2 rounded-bouton border bg-surface p-3 text-left ${
        actif ? 'border-primaire shadow-haute' : 'border-bordure'
      }`}
    >
      <span className="flex flex-wrap items-center gap-1.5">
        {t.spec && (
          <span className="rounded-chip bg-primaire-fond px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-primaire">
            spec
          </span>
        )}
        <code className="font-mono text-[11px] leading-none text-discret">#{t.numero}</code>
      </span>
      <span className="text-[13px] font-medium leading-snug text-encre">{t.titre}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium leading-none text-second">{t.projet}</span>
        {t.pr && (
          <span className="rounded-chip bg-succes-fond px-1.5 py-1 font-mono text-[10px] leading-none text-succes-texte">
            PR #{t.pr}
          </span>
        )}
      </span>
    </button>
  )
}

function Peek({ t, fermer }: { t: Ticket; fermer: () => void }): React.JSX.Element {
  return (
    <aside className="flex w-[480px] shrink-0 flex-col border-l border-bordure bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-creux px-5 py-3.5">
        <span className="truncate font-mono text-xs text-discret">
          {t.projet} / #{t.numero}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.open(t.url)}
            className="min-h-8 rounded-bouton border border-bordure px-2.5 text-xs font-medium text-second hover:bg-creux"
          >
            Sur GitHub
          </button>
          <button type="button" onClick={fermer} aria-label="Fermer" className="p-1.5 text-trait hover:text-second">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <h2 className="text-[22px] font-semibold leading-snug">{t.titre}</h2>

        <dl className="mt-5 flex flex-col gap-0.5">
          <Prop label="Projet" valeur={t.projet} />
          <Prop label="Dépôt" valeur={t.slug} mono />
          <Prop label="Labels" valeur={t.labels.join(', ') || '—'} mono />
          <Prop label="Assigné à" valeur={t.assigne ?? '—'} />
          <Prop label="Pull request" valeur={t.pr ? `#${t.pr}` : '—'} mono />
          <Prop label="Mis à jour" valeur={new Date(t.majLe).toLocaleString('fr-FR')} />
        </dl>

        {t.extrait && (
          <div className="mt-6 border-t border-creux pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Extrait</div>
            <p className="text-[13px] leading-relaxed text-second">{t.extrait}…</p>
          </div>
        )}

        <div className="mt-6 rounded-carte border border-bordure bg-creux px-4 py-3.5">
          <p className="text-[13px] leading-relaxed text-discret">
            Aucune session n'a encore tourné sur ce ticket. Le terminal et l'arbre des sous-agents arrivent ici
            quand l'app saura lancer un agent.
          </p>
        </div>
      </div>
    </aside>
  )
}

function Prop({ label, valeur, mono }: { label: string; valeur: string; mono?: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-2.5 py-1">
      <dt className="w-[116px] shrink-0 text-[13px] text-discret">{label}</dt>
      <dd className={`min-w-0 break-words text-[13px] text-encre ${mono ? 'font-mono text-xs' : ''}`}>{valeur}</dd>
    </div>
  )
}

function Vide({ titre, texte }: { titre: string; texte: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{titre}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-discret">{texte}</p>
    </div>
  )
}
