import { useEffect, useMemo, useState } from 'react'
import type { Ticket, Colonne, Projet } from '../../partage/types'

type Entete = { id: Colonne; titre: string; teinte: string }

/** Un chantier et ses tranches. Sans chantier, les tickets isolés d'un projet. */
type Groupe = { cle: string; chantier: Ticket | null; projet: string; tranches: Ticket[] }

const cle = (t: Ticket): string => `${t.slug}#${t.numero}`

/**
 * Deux niveaux, parce que le travail en a deux : un chantier porte des tranches.
 * Les afficher au même rang laissait croire qu'un chantier était une tâche, et
 * comptait ses tranches deux fois.
 */
function grouper(tickets: Ticket[]): Groupe[] {
  const parCle = new Map<string, Groupe>()
  for (const c of tickets.filter((t) => t.chantier))
    parCle.set(cle(c), { cle: cle(c), chantier: c, projet: c.projet, tranches: [] })

  const isoles = new Map<string, Ticket[]>()
  for (const t of tickets) {
    if (t.chantier) continue
    const g = t.parent === null ? undefined : parCle.get(`${t.slug}#${t.parent}`)
    if (g) g.tranches.push(t)
    else isoles.set(t.projet, [...(isoles.get(t.projet) ?? []), t])
  }

  for (const g of parCle.values())
    // Ce qui peut démarrer passe devant ce qui attend : c'est la seule question
    // qu'on pose à ce tableau.
    g.tranches.sort((a, b) => Number(a.bloque) - Number(b.bloque) || a.numero - b.numero)

  return [
    ...[...parCle.values()].sort((a, b) => b.tranches.length - a.tranches.length),
    ...[...isoles.entries()].map(([projet, tranches]) => ({
      cle: `isoles:${projet}`,
      chantier: null,
      projet,
      tranches: tranches.sort((a, b) => b.numero - a.numero),
    })),
  ]
}

export default function Tickets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [colonnes, setColonnes] = useState<Entete[]>([])
  const [filtre, setFiltre] = useState<string>('Tous')
  const [choisi, setChoisi] = useState<string | null>(null)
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
  const groupes = useMemo(() => grouper(visibles), [visibles])
  const retenu = visibles.find((t) => cle(t) === choisi) ?? null
  const chantiers = visibles.filter((t) => t.chantier).length
  const tranches = visibles.length - chantiers
  const prets = visibles.filter((t) => !t.chantier && t.colonne === 'pour-agent' && !t.bloque).length

  if (projets.length === 0)
    return <Vide titre="Les tickets" texte="Ajoute d'abord un projet : les tickets viennent des issues de son dépôt." />

  if (!tickets) return <p className="m-8 text-sm text-discret">Lecture des issues…</p>

  return (
    <div className="flex h-full">
      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-medium leading-tight">Les tickets</h1>
            <p className="mt-2 max-w-[78ch] text-sm leading-snug text-discret">
              {chantiers} chantier{chantiers > 1 ? 's' : ''} et {tranches} ticket{tranches > 1 ? 's' : ''} ouvert
              {tranches > 1 ? 's' : ''}. {prets} peu{prets > 1 ? 'vent' : 't'} démarrer tout de suite : les autres
              attendent une tranche qui n'est pas finie.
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

        <div className="sticky top-0 z-10 -mx-1 mt-5 grid grid-cols-5 gap-3 bg-fond px-1 pb-2 pt-1">
          {colonnes.map((c) => (
            <span
              key={c.id}
              className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-second"
            >
              <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.teinte }} />
              <span className="truncate">{c.titre}</span>
            </span>
          ))}
        </div>

        {groupes.map((g) => (
          <Couloir key={g.cle} g={g} colonnes={colonnes} choisi={choisi} choisir={setChoisi} />
        ))}

        {groupes.length === 0 && (
          <p className="mt-6 text-sm text-discret">Aucune issue ouverte sur ce périmètre.</p>
        )}
      </div>

      {retenu && (
        <Peek t={retenu} tous={visibles} fermer={() => setChoisi(null)} choisir={setChoisi} />
      )}
    </div>
  )
}

function Couloir({
  g,
  colonnes,
  choisi,
  choisir,
}: {
  g: Groupe
  colonnes: Entete[]
  choisi: string | null
  choisir: (c: string) => void
}): React.JSX.Element {
  const c = g.chantier
  const av = c?.avancement ?? null
  const bloques = g.tranches.filter((t) => t.bloque).length

  return (
    <section className="mt-3.5">
      {c ? (
        <button
          type="button"
          onClick={() => choisir(cle(c))}
          aria-pressed={choisi === cle(c)}
          className={`flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-t-carte border border-b-0 px-3.5 py-2.5 text-left ${
            choisi === cle(c) ? 'border-primaire bg-primaire-fond/40' : 'border-bordure bg-surface'
          }`}
        >
          <span className="rounded-chip bg-primaire-fond px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-primaire">
            chantier
          </span>
          <code className="font-mono text-[11px] leading-none text-discret">#{c.numero}</code>
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-encre">{c.titre}</span>
          {bloques > 0 && (
            <span className="shrink-0 text-[11px] text-discret">
              {bloques} en attente d&apos;une autre tranche
            </span>
          )}
          {av && <Avancement faits={av.faits} total={av.total} />}
          <span className="shrink-0 text-[11px] font-medium text-second">{c.projet}</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-t-carte border border-b-0 border-bordure bg-surface px-3.5 py-2.5">
          <span className="rounded-chip bg-creux px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-discret">
            hors chantier
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] text-second">
            {g.tranches.length} ticket{g.tranches.length > 1 ? 's' : ''} qui ne descend
            {g.tranches.length > 1 ? 'ent' : ''} d&apos;aucune spec
          </span>
          <span className="shrink-0 text-[11px] font-medium text-second">{g.projet}</span>
        </div>
      )}

      {g.tranches.length === 0 ? (
        <p className="rounded-b-carte border border-bordure bg-creux px-3.5 py-3 text-[13px] leading-relaxed text-discret">
          {av && av.total > 0
            ? `Les ${av.total} tranches de ce chantier sont faites. Il reste à le fermer.`
            : 'Pas encore découpé en tickets. C’est to-tickets qui écrit les tranches et leurs arêtes bloquantes.'}
        </p>
      ) : (
        <div className="grid grid-cols-5 gap-3 rounded-b-carte border border-bordure bg-creux p-2">
          {colonnes.map((col) => (
            <div key={col.id} className="flex min-h-[56px] min-w-0 flex-col gap-2">
              {g.tranches
                .filter((t) => t.colonne === col.id)
                .map((t) => (
                  <Carte key={cle(t)} t={t} actif={cle(t) === choisi} choisir={() => choisir(cle(t))} />
                ))}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function Avancement({ faits, total }: { faits: number; total: number }): React.JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-bordure">
        <span
          className="block h-full rounded-full bg-succes"
          style={{ width: `${total === 0 ? 0 : (faits / total) * 100}%` }}
        />
      </span>
      <span className="font-mono text-[11px] tabular-nums text-discret">
        {faits}/{total}
      </span>
    </span>
  )
}

function Carte({ t, actif, choisir }: { t: Ticket; actif: boolean; choisir: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={choisir}
      aria-pressed={actif}
      className={`flex w-full flex-col items-start gap-2 rounded-bouton border p-3 text-left ${
        actif ? 'border-primaire bg-surface shadow-haute' : 'border-bordure bg-surface'
      } ${t.bloque ? 'border-dashed bg-transparent' : ''}`}
    >
      <span className="flex w-full flex-wrap items-center gap-1.5">
        <code className="font-mono text-[11px] leading-none text-discret">#{t.numero}</code>
        {t.bloque && (
          <span className="rounded-chip bg-creux px-1.5 py-1 font-mono text-[10px] leading-none text-discret">
            après #{t.bloquePar.join(', #')}
          </span>
        )}
      </span>
      <span className={`text-[13px] font-medium leading-snug ${t.bloque ? 'text-discret' : 'text-encre'}`}>
        {t.titre}
      </span>
      {(t.pr || t.assigne) && (
        <span className="flex flex-wrap items-center gap-1.5">
          {t.pr && (
            <span className="rounded-chip bg-succes-fond px-1.5 py-1 font-mono text-[10px] leading-none text-succes-texte">
              PR #{t.pr}
            </span>
          )}
          {t.assigne && <span className="text-[11px] leading-none text-second">{t.assigne}</span>}
        </span>
      )}
    </button>
  )
}

function Peek({
  t,
  tous,
  fermer,
  choisir,
}: {
  t: Ticket
  tous: Ticket[]
  fermer: () => void
  choisir: (c: string) => void
}): React.JSX.Element {
  const parent = t.parent === null ? null : tous.find((x) => x.slug === t.slug && x.numero === t.parent) ?? null
  const tranches = t.chantier ? tous.filter((x) => x.slug === t.slug && x.parent === t.numero) : []
  const bloque = tous.filter((x) => x.slug === t.slug && x.bloquePar.includes(t.numero))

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
        <span className="rounded-chip bg-creux px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-discret">
          {t.chantier ? 'chantier' : 'ticket'}
        </span>
        <h2 className="mt-3 text-[22px] font-semibold leading-snug">{t.titre}</h2>

        {t.bloque && (
          <p className="mt-4 rounded-carte border border-bordure bg-creux px-4 py-3 text-[13px] leading-relaxed text-second">
            Ce ticket ne peut pas démarrer : il attend #{t.bloquePar.join(', #')}.
          </p>
        )}

        <dl className="mt-5 flex flex-col gap-0.5">
          <Prop label="Projet" valeur={t.projet} />
          <Prop label="Dépôt" valeur={t.slug} mono />
          {parent && (
            <Lien label="Chantier" texte={`#${parent.numero} — ${parent.titre}`} aller={() => choisir(cle(parent))} />
          )}
          {t.avancement && (
            <Prop label="Tranches" valeur={`${t.avancement.faits} faites sur ${t.avancement.total}`} />
          )}
          <Prop label="Labels" valeur={t.labels.join(', ') || '—'} mono />
          <Prop label="Assigné à" valeur={t.assigne ?? '—'} />
          <Prop label="Pull request" valeur={t.pr ? `#${t.pr}` : '—'} mono />
          <Prop label="Mis à jour" valeur={new Date(t.majLe).toLocaleString('fr-FR')} />
        </dl>

        {tranches.length > 0 && (
          <div className="mt-6 border-t border-creux pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
              Les tranches ouvertes
            </div>
            <div className="flex flex-col gap-1">
              {tranches.map((x) => (
                <button
                  key={cle(x)}
                  type="button"
                  onClick={() => choisir(cle(x))}
                  className="flex items-center gap-2.5 rounded-bouton px-2 py-1.5 text-left hover:bg-creux"
                >
                  <code className="shrink-0 font-mono text-[11px] text-discret">#{x.numero}</code>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-second">{x.titre}</span>
                  <span className="shrink-0 text-[11px] text-discret">{x.bloque ? 'en attente' : 'peut démarrer'}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {bloque.length > 0 && (
          <div className="mt-6 border-t border-creux pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
              Débloque, une fois fini
            </div>
            <p className="font-mono text-[13px] text-second">{bloque.map((x) => `#${x.numero}`).join(', ')}</p>
          </div>
        )}

        {t.extrait && (
          <div className="mt-6 border-t border-creux pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Extrait</div>
            <p className="text-[13px] leading-relaxed text-second">{t.extrait}…</p>
          </div>
        )}

        <div className="mt-6 rounded-carte border border-bordure bg-creux px-4 py-3.5">
          <p className="text-[13px] leading-relaxed text-discret">
            Aucune session n&apos;a encore tourné sur ce ticket. Le terminal et l&apos;arbre des sous-agents arrivent
            ici quand l&apos;app saura lancer un agent.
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

function Lien({ label, texte, aller }: { label: string; texte: string; aller: () => void }): React.JSX.Element {
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-2.5 py-1">
      <dt className="w-[116px] shrink-0 text-[13px] text-discret">{label}</dt>
      <dd className="min-w-0">
        <button type="button" onClick={aller} className="text-left text-[13px] text-primaire hover:underline">
          {texte}
        </button>
      </dd>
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
