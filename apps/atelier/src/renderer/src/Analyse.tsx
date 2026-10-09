import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Activity, Gauge, Hammer, Plug, Sparkles } from 'lucide-react'
import ServiceMark, { marqueDe } from './ServiceMark'
import { ICONES, NOMS_PHASE } from './phases'
import type { AnalyseTicket, TicketPhase } from '../../shared/entities'

/**
 * Ce qu'un TICKET a consommé, et ce dont ses sessions se sont servies.
 *
 * La mesure est celle du ticket entier, pas de la session qu'on regarde : un
 * ticket traverse quatre phases, et c'est leur somme qui se compare à un autre
 * ticket. Le filtre descend ensuite sur une phase, pour voir laquelle a pesé.
 *
 * Tout vient des transcriptions, qui portent bien plus que la conversation :
 * Claude Code y tient lui-même le compte des jetons par modèle, des durées et
 * des lignes touchées. On ne mesure rien, on lit.
 *
 * Le chiffre qui compte n'est pas le coût — nos sessions passent par
 * l'abonnement, personne ne paie. C'est **ce qu'on charge pour rien** : un
 * serveur MCP déclaré et jamais appelé pose quand même ses définitions d'outils
 * dans le prompt système de CHAQUE session de la chaîne. C'est la seule page de
 * l'atelier qui permet de le voir.
 */

/** Un grand nombre, lisible d'un coup d'œil. */
const gros = (n: number): string =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)} M`
    : n >= 1000
      ? `${Math.round(n / 1000)} k`
      : String(n)

const duree = (ms: number): string => {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

function Chiffre({
  quoi,
  valeur,
  note,
  fort,
}: {
  quoi: string
  valeur: string
  note?: string
  fort?: boolean
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-micro uppercase tracking-wide text-muted-foreground/60">{quoi}</span>
      <span className={cn('text-lecture leading-none', fort && 'text-primary')}>{valeur}</span>
      {note && <span className="text-micro text-muted-foreground/50">{note}</span>}
    </div>
  )
}

/**
 * Une barre empilée. Pas de bibliothèque de graphiques : trois div et des
 * pourcentages suffisent, et une dépendance de 200 Ko pour ça ne se défend pas.
 */
function Barre({ parts }: { parts: { quoi: string; n: number; ton: string }[] }): React.JSX.Element {
  const total = parts.reduce((t, p) => t + p.n, 0) || 1
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
        {parts.map((p) => (
          <div
            key={p.quoi}
            className={p.ton}
            style={{ width: `${(p.n / total) * 100}%` }}
            title={`${p.quoi} · ${p.n.toLocaleString('fr-FR')}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <span
              key={p.quoi}
              className="flex items-center gap-1 text-micro text-muted-foreground"
            >
              <span className={cn('size-1.5 rounded-full', p.ton)} />
              {p.quoi} {gros(p.n)}
            </span>
          ))}
      </div>
    </div>
  )
}

/** Une jauge : ce qui est rempli, et ce qui reste. */
function Jauge({ part, alerte }: { part: number; alerte: boolean }): React.JSX.Element {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn('h-full rounded-full transition-all', alerte ? 'bg-amber-500' : 'bg-primary')}
        style={{ width: `${Math.min(100, Math.max(2, part * 100))}%` }}
      />
    </div>
  )
}

/** Une ligne avec sa part, pour comparer d'un coup d'œil sans lire les chiffres. */
function Part({
  nom,
  n,
  max,
  icone,
  eteint,
  note,
}: {
  nom: string
  n: number
  max: number
  icone?: React.ReactNode
  eteint?: boolean
  note?: string
}): React.JSX.Element {
  return (
    <div className={cn('flex flex-col gap-1', eteint && 'opacity-40')}>
      <div className="flex items-center gap-2 text-ui">
        {icone}
        <span className="min-w-0 flex-1 truncate">{nom}</span>
        <span className="shrink-0 text-note text-muted-foreground">{note ?? n}</span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground/25"
          style={{ width: `${max > 0 ? Math.max(2, (n / max) * 100) : 0}%` }}
        />
      </div>
    </div>
  )
}

function Titre({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="mb-2 mt-1 text-note uppercase tracking-wide text-muted-foreground/60">
      {children}
    </div>
  )
}


/** Les sections du rail, dans l'ordre où on les regarde. */
const SECTIONS = [
  { id: 'activite', nom: 'Activité', icone: Activity },
  { id: 'jetons', nom: 'Jetons', icone: Gauge },
  { id: 'liens', nom: 'Connexions', icone: Plug },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

export default function Analyse({
  ticket,
  travaille,
}: {
  ticket: string
  /** Cette phase a-t-elle un tour en cours ? Vient des hooks, pas du flux. */
  travaille: (p: TicketPhase) => boolean
}): React.JSX.Element {
  const [d, setD] = useState<AnalyseTicket | null>(null)
  // « Tout » par défaut : la question qu'on se pose devant un ticket est ce
  // qu'IL a coûté, pas ce qu'a coûté la session qu'on regarde. Le détail d'une
  // phase est une seconde question, et elle vient après.
  const [filtre, setFiltre] = useState<TicketPhase | 'tout'>('tout')
  const [section, setSection] = useState<SectionId>('activite')

  useEffect(() => {
    if (!ticket) return
    let vif = true
    const lire = (): void => {
      void window.atelier.analyse(ticket).then((r) => {
        if (vif) setD(r)
      })
    }
    lire()
    // Plus lentement que le reste : ces chiffres bougent par paliers, et les
    // relire sans arrêt ferait travailler le disque pour rien.
    const t = setInterval(lire, 4000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [ticket])

  const phases = d?.phases ?? []
  // Le filtre peut désigner une phase qui n'a plus de session — on a pu lui
  // dire « recommencer à neuf ». On retombe alors sur le total plutôt que sur
  // un panneau vide qui ferait croire que le ticket n'a rien consommé.
  const choisie = phases.find((x) => x.phase === filtre)
  const r = filtre === 'tout' ? (d?.total ?? null) : (choisie?.releve ?? d?.total ?? null)
  const occupees = phases.filter((x) => travaille(x.phase)).map((x) => x.phase)
  const actif = filtre === 'tout' ? occupees.length > 0 : occupees.includes(filtre)
  const relus = r ? r.modeles.reduce((n, m) => n + m.cacheLu, 0) : 0
  const appeles = new Set((r?.outils ?? []).filter((o) => o.serveur !== '').map((o) => o.serveur))
  const serveurs = (d?.serveurs ?? []).map((nom) => ({ nom, utilise: appeles.has(nom) }))
  const natifs = (r?.outils ?? []).filter((o) => o.serveur === '')

  return (
    /* Un module, pas une annexe du terminal : ce qu'un ticket a consommé se
       regarde aussi quand aucune session n'est ouverte, et le coller au
       terminal le rendait invisible dès qu'on fermait le bloc. */
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Le rail, contre le bord GAUCHE : une tranche où l'on revient toujours
          au même endroit, et d'où l'on arrive en venant du ticket. */}
      <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-r bg-muted/40 py-2">
        {SECTIONS.map((x) => (
          <button
            key={x.id}
            onClick={() => setSection(x.id)}
            title={x.nom}
            className={cn(
              'flex size-8 items-center justify-center rounded-md transition-colors',
              section === x.id
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            <x.icone className="size-4" />
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* L'état, puis le filtre, sur une seule ligne.

            L'état vient des hooks de Claude Code et pas du flux du terminal :
            le flux bouge aussi quand on tape.

            Le filtre commence par « Tout » — c'est le ticket entier qu'on veut
            savoir — puis une pastille par phase AYANT TOURNÉ : filtrer sur une
            phase qui n'a rien consommé ne mènerait qu'à un panneau vide. Les
            icônes sont celles des onglets, la même phase se reconnaît partout. */}
        <div className="flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b px-2">
          {actif ? (
            <span className="relative mx-1 flex size-1.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
          ) : (
            <span className="mx-1 size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
          )}
          {phases.length > 1 && (
            <button
              onClick={() => setFiltre('tout')}
              className={cn(
                'shrink-0 rounded-full px-2 py-0.5 text-note transition-colors',
                filtre === 'tout'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              Tout
            </button>
          )}
          {phases.length > 1 &&
            phases.map((x) => {
              const I = ICONES[x.phase]
              return (
                <button
                  key={x.phase}
                  onClick={() => setFiltre(x.phase)}
                  title={
                    x.sessions > 1
                      ? `${NOMS_PHASE[x.phase]} · ${x.sessions} sessions`
                      : NOMS_PHASE[x.phase]
                  }
                  className={cn(
                    'flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 transition-colors',
                    filtre === x.phase
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <I className="size-3" />
                  {/* Seule la phase CHOISIE porte son nom : cinq noms côte à
                      côte ne tenaient pas dans la sidebar, et on a surtout
                      besoin de savoir ce qu'on regarde. */}
                  {filtre === x.phase && (
                    <span className="text-note">{NOMS_PHASE[x.phase]}</span>
                  )}
                  {/* Le nombre de sessions, et seulement s'il y en a eu
                      plusieurs : un « ×1 » partout serait du bruit. */}
                  {x.sessions > 1 && <span className="text-micro">×{x.sessions}</span>}
                  {travaille(x.phase) && (
                    <span className="size-1 shrink-0 animate-pulse rounded-full bg-primary" />
                  )}
                </button>
              )
            })}
          {/* Une seule phase a tourné : il n'y a rien à filtrer, on dit
              simplement laquelle. */}
          {phases.length <= 1 && (
            <span className="min-w-0 flex-1 truncate text-ui">
              {phases.length === 1 ? NOMS_PHASE[phases[0].phase] : 'Le ticket'}
            </span>
          )}
        </div>

        {!r ? (
          <p className="p-5 text-center text-note text-muted-foreground/60">
            Rien à relever : aucune session de ce ticket n&apos;a encore tourné.
          </p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
            {section === 'activite' && (
              <>
                {r.derniers.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Titre>
                      {filtre === 'tout' ? 'Les derniers gestes' : "Ce qu'elle vient de faire"}
                    </Titre>
                    <div className="flex flex-col gap-1.5">
                      {r.derniers.map((g, i) => (
                        <div key={i} className="flex items-baseline gap-2 text-note">
                          <span
                            className={cn(
                              'shrink-0 font-mono',
                              i === 0 ? 'text-foreground' : 'text-muted-foreground',
                            )}
                          >
                            {g.nom}
                          </span>
                          <span className="min-w-0 truncate text-muted-foreground/60">{g.quoi}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 border-t pt-4">
                  <Chiffre
                    quoi="Durée"
                    valeur={duree(r.duree)}
                    note={`dont ${duree(r.dureeOutils)} d'outils`}
                  />
                  <Chiffre
                    quoi="Code"
                    valeur={`+${r.lignesAjoutees} / −${r.lignesRetirees}`}
                    note="lignes touchées"
                  />
                  <Chiffre quoi="Sous-agents" valeur={String(r.sousAgents)} note="fenêtres déléguées" />
                  <Chiffre
                    quoi="Compactages"
                    valeur={String(r.compactages)}
                    note={r.compactages > 0 ? 'elle a été résumée' : 'rien de perdu'}
                    fort={r.compactages > 0}
                  />
                </div>

                {/* Où le ticket a pesé. La réponse est presque toujours
                    l'implémentation — encore faut-il le vérifier, et c'est le
                    seul endroit qui le dit. On mesure en DURÉE : c'est ce qu'on
                    a attendu, et ça ne dépend pas du modèle employé. */}
                {filtre === 'tout' && phases.length > 1 && (
                  <div className="flex flex-col gap-2.5 border-t pt-4">
                    <Titre>Par phase</Titre>
                    {phases.map((x) => {
                      const I = ICONES[x.phase]
                      return (
                        <Part
                          key={x.phase}
                          nom={NOMS_PHASE[x.phase]}
                          n={x.releve.duree}
                          max={Math.max(1, ...phases.map((y) => y.releve.duree))}
                          note={duree(x.releve.duree)}
                          icone={<I className="size-3.5 shrink-0 text-muted-foreground" />}
                        />
                      )
                    })}
                  </div>
                )}

                {natifs.length > 0 && (
                  <div className="flex flex-col gap-2.5 border-t pt-4">
                    <Titre>Les outils</Titre>
                    {natifs.slice(0, 8).map((o) => (
                      <Part key={o.nom} nom={o.nom} n={o.appels} max={natifs[0]?.appels ?? 1} />
                    ))}
                  </div>
                )}
              </>
            )}

            {section === 'jetons' && (
              <>
                {/* La fenêtre de contexte EN PREMIER : c'est elle qui prédit le
                    compactage, donc le moment où la session oubliera quelque
                    chose. Aucun autre chiffre ne dit ça. */}
                {r.contexte.fenetre > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between">
                      <Titre>Fenêtre de contexte</Titre>
                      <span
                        className={cn(
                          'text-ui',
                          r.contexte.jetons / r.contexte.fenetre > 0.75 && 'text-alerte-texte',
                        )}
                      >
                        {Math.round((r.contexte.jetons / r.contexte.fenetre) * 100)} %
                      </span>
                    </div>
                    <Jauge
                      part={r.contexte.jetons / r.contexte.fenetre}
                      alerte={r.contexte.jetons / r.contexte.fenetre > 0.75}
                    />
                    <span className="text-micro text-muted-foreground/50">
                      {gros(r.contexte.jetons)} sur {gros(r.contexte.fenetre)} — au-delà de trois
                      quarts, elle se fera résumer
                    </span>
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t pt-4">
                  <Titre>Les jetons</Titre>
                  <Barre
                    parts={[
                      { quoi: 'relus', n: relus, ton: 'bg-foreground/20' },
                      {
                        quoi: 'posés en cache',
                        n: r.modeles.reduce((n, m) => n + m.cacheEcrit, 0),
                        ton: 'bg-primary/50',
                      },
                      {
                        quoi: 'écrits',
                        n: r.modeles.reduce((n, m) => n + m.sortie, 0),
                        ton: 'bg-primary',
                      },
                    ]}
                  />
                </div>

                <div className="border-t pt-4">
                  <Chiffre
                    quoi="Poids"
                    valeur={`${r.cout.toFixed(2)} $`}
                    note="ce que l'API aurait facturé — l'abonnement le paie"
                  />
                </div>

                {r.modeles.length > 0 && (
                  <div className="flex flex-col gap-1.5 border-t pt-4">
                    <Titre>Les modèles</Titre>
                    {r.modeles.map((m) => (
                      <div key={m.nom} className="flex flex-col gap-0.5">
                        <span className="truncate font-mono text-note">{m.nom}</span>
                        <span className="text-micro text-muted-foreground">
                          {gros(m.entree + m.cacheEcrit)} ↓ · {gros(m.sortie)} ↑
                          {m.reflexion > 0 && ` · ${gros(m.reflexion)} de réflexion`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {section === 'liens' && (
              <>
                {serveurs.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <Titre>
                      Serveurs MCP — {serveurs.filter((x) => x.utilise).length} sur {serveurs.length}{' '}
                      utilisés
                    </Titre>
                    {/* Un serveur chargé et jamais appelé n'est pas gratuit : ses
                        définitions d'outils entrent dans le prompt système de
                        CHAQUE session. C'est l'écart qui se paie, et c'est la
                        seule page de l'atelier qui le montre. */}
                    {(() => {
                      const compte = (nom: string): number =>
                        r.outils.filter((o) => o.serveur === nom).reduce((t, o) => t + o.appels, 0)
                      const haut = Math.max(1, ...serveurs.map((x) => compte(x.nom)))
                      return serveurs.map((x) => {
                        const m = marqueDe(x.nom)
                        const n = compte(x.nom)
                        return (
                          <Part
                            key={x.nom}
                            nom={m.name}
                            n={n}
                            max={haut}
                            eteint={!x.utilise}
                            note={x.utilise ? String(n) : 'jamais'}
                            icone={
                              x.nom === 'atelier' ? (
                                <Hammer className="size-3.5 shrink-0 text-primary" />
                              ) : (
                                <ServiceMark icon={m.icon} tint={m.tint} size={14} />
                              )
                            }
                          />
                        )
                      })
                    })()}
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t pt-4">
                  <Titre>Les skills invoquées</Titre>
                  {r.skills.length === 0 ? (
                    <p className="text-note text-muted-foreground/60">
                      Aucune. La méthode de la phase est dans son prompt système : elle n&apos;a
                      pas à être invoquée.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {r.skills.map((x) => (
                        <span
                          key={x.nom}
                          className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-note"
                        >
                          <Sparkles className="size-3 text-muted-foreground" />
                          {x.nom}
                          {x.appels > 1 && <span className="text-muted-foreground">×{x.appels}</span>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

    </div>
  )
}
