import { cn } from 'cn'
import type { ProgressStage, Progress as P } from '../../../../shared/progress'
import { t } from '../../../../shared/i18n'

/**
 * Where a ticket's workflow stands: four segments (interview, plan, code, done)
 * and the stage name in plain words. Neutral gray, no state color: this is the
 * agent's work, not what YOU have to do — that's the board `State`. See
 * docs/design/langage.md, « Progression ».
 *
 * A single word ("entretien", "fini") said neither how many stages there are
 * nor where we are among them; Linear's and Copilot's checkbox says it at a
 * glance.
 */
export const STAGES: { id: Exclude<ProgressStage, 'en_cours' | 'demo'>; name: string }[] = [
  { id: 'interview', name: t('design.progress.interview') },
  { id: 'plan', name: t('design.progress.plan') },
  { id: 'code', name: t('design.progress.code') },
  { id: 'done', name: t('design.state.done') },
]

/**
 * The stage's rank (0 to 3). "en cours", with no patterns, sits with code; the
 * demo, on the last segment, in progress: the code is done, the proof is being
 * prepared.
 */
export function stageIndex(e: ProgressStage): number {
  if (e === 'inProgress') return 2
  if (e === 'demo') return 3
  return STAGES.findIndex((x) => x.id === e)
}

/** "Code 2/5", "Plan", "Fini": the stage name, with the count if there is one. */
export function stageLabel(p: P): string {
  if (p.stage === 'inProgress') return t('design.state.inProgress')
  // "Démo · en file, 2e", "Démo 3/5": the atelier writes it itself (shared/demo.ts).
  if (p.stage === 'demo') return p.label.charAt(0).toUpperCase() + p.label.slice(1)
  const label = STAGES[stageIndex(p.stage)]?.name ?? p.label
  if (p.stage === 'code') return p.total > 0 ? `${label} ${p.done}/${p.total}` : label
  return label
}

export function StageProgress({
  p,
  showWord = true,
  className,
}: {
  p: P | null | undefined
  /** the stage name, right of the segments */
  showWord?: boolean
  className?: string
}): React.JSX.Element | null {
  if (!p) return null
  const index = stageIndex(p.stage)
  const done = p.stage === 'done'
  const title = t('design.progress.step', {
    stage: stageLabel(p),
    step: Math.min(index + 1, STAGES.length),
    total: STAGES.length,
  })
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
