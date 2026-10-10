import { cn } from 'cn'
import type { Etape, Progression as P } from '../../../../shared/progression'

/**
 * Où en est le workflow d'un ticket : quatre segments (entretien, plan, code,
 * fini) et le nom de l'étape en clair. Gris neutre, sans couleur d'état : c'est
 * le travail de l'agent, pas ce que TU as à faire — ça, c'est l'`Etat` de
 * gestion. Voir docs/design/langage.md, « Progression ».
 *
 * Un mot seul (« entretien », « fini ») ne disait ni combien d'étapes il y a ni
 * où l'on est parmi elles ; la case à cocher de Linear et Copilot le dit d'un
 * coup d'œil.
 */
export const ETAPES: { id: Exclude<Etape, 'en_cours' | 'demo'>; nom: string }[] = [
  { id: 'entretien', nom: 'Entretien' },
  { id: 'plan', nom: 'Plan' },
  { id: 'code', nom: 'Code' },
  { id: 'fini', nom: 'Fini' },
]

/**
 * Le rang de l'étape (0 à 3). « en cours », sans motifs, se range au code ; la
 * démo, au dernier segment, en cours : le code est fait, la preuve se prépare.
 */
export function rangEtape(e: Etape): number {
  if (e === 'en_cours') return 2
  if (e === 'demo') return 3
  return ETAPES.findIndex((x) => x.id === e)
}

/** « Code 2/5 », « Plan », « Fini » : le nom de l'étape, le décompte s'il y en a un. */
export function nomEtape(p: P): string {
  if (p.etape === 'en_cours') return 'En cours'
  // « Démo · en file, 2e », « Démo 3/5 » : l'atelier l'écrit lui-même (shared/demo.ts).
  if (p.etape === 'demo') return p.libelle.charAt(0).toUpperCase() + p.libelle.slice(1)
  const nom = ETAPES[rangEtape(p.etape)]?.nom ?? p.libelle
  if (p.etape === 'code') return p.total > 0 ? `${nom} ${p.faites}/${p.total}` : nom
  return nom
}

export function Progression({
  p,
  mot = true,
  className,
}: {
  p: P | null | undefined
  /** le nom de l'étape à droite des segments */
  mot?: boolean
  className?: string
}): React.JSX.Element | null {
  if (!p) return null
  const rang = rangEtape(p.etape)
  const fini = p.etape === 'fini'
  const titre = `${nomEtape(p)} · étape ${Math.min(rang + 1, ETAPES.length)} sur ${ETAPES.length}`
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1.5 text-note text-muted-foreground', className)}
      title={titre}
      aria-label={titre}
    >
      <span className="flex items-center gap-[2px]" aria-hidden>
        {ETAPES.map((e, i) => (
          <span
            key={e.id}
            className={cn(
              'h-[6px] w-[7px] rounded-[1.5px]',
              i < rang || fini
                ? 'bg-muted-foreground/70'
                : i === rang
                  ? 'bg-muted-foreground/45'
                  : 'bg-muted-foreground/15',
            )}
          />
        ))}
      </span>
      {mot && <span className="font-mono tabular-nums">{nomEtape(p)}</span>}
    </span>
  )
}
