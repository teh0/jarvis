import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Boxes, Gauge, Hammer, Sparkles, Users, Wrench, X } from 'lucide-react'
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

  useEffect(() => {
    if (!ticket || !session) return
    let vif = true
    const lire = (): void => {
      void window.atelier.analyse(ticket, session).then((r) => {
        if (vif) setD(r)
      })
    }
    lire()
    // Plus lentement que la conversation : ces chiffres bougent par paliers, et
    // les relire sans arrêt ferait travailler le disque pour rien.
    const t = setInterval(lire, 4000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [ticket, session])

  const r = d?.releve

  const relus = r ? r.modeles.reduce((n, m) => n + m.cacheLu, 0) : 0
  /* Les serveurs déclarés dans le mcp.json de ce ticket, et ceux qu'on a
     réellement appelés. L'écart est l'information. */
  const appeles = new Set((r?.outils ?? []).filter((o) => o.serveur !== '').map((o) => o.serveur))
  const serveurs = (d?.serveurs ?? []).map((nom) => ({ nom, utilise: appeles.has(nom) }))
  const natifs = (r?.outils ?? []).filter((o) => o.serveur === '')

  return (
    /* À CÔTÉ du terminal, pas par-dessus. Le terminal dit ce qui défile ; ce
       panneau dit ce que ça coûte et où ça en est. Les deux se regardent en même
       temps, sinon il faut choisir entre voir et comprendre. */
    <div className="flex w-[280px] shrink-0 flex-col overflow-hidden border-l bg-card">
        <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
          {/* L'état en premier, et il vient des hooks de Claude Code, pas du
              flux du terminal : le flux bouge aussi quand on tape. */}
          {travaille ? (
            <span className="relative flex size-1.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
          ) : (
            <Gauge className="size-3.5 shrink-0 text-muted-foreground" />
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
          <p className="p-5 text-center text-ui text-muted-foreground/60">
            Rien à relever : cette session n&apos;a pas encore tourné.
          </p>
        ) : (
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        {/* La fenêtre de contexte EN PREMIER : c'est elle qui prédit le
            compactage, donc le moment où la session oubliera quelque chose.
            Aucun autre chiffre ne dit ça. */}
        {r.contexte.fenetre > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className="text-micro uppercase tracking-wide text-muted-foreground/60">
                Fenêtre de contexte
              </span>
              <span
                className={cn(
                  'text-ui',
                  r.contexte.jetons / r.contexte.fenetre > 0.75 && 'text-amber-500',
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
              {gros(r.contexte.jetons)} sur {gros(r.contexte.fenetre)} — au-delà de trois quarts,
              elle se fera résumer
            </span>
          </div>
        )}

        {r.derniers.length > 0 && (
          <div className="flex flex-col gap-2 border-t pt-4">
            <Titre>Ce qu&apos;elle vient de faire</Titre>
            <div className="flex flex-col gap-1.5">
              {r.derniers.slice(0, 7).map((g, i) => (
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

        <div className="flex flex-col gap-2 border-t pt-4">
          <span className="text-micro uppercase tracking-wide text-muted-foreground/60">
            Les jetons
          </span>
          <Barre
            parts={[
              { quoi: 'relus', n: relus, ton: 'bg-foreground/20' },
              { quoi: 'posés en cache', n: r.modeles.reduce((n, m) => n + m.cacheEcrit, 0), ton: 'bg-primary/50' },
              { quoi: 'écrits', n: r.modeles.reduce((n, m) => n + m.sortie, 0), ton: 'bg-primary' },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 border-t pt-4">
          <Chiffre quoi="Durée" valeur={duree(r.duree)} note={`dont ${duree(r.dureeOutils)} d'outils`} />
          <Chiffre quoi="Poids" valeur={`${r.cout.toFixed(2)} $`} note="facture API théorique" />
          <Chiffre
            quoi="Code"
            valeur={`+${r.lignesAjoutees} / −${r.lignesRetirees}`}
            note="lignes touchées"
          />
          <Chiffre
            quoi="Compactages"
            valeur={String(r.compactages)}
            note={r.compactages > 0 ? 'elle a été résumée' : 'rien de perdu'}
            fort={r.compactages > 0}
          />
        </div>

        {r.modeles.length > 0 && (
          <div className="border-t pt-4">
            <Titre>Les modèles</Titre>
            <div className="flex flex-col gap-1.5">
              {r.modeles.map((m) => (
                <div key={m.nom} className="flex items-baseline gap-3 text-ui">
                  <span className="min-w-0 flex-1 truncate font-mono text-ui">{m.nom}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {gros(m.entree + m.cacheEcrit)} ↓ · {gros(m.sortie)} ↑
                    {m.reflexion > 0 && ` · ${gros(m.reflexion)} de réflexion`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {serveurs.length > 0 && (
          <div className="border-t pt-4">
            <Titre>
              Les serveurs MCP chargés — {serveurs.filter((s) => s.utilise).length} sur{' '}
              {serveurs.length} utilisés
            </Titre>
            {/* Un serveur chargé et jamais appelé n'est pas gratuit : ses
                définitions d'outils entrent dans le prompt système de chaque
                session. C'est l'écart entre les deux colonnes qui se paie. */}
            <div className="flex flex-col gap-2.5">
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
          </div>
        )}

        {r.skills.length > 0 && (
          <div className="border-t pt-4">
            <Titre>Les skills invoquées</Titre>
            <div className="flex flex-wrap gap-1.5">
              {r.skills.map((s) => (
                <span
                  key={s.nom}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-note"
                >
                  <Sparkles className="size-3 text-muted-foreground" />
                  {s.nom}
                  {s.appels > 1 && <span className="text-muted-foreground">×{s.appels}</span>}
                </span>
              ))}
            </div>
          </div>
        )}

        {natifs.length > 0 && (
          <div className="border-t pt-4">
            <Titre>Les outils</Titre>
            <div className="flex flex-col gap-2.5">
              {natifs.slice(0, 8).map((o) => (
                <Part
                  key={o.nom}
                  nom={o.nom}
                  n={o.appels}
                  max={natifs[0]?.appels ?? 1}
                  icone={
                    o.nom === 'Task' ? (
                      <Users className="size-3.5 shrink-0 text-muted-foreground/70" />
                    ) : o.nom === 'Skill' ? (
                      <Boxes className="size-3.5 shrink-0 text-muted-foreground/70" />
                    ) : (
                      <Wrench className="size-3.5 shrink-0 text-muted-foreground/70" />
                    )
                  }
                />
              ))}
            </div>
          </div>
        )}
      </div>
        )}
    </div>
  )
}
