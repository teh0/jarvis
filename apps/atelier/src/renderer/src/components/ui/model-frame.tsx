import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { modelLabel, modelTier, type Effort, type ModelTier } from '../../../../shared/models'
import { PLATE_CORNER } from '@/components/ui/agent-face'
import { Tooltip } from '@/components/ui/tooltip'
import './model-frame.css'

/** Each rank's border, in CSS pixels: finer the plainer, a pixel for all at 20 px and under. */
const WIDTH: Record<ModelTier, number> = { haiku: 1, sonnet: 1.5, opus: 2, fable: 2 }

/**
 * The border of a face, finer the abler the model behind it (Theo, 2026-10-28: « fais simple en jouant sur la bordure »):
 * Haiku a pixel of grey, Sonnet silver with a sheen, Opus gold with a faint glow, Fable the mascot's prism (cyan, violet,
 * pink), turning slowly only on a face at work (`turning`) — still on every other: each turning prism is painted again at
 * every frame, and a long thread's hundreds of them kept the window at 150 % of a core (Theo, 2026-12-10: « saccadé »);
 * still too when motion is reduced. Drawn on the face's own edge,
 * its rounded square (the logo plate's corners, as every face): nothing moves, nothing spills over. The model in words
 * under the pointer ('Opus 5.5', its effort when known); an unknown model, the face alone.
 */
export function ModelFrame({
  model,
  effort = '',
  size,
  turning = false,
  className,
  children,
}: {
  model: string | undefined
  effort?: Effort | ''
  size: number
  /** its face at work: a Fable prism turns */
  turning?: boolean
  className?: string
  /** the face, `size` across */
  children: React.ReactNode
}): React.JSX.Element {
  const tier = modelTier(model)
  if (!tier) return <span className={cn('flex shrink-0', className)}>{children}</span>
  const label = [modelLabel(model ?? ''), effort && t(`settings.agents.efforts.${effort}`)].filter(Boolean).join(' · ')
  const vars = { '--ring': `${size > 20 ? WIDTH[tier] : 1}px`, '--corner': `${size * PLATE_CORNER}px` } as React.CSSProperties
  return (
    <Tooltip label={label} side="top">
      <span data-tier={tier} data-turning={turning || undefined} style={vars} aria-label={label} className={cn('model-frame relative flex shrink-0', className)}>
        {children}
        <span aria-hidden className="model-frame-edge">
          <span className="model-frame-ring" />
        </span>
      </span>
    </Tooltip>
  )
}
