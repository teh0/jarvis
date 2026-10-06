import { useEffect, useMemo, useState } from 'react'
import type { Ticket, Colonne, Projet } from '../../partage/types'
import { modele } from '../../partage/modeles'
import NouveauTicket from './NouveauTicket'

type Entete = { id: Colonne; titre: string; teinte: string }

const cle = (t: Ticket): string => `${t.slug}#${t.numero}`

const tranchesDe = (tickets: Ticket[], c: Ticket): Ticket[] =>
  tickets.filter((t) => t.slug === c.slug && t.parent === c.numero)

/**
 * Le tableau porte ce sur quoi on peut agir. Un ticket est une unité de travail
 * et une unité de travail est une pull request : il n'y a pas de niveaux.
 *
 * Reste le passé : les specs écrites par to-spec sont des issues ouvertes qui
 * ne sont pas du travail, et que leurs tickets ne ferment jamais. Une spec
 * s'efface donc du tableau tant qu'il lui reste une tranche ouverte — elle
 * revient le jour où elle demande quelque chose : être découpée, ou fermée.
 */
function dessus(tickets: Ticket[]): Ticket[] {
  return tickets.filter((t) => !t.chantier || tranchesDe(tickets, t).length === 0)
}

function colonneDe(t: Ticket, tickets: Ticket[]): Colonne {
  if (t.chantier && (t.avancement?.total ?? 0) > 0 && tranchesDe(tickets, t).length === 0) return 'pour-toi'
  return t.colonne
}

export default function Tickets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [colonnes, setColonnes] = useState<Entete[]>([])
  const [filtre, setFiltre] = useState<string>('Tous')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [nouveau, setNouveau] = useState(false)
  // Le panneau accueillera le terminal : sa largeur est une préférence, pas une
  // constante. Elle vit dans le navigateur, elle n'intéresse pas la base.
  const [largeur, setLargeur] = useState<number>(() => {
    const garde = Number(localStorage.getItem('atelier:detail'))
    return Number.isFinite(garde) && garde >= 420
      ? garde
      : Math.min(820, Math.max(620, Math.round(window.innerWidth * 0.44)))
  })
  const poserLargeur = (l: number): void => {
    setLargeur(l)
    localStorage.setItem('atelier:detail', String(l))
  }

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
  const cartes = useMemo(() => dessus(visibles), [visibles])
  const retenu = visibles.find((t) => cle(t) === choisi) ?? null
  const prets = cartes.filter((t) => t.colonne === 'pour-agent' && !t.bloque && !t.chantier).length

  if (projets.length === 0)
    return <Vide titre="Les tickets" texte="Ajoute d'abord un projet : les tickets viennent des issues de son dépôt." />

  if (!tickets) return <p className="m-8 text-sm text-discret">Lecture des issues…</p>

  return (
    <div className="flex h-full">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 px-7 pt-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[32px] font-medium leading-tight">Les tickets</h1>
              <p className="mt-2 max-w-[78ch] text-sm leading-snug text-discret">
                {cartes.length} ouvert{cartes.length > 1 ? 's' : ''}, dont {prets} qui peu
                {prets > 1 ? 'vent' : 't'} partir tout de suite. Un ticket est une pull request.
              </p>
            </div>
            <span className="flex items-center gap-2">
              <button
                type="button"
                onClick={charger}
                disabled={occupe}
                className="min-h-9 rounded-bouton border border-bordure px-3 text-xs font-medium text-second hover:bg-creux disabled:opacity-50"
              >
                {occupe ? 'Lecture…' : 'Relire GitHub'}
              </button>
              <button
                type="button"
                onClick={() => setNouveau(true)}
                className="flex min-h-9 items-center gap-1.5 rounded-bouton bg-primaire px-3.5 text-xs font-semibold text-white"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Nouveau ticket
              </button>
            </span>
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
        </div>

        {/* Le tableau prend toute la hauteur qui reste : sa barre de défilement
            horizontale se pose donc au bas de la fenêtre, pas sous les cartes. */}
        <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
          <div className="flex min-h-full items-stretch gap-3">
            {colonnes.map((c) => {
              const dedans = cartes
                .filter((t) => colonneDe(t, visibles) === c.id)
                .sort((a, b) => Number(a.bloque) - Number(b.bloque) || b.numero - a.numero)
              return (
                <section key={c.id} className="flex w-[296px] shrink-0 flex-col gap-2.5">
                  <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-fond px-0.5 pb-1">
                    <span className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-second">
                      <span className="size-[7px] shrink-0 rounded-full" style={{ background: c.teinte }} />
                      <span className="truncate">{c.titre}</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-discret">{dedans.length}</span>
                  </div>
                  <div className="flex min-h-[80px] flex-1 flex-col gap-2 rounded-carte bg-creux p-2">
                    {dedans.map((t) => (
                      <Carte
                        key={cle(t)}
                        t={t}
                        tous={visibles}
                        actif={cle(t) === choisi}
                        choisir={() => setChoisi(cle(t))}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      </div>

      {retenu && (
        <Peek
          t={retenu}
          tous={visibles}
          largeur={largeur}
          poserLargeur={poserLargeur}
          fermer={() => setChoisi(null)}
          choisir={setChoisi}
        />
      )}

      {nouveau && (
        <NouveauTicket
          projets={projets}
          fermer={() => setNouveau(false)}
          cree={() => {
            setNouveau(false)
            charger()
          }}
        />
      )}
    </div>
  )
}

function Etiquette({ t }: { t: Ticket }): React.JSX.Element | null {
  if (t.chantier)
    return (
      <span className="rounded-chip bg-creux px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-discret">
        spec
      </span>
    )
  if (!t.type) return null
  const m = modele(t.type)
  return (
    <span
      className="rounded-chip px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em]"
      style={{ color: m.teinte, background: `${m.teinte}1A` }}
    >
      {m.nom}
    </span>
  )
}

function Carte({
  t,
  tous,
  actif,
  choisir,
}: {
  t: Ticket
  tous: Ticket[]
  actif: boolean
  choisir: () => void
}): React.JSX.Element {
  const parent = t.parent === null ? null : (tous.find((x) => x.slug === t.slug && x.numero === t.parent) ?? null)

  return (
    <button
      type="button"
      onClick={choisir}
      aria-pressed={actif}
      className={`flex w-full flex-col items-start gap-2 rounded-bouton border bg-surface p-3 text-left ${
        actif ? 'border-primaire shadow-haute' : 'border-bordure'
      } ${t.bloque ? 'border-dashed bg-transparent' : ''}`}
    >
      <span className="flex w-full flex-wrap items-center gap-1.5">
        <Etiquette t={t} />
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

      {t.chantier && t.avancement && (
        <span className="text-[11px] leading-snug text-discret">
          {t.avancement.total === 0
            ? 'Une spec sans ticket — du temps où on découpait'
            : `Ses ${t.avancement.total} tickets sont faits, il reste à la fermer`}
        </span>
      )}

      {parent && (
        <span className="font-mono text-[11px] leading-none text-discret">spec #{parent.numero}</span>
      )}

      <span className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium leading-none text-second">{t.projet}</span>
        {t.pr && (
          <span className="rounded-chip bg-succes-fond px-1.5 py-1 font-mono text-[10px] leading-none text-succes-texte">
            PR #{t.pr}
          </span>
        )}
        {t.criteres && (
          <span className="text-[11px] leading-none text-discret">
            {t.criteres.faits > 0 ? `${t.criteres.faits}/${t.criteres.total} critères` : `${t.criteres.total} critères`}
          </span>
        )}
      </span>
    </button>
  )
}

function Peek({
  t,
  tous,
  largeur,
  poserLargeur,
  fermer,
  choisir,
}: {
  t: Ticket
  tous: Ticket[]
  largeur: number
  poserLargeur: (l: number) => void
  fermer: () => void
  choisir: (c: string) => void
}): React.JSX.Element {
  const [glisse, setGlisse] = useState(false)
  const parent = t.parent === null ? null : (tous.find((x) => x.slug === t.slug && x.numero === t.parent) ?? null)
  const debloque = tous.filter((x) => x.slug === t.slug && x.bloquePar.includes(t.numero))

  return (
    <aside style={{ width: largeur }} className="relative flex shrink-0 flex-col border-l border-bordure bg-surface">
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Largeur du panneau"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setGlisse(true)
        }}
        onPointerMove={(e) => {
          if (!glisse) return
          poserLargeur(Math.min(window.innerWidth - 360, Math.max(420, window.innerWidth - e.clientX)))
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId)
          setGlisse(false)
        }}
        className={`absolute inset-y-0 -left-1 z-30 w-2 cursor-col-resize ${
          glisse ? 'bg-primaire/30' : 'hover:bg-primaire/20'
        }`}
      />

      <div className="flex items-center justify-between gap-3 border-b border-bordure px-5 py-3.5">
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

      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
        <Etiquette t={t} />
        <h2 className="mt-3 text-[22px] font-semibold leading-snug">{t.titre}</h2>

        {t.bloque && (
          <p className="mt-4 rounded-carte border border-bordure bg-creux px-4 py-3 text-[13px] leading-relaxed text-second">
            Ce ticket ne peut pas démarrer : il attend #{t.bloquePar.join(', #')}.
          </p>
        )}

        <dl className="mt-6 flex flex-col gap-0.5 border-t border-creux pt-4">
          <Prop label="Projet" valeur={t.projet} />
          <Prop label="Dépôt" valeur={t.slug} mono />
          {parent && (
            <div className="flex min-h-7 flex-wrap items-center gap-2.5 py-1">
              <dt className="w-[116px] shrink-0 text-[13px] text-discret">Spec</dt>
              <dd className="min-w-0">
                <button
                  type="button"
                  onClick={() => choisir(cle(parent))}
                  className="text-left text-[13px] text-primaire hover:underline"
                >
                  #{parent.numero} — {parent.titre}
                </button>
              </dd>
            </div>
          )}
          <Prop label="Labels" valeur={t.labels.join(', ') || '—'} mono />
          <Prop label="Assigné à" valeur={t.assigne ?? '—'} />
          <Prop label="Pull request" valeur={t.pr ? `#${t.pr}` : '—'} mono />
          {t.criteres && <Prop label="Critères" valeur={`${t.criteres.faits} cochés sur ${t.criteres.total}`} />}
          <Prop label="Mis à jour" valeur={new Date(t.majLe).toLocaleString('fr-FR')} />
        </dl>

        {debloque.length > 0 && (
          <div className="mt-6 border-t border-creux pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
              Débloque, une fois fini
            </div>
            <p className="font-mono text-[13px] text-second">{debloque.map((x) => `#${x.numero}`).join(', ')}</p>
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

function Vide({ titre, texte }: { titre: string; texte: string }): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">{titre}</h1>
      <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-discret">{texte}</p>
    </div>
  )
}
