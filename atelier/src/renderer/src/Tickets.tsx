import { useEffect, useMemo, useState } from 'react'
import type { Ticket, Colonne, Projet } from '../../partage/types'

type Entete = { id: Colonne; titre: string; teinte: string }

const cle = (t: Ticket): string => `${t.slug}#${t.numero}`

/**
 * Le tableau ne porte que les unités de premier rang : les chantiers et les
 * tickets qui ne descendent d'aucune spec. Une tranche n'y a pas sa place — la
 * montrer à côté de son chantier revenait à compter le même travail deux fois.
 * Les tranches vivent dans le panneau, à l'intérieur de leur chantier.
 */
function dessus(tickets: Ticket[]): Ticket[] {
  const chantiers = new Set(tickets.filter((t) => t.chantier).map(cle))
  return tickets.filter(
    (t) => !t.ferme && (t.chantier || t.parent === null || !chantiers.has(`${t.slug}#${t.parent}`)),
  )
}

const tranchesDe = (tickets: Ticket[], c: Ticket): Ticket[] =>
  tickets.filter((t) => t.slug === c.slug && t.parent === c.numero).sort((a, b) => a.numero - b.numero)

const ouvertes = (tranches: Ticket[]): Ticket[] => tranches.filter((t) => !t.ferme)

/**
 * Un chantier n'a pas d'état propre tant qu'il a des tranches ouvertes : son
 * état, c'est celui du travail qu'il reste à faire. On prend donc la colonne la
 * plus avancée parmi ses tranches — c'est là que la prochaine main se pose.
 */
const RANG: Colonne[] = ['en-revue', 'pour-toi', 'pour-agent', 'infos', 'a-trier']

function colonneDe(t: Ticket, toutes: Ticket[]): Colonne {
  if (!t.chantier) return t.colonne
  const tranches = ouvertes(toutes)
  if (tranches.length > 0) return RANG.find((c) => tranches.some((x) => x.colonne === c)) ?? t.colonne
  // Plus une seule tranche ouverte, mais le chantier l'est encore : ce qui reste
  // à faire — le fermer — n'est pas le travail d'un agent, c'est le tien.
  if ((t.avancement?.total ?? 0) > 0) return 'pour-toi'
  return t.colonne
}

export default function Tickets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const [tickets, setTickets] = useState<Ticket[] | null>(null)
  const [colonnes, setColonnes] = useState<Entete[]>([])
  const [filtre, setFiltre] = useState<string>('Tous')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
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
  const chantiers = cartes.filter((t) => t.chantier).length
  const prets = visibles.filter((t) => !t.chantier && !t.ferme && t.colonne === 'pour-agent' && !t.bloque).length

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
              {chantiers} chantier{chantiers > 1 ? 's' : ''} et {cartes.length - chantiers} ticket
              {cartes.length - chantiers > 1 ? 's' : ''} isolé{cartes.length - chantiers > 1 ? 's' : ''}. Un chantier
              s&apos;ouvre sur ses tranches ; {prets} peu{prets > 1 ? 'vent' : 't'} démarrer tout de suite.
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

        </div>

        {/* Le tableau prend toute la hauteur qui reste : sa barre de défilement
            horizontale se pose donc au bas de la fenêtre, pas sous les cartes. */}
        <div className="min-h-0 flex-1 overflow-auto px-7 py-5">
          <div className="flex min-h-full items-stretch gap-3">
            {colonnes.map((c) => {
            const dedans = cartes
              .filter((t) => colonneDe(t, tranchesDe(visibles, t)) === c.id)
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
                      tranches={tranchesDe(visibles, t)}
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
    </div>
  )
}

function Carte({
  t,
  tranches,
  actif,
  choisir,
}: {
  t: Ticket
  tranches: Ticket[]
  actif: boolean
  choisir: () => void
}): React.JSX.Element {
  const av = t.avancement
  const restantes = ouvertes(tranches)
  const attente = restantes.filter((x) => x.bloque).length
  const libres = restantes.length - attente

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
        {t.chantier && (
          <span className="rounded-chip bg-primaire-fond px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-primaire">
            chantier
          </span>
        )}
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

      {t.chantier && av && (
        <span className="flex w-full flex-col gap-1.5">
          <Jauge faits={av.faits} total={av.total} />
          <span className="text-[11px] leading-snug text-discret">{resume(av.total, libres, attente)}</span>
        </span>
      )}

      {/* Un ticket n'a pas de tranches : ses sous-tâches sont ses critères
          d'acceptation. La jauge n'apparaît que si quelqu'un les coche — sinon
          elle afficherait 0 % sur tout, y compris sur un ticket terminé. */}
      {!t.chantier && t.criteres && (
        <span className="w-full">
          {t.criteres.faits > 0 ? (
            <Jauge faits={t.criteres.faits} total={t.criteres.total} />
          ) : (
            <span className="text-[11px] leading-none text-discret">
              {t.criteres.total} critère{t.criteres.total > 1 ? 's' : ''} d&apos;acceptation
            </span>
          )}
        </span>
      )}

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

function Jauge({ faits, total }: { faits: number; total: number }): React.JSX.Element {
  return (
    <span className="flex w-full items-center gap-2">
      <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-bordure">
        <span
          className="block h-full rounded-full bg-succes"
          style={{ width: `${total === 0 ? 0 : (faits / total) * 100}%` }}
        />
      </span>
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-discret">
        {faits}/{total}
      </span>
    </span>
  )
}

function resume(total: number, libres: number, attente: number): string {
  if (total === 0) return 'Pas encore découpé en tickets'
  if (libres + attente === 0) return 'Toutes les tranches sont faites, il reste à le fermer'
  const bouts: string[] = []
  if (libres > 0) bouts.push(`${libres} tranche${libres > 1 ? 's' : ''} à prendre`)
  if (attente > 0) bouts.push(`${attente} en attente`)
  return bouts.join(' · ')
}

/**
 * Le panneau d'un chantier est un classeur : ses tranches sont des
 * intercalaires le long du bord gauche, pas une liste qui mange la hauteur.
 * Ce qui reste — la quasi-totalité du panneau — revient au détail, et demain à
 * la console de la session.
 */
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

  const racine = t.chantier ? t : (tous.find((x) => x.slug === t.slug && x.numero === t.parent) ?? null)
  const tranches = racine ? tranchesDe(tous, racine) : []
  const restantes = ouvertes(tranches)
  const onglets = racine ? [racine, ...tranches] : [t]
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
          {t.projet} / {racine && racine.numero !== t.numero ? `#${racine.numero} › ` : ''}#{t.numero}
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

      <div className="flex min-h-0 flex-1">
        {onglets.length > 1 && (
          <nav aria-label="Les tranches du chantier" className="flex w-[138px] shrink-0 flex-col gap-1 overflow-y-auto bg-creux py-2 pl-2">
            {onglets.map((o) => (
              <Intercalaire
                key={cle(o)}
                o={o}
                actif={o.numero === t.numero}
                aller={() => choisir(cle(o))}
              />
            ))}
          </nav>
        )}

        <div
          className={`min-h-0 flex-1 overflow-y-auto px-7 py-6 ${
            onglets.length > 1 ? 'border-l border-bordure' : ''
          }`}
        >
          <span
            className={`rounded-chip px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] ${
              t.chantier ? 'bg-primaire-fond text-primaire' : 'bg-creux text-discret'
            }`}
          >
            {t.chantier ? 'chantier' : 'ticket'}
          </span>
          {t.ferme && (
            <span className="ml-1.5 rounded-chip bg-succes-fond px-1.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.06em] text-succes-texte">
              fait
            </span>
          )}
          <h2 className="mt-3 text-[22px] font-semibold leading-snug">{t.titre}</h2>

          {t.bloque && (
            <p className="mt-4 rounded-carte border border-bordure bg-creux px-4 py-3 text-[13px] leading-relaxed text-second">
              Ce ticket ne peut pas démarrer : il attend #{t.bloquePar.join(', #')}.
            </p>
          )}

          {t.chantier && t.avancement && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="w-40">
                <Jauge faits={t.avancement.faits} total={t.avancement.total} />
              </span>
              <span className="text-[13px] text-discret">
                {t.avancement.total === 0
                  ? 'Pas encore découpé en tickets. C’est to-tickets qui écrit les tranches et leurs arêtes bloquantes.'
                  : restantes.length === 0
                    ? 'Toutes les tranches sont faites. Il reste à fermer ce chantier.'
                    : `${restantes.filter((x) => !x.bloque).length} tranche${
                        restantes.filter((x) => !x.bloque).length > 1 ? 's' : ''
                      } à prendre, ${restantes.filter((x) => x.bloque).length} en attente`}
              </span>
            </div>
          )}

          <dl className="mt-6 flex flex-col gap-0.5 border-t border-creux pt-4">
            <Prop label="Projet" valeur={t.projet} />
            <Prop label="Dépôt" valeur={t.slug} mono />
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
              Aucune session n&apos;a encore tourné sur ce {t.chantier ? 'chantier' : 'ticket'}. Le terminal et
              l&apos;arbre des sous-agents arrivent ici quand l&apos;app saura lancer un agent.
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}

/** Un intercalaire : il se glisse sous le bord du panneau quand il est actif. */
function Intercalaire({ o, actif, aller }: { o: Ticket; actif: boolean; aller: () => void }): React.JSX.Element {
  const teinte = o.chantier
    ? 'bg-primaire'
    : o.ferme || o.pr
      ? 'bg-succes'
      : o.bloque
        ? 'bg-trait'
        : 'bg-primaire-clair'
  return (
    <button
      type="button"
      onClick={aller}
      aria-current={actif ? 'true' : undefined}
      title={`#${o.numero}${o.ferme ? ' (fait)' : ''} — ${o.titre}`}
      className={`flex flex-col items-start gap-1 rounded-l-bouton py-2 pl-2.5 pr-2 text-left ${
        actif ? 'relative z-10 -mr-px bg-surface' : 'mr-1.5 rounded-bouton hover:bg-bordure/60'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <span className={`size-[7px] shrink-0 rounded-full ${teinte}`} />
        <code className={`font-mono text-[11px] leading-none ${actif ? 'text-encre' : 'text-discret'}`}>
          {o.chantier ? 'chantier' : `#${o.numero}`}
        </code>
      </span>
      <span
        className={`line-clamp-2 text-[11px] leading-snug ${
          actif ? 'text-second' : o.bloque || o.ferme ? 'text-trait' : 'text-discret'
        }`}
      >
        {o.chantier ? `#${o.numero} — ${o.titre}` : o.titre}
      </span>
    </button>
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
