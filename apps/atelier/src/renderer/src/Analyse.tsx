import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { Activity, Gauge, Hammer, Plug, Sparkles, X } from 'lucide-react'
import ServiceMark, { marqueDe } from './ServiceMark'
import type { Analyse as Releve } from '../../shared/entities'

/**
 * Ce qu'une session a consommé, et ce dont elle s'est servie.
 *
 * Tout vient de sa transcription, qui porte bien plus que la conversation :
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
  session,
  travaille,
  fermer,
}: {
  ticket: string
  session: string
  /** La session a-t-elle un tour en cours ? Vient des hooks, pas du flux. */
  travaille: boolean
  fermer: () => void
}): React.JSX.Element {
  const [d, setD] = useState<{ releve: Releve | null; serveurs: string[] } | null>(null)
  const [section, setSection] = useState<SectionId>('activite')
  // La largeur se retient : on l'a réglée une fois, pour de bonnes raisons.
  const [largeur, setLargeur] = useState(
    () => Number(localStorage.getItem('atelier.analyse.largeur')) || 300,
  )
  const tire = useRef(false)

  useEffect(() => {
    if (!ticket || !session) return
    let vif = true
    const lire = (): void => {
      void window.atelier.analyse(ticket, session).then((r) => {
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
  }, [ticket, session])

  /* On tire depuis le bord gauche. Les écouteurs vivent sur la FENÊTRE, pas sur
     la poignée : la souris sort de ces quelques pixels dès qu'on va un peu vite,
     et le glissement s'arrêtait net au milieu du geste. */
  useEffect(() => {
    const bouge = (e: MouseEvent): void => {
      if (!tire.current) return
      const l = Math.min(640, Math.max(240, window.innerWidth - e.clientX))
      setLargeur(l)
    }
    const lache = (): void => {
      if (!tire.current) return
      tire.current = false
      document.body.style.cursor = ''
      localStorage.setItem('atelier.analyse.largeur', String(largeur))
    }
    window.addEventListener('mousemove', bouge)
    window.addEventListener('mouseup', lache)
    return () => {
      window.removeEventListener('mousemove', bouge)
      window.removeEventListener('mouseup', lache)
    }
  }, [largeur])

  const r = d?.releve
  const relus = r ? r.modeles.reduce((n, m) => n + m.cacheLu, 0) : 0
  const appeles = new Set((r?.outils ?? []).filter((o) => o.serveur !== '').map((o) => o.serveur))
  const serveurs = (d?.serveurs ?? []).map((nom) => ({ nom, utilise: appeles.has(nom) }))
  const natifs = (r?.outils ?? []).filter((o) => o.serveur === '')

  return (
    /* À CÔTÉ du terminal, pas par-dessus : le terminal dit ce qui défile, ce
       panneau dit ce que ça coûte et où ça en est. Les deux se regardent en même
       temps, sinon il faut choisir entre voir et comprendre. */
    <div className="flex shrink-0 overflow-hidden border-l bg-card" style={{ width: largeur }}>
      {/* La poignée. Large de quatre pixels, elle s'épaissit de couleur au
          survol plutôt que de place : une poignée qui pousse le contenu en
          s'approchant est une poignée qu'on rate. */}
      <div
        onMouseDown={() => {
          tire.current = true
          document.body.style.cursor = 'col-resize'
        }}
        className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-primary/40"
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3">
          {/* L'état en premier, et il vient des hooks de Claude Code, pas du
              flux du terminal : le flux bouge aussi quand on tape. */}
          {travaille ? (
            <span className="relative flex size-1.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
          ) : (
            <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
          )}
          <span className="min-w-0 flex-1 truncate text-ui">
            {travaille ? 'Elle travaille' : 'Au repos'}
          </span>
          <button
            onClick={fermer}
            title="Fermer"
            className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {!r ? (
          <p className="p-5 text-center text-note text-muted-foreground/60">
            Rien à relever : cette session n&apos;a pas encore tourné.
          </p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
            {section === 'activite' && (
              <>
                {r.derniers.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Titre>Ce qu&apos;elle vient de faire</Titre>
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

      {/* Le rail, contre le bord DROIT de la fenêtre : une tranche où l'on
          revient toujours au même endroit, quelle que soit la largeur du
          panneau. Son fond le détache du contenu — sans lui on ne voyait pas
          où le panneau s'arrêtait et où le rail commençait. */}
      <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-l bg-muted/40 py-2">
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
    </div>
  )
}
