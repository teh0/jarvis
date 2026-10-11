import { cn } from 'cn'
import type { ProgressStage, Progress as P } from '../../../../shared/progression'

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
export const STAGES: { id: Exclude<ProgressStage, 'en_cours' | 'demo'>; name: string }[] = [
  { id: 'entretien', name: 'Entretien' },
  { id: 'plan', name: 'Plan' },
  { id: 'code', name: 'Code' },
  { id: 'fini', name: 'Fini' },
]

/**
 * Le rang de l'étape (0 à 3). « en cours », sans motifs, se range au code ; la
 * démo, au dernier segment, en cours : le code est fait, la preuve se prépare.
 */
export function stageIndex(e: ProgressStage): number {
  if (e === 'en_cours') return 2
  if (e === 'demo') return 3
  return STAGES.findIndex((x) => x.id === e)
}

/** « Code 2/5 », « Plan », « Fini » : le nom de l'étape, le décompte s'il y en a un. */
export function stageLabel(p: P): string {
  if (p.stage === 'en_cours') return 'En cours'
  // « Démo · en file, 2e », « Démo 3/5 » : l'atelier l'écrit lui-même (shared/demo.ts).
  if (p.stage === 'demo') return p.label.charAt(0).toUpperCase() + p.label.slice(1)
  const label = STAGES[stageIndex(p.stage)]?.name ?? p.label
  if (p.stage === 'code') return p.total > 0 ? `${label} ${p.done}/${p.total}` : label
  return label
}

export function StageProgress({
  p,
  showWord: showWord = true,
  className,
}: {
  p: P | null | undefined
  /** le nom de l'étape à droite des segments */
  showWord?: boolean
  className?: string
}): React.JSX.Element | null {
  if (!p) return null
  const index = stageIndex(p.stage)
  const done = p.stage === 'fini'
  const title = `${stageLabel(p)} · étape ${Math.min(index + 1, STAGES.length)} sur ${STAGES.length}`
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1.5 text-note text-muted-foreground', className)}
      title={title}
      aria-label={title}
    >
      <span className="flex items-center gap-[2px]" aria-hidden>
        {STAGES.map((e, i) => (
          <span
            key={e.id}
            className={cn(
              'h-[6px] w-[7px] rounded-[1.5px]',
              i < index || done
                ? 'bg-muted-foreground/70'
                : i === index
                  ? 'bg-muted-foreground/45'
                  : 'bg-muted-foreground/15',
            )}
          />
        ))}
      </span>
      {showWord && <span className="font-mono tabular-nums">{stageLabel(p)}</span>}
    </span>
  )
}
