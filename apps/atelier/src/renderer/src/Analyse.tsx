import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Boxes, Hammer, Sparkles, Users, Wrench } from 'lucide-react'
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
      <span className="text-[10.5px] uppercase tracking-wide text-muted-foreground/60">{quoi}</span>
      <span className={cn('text-[16px] leading-none', fort && 'text-primary')}>{valeur}</span>
      {note && <span className="text-[10.5px] text-muted-foreground/50">{note}</span>}
    </div>
  )
}

function Titre({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="mb-2 mt-1 text-[11px] uppercase tracking-wide text-muted-foreground/60">
      {children}
    </div>
  )
}

export default function Analyse({
  ticket,
  session,
}: {
  ticket: string
  session: string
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
  if (!r) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <p className="max-w-[40ch] text-[13px] text-muted-foreground/60">
          Rien à relever : cette session n&apos;a pas encore tourné.
        </p>
      </div>
    )
  }

  const jetons = r.modeles.reduce((n, m) => n + m.entree + m.sortie + m.cacheEcrit, 0)
  const relus = r.modeles.reduce((n, m) => n + m.cacheLu, 0)
  /* Les serveurs déclarés dans le mcp.json de ce ticket, et ceux qu'on a
     réellement appelés. L'écart est l'information. */
  const appeles = new Set(r.outils.filter((o) => o.serveur !== '').map((o) => o.serveur))
  const serveurs = (d?.serveurs ?? []).map((nom) => ({ nom, utilise: appeles.has(nom) }))
  const natifs = r.outils.filter((o) => o.serveur === '')

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto flex max-w-[780px] flex-col gap-6 px-6 py-6">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Chiffre quoi="Jetons écrits" valeur={gros(jetons)} note="entrée, sortie, cache posé" />
          <Chiffre quoi="Relus en cache" valeur={gros(relus)} note="ne coûtent presque rien" />
          <Chiffre quoi="Durée" valeur={duree(r.duree)} note={`dont ${duree(r.dureeOutils)} d'outils`} />
          <Chiffre
            quoi="Poids"
            valeur={`${r.cout.toFixed(2)} $`}
            note="ce que l'API aurait facturé"
          />
        </div>

        <div className="grid grid-cols-3 gap-5 border-t pt-5">
          <Chiffre
            quoi="Code"
            valeur={`+${r.lignesAjoutees} / −${r.lignesRetirees}`}
            note="lignes touchées"
          />
          <Chiffre quoi="Sous-agents" valeur={String(r.sousAgents)} note="fenêtres déléguées" />
          <Chiffre
            quoi="Compactages"
            valeur={String(r.compactages)}
            note={r.compactages > 0 ? 'la session a été résumée' : 'rien de perdu'}
            fort={r.compactages > 0}
          />
        </div>

        {r.modeles.length > 0 && (
          <div className="border-t pt-5">
            <Titre>Les modèles</Titre>
            <div className="flex flex-col gap-1.5">
              {r.modeles.map((m) => (
                <div key={m.nom} className="flex items-baseline gap-3 text-[12.5px]">
                  <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{m.nom}</span>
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
          <div className="border-t pt-5">
            <Titre>
              Les serveurs MCP chargés — {serveurs.filter((s) => s.utilise).length} sur{' '}
              {serveurs.length} utilisés
            </Titre>
            {/* Un serveur chargé et jamais appelé n'est pas gratuit : ses
                définitions d'outils entrent dans le prompt système de chaque
                session. C'est l'écart entre les deux colonnes qui se paie. */}
            <div className="flex flex-col gap-1">
              {serveurs.map((s) => {
                const m = marqueDe(s.nom)
                const n = r.outils
                  .filter((o) => o.serveur === s.nom)
                  .reduce((t, o) => t + o.appels, 0)
                return (
                  <div
                    key={s.nom}
                    className={cn(
                      'flex items-center gap-2 rounded px-1.5 py-1 text-[12.5px]',
                      !s.utilise && 'opacity-40',
                    )}
                  >
                    {s.nom === 'atelier' ? (
                      <Hammer className="size-3.5 shrink-0 text-primary" />
                    ) : (
                      <ServiceMark icon={m.icon} tint={m.tint} size={14} />
                    )}
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <span className="shrink-0 text-[11.5px] text-muted-foreground">
                      {s.utilise ? `${n} appel${n > 1 ? 's' : ''}` : 'jamais appelé'}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {r.skills.length > 0 && (
          <div className="border-t pt-5">
            <Titre>Les skills invoquées</Titre>
            <div className="flex flex-wrap gap-1.5">
              {r.skills.map((s) => (
                <span
                  key={s.nom}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px]"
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
          <div className="border-t pt-5">
            <Titre>Les outils</Titre>
            <div className="flex flex-col gap-1">
              {natifs.map((o) => (
                <div key={o.nom} className="flex items-center gap-2 px-1.5 text-[12.5px]">
                  {o.nom === 'Task' ? (
                    <Users className="size-3.5 shrink-0 text-muted-foreground/70" />
                  ) : o.nom === 'Skill' ? (
                    <Boxes className="size-3.5 shrink-0 text-muted-foreground/70" />
                  ) : (
                    <Wrench className="size-3.5 shrink-0 text-muted-foreground/70" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{o.nom}</span>
                  <span className="shrink-0 text-[11.5px] text-muted-foreground">
                    {o.appels}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
