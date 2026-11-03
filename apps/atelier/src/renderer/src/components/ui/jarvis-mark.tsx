import { AgentFace, PLATE_CORNER, type FaceDrawing } from '@/components/ui/agent-face'

/** An upright eye centred on (x, y), a short bar with round ends, as path data. */
const bar = (x: number, y: number): string => `M${x - 1.1} ${y - 0.9}a1.1 1.1 0 0 1 2.2 0v1.8a1.1 1.1 0 0 1 -2.2 0z`

/** Its face, as Linear's or Copilot's marks: two upright eyes that blink, nothing else — calm, adult. */
const FACE: FaceDrawing = { eyes: `${bar(9.2, 12)}${bar(14.8, 12)}`, lines: '' }
/** Down (Claude unreachable, shell/claudeOffline.tsx): crossed eyes — nothing to blink. */
const DOWN: FaceDrawing = { lines: 'M8.2 11l2 2M10.2 11l-2 2M13.8 11l2 2M15.8 11l-2 2' }

/**
 * Jarvis's face, everywhere it shows (the sidebar, the home, the conversation, a toast): a member of its own team's
 * family, its plate in the logo's off-white where theirs are in their colours (Theo, 2026-11-03: « visage sobre,
 * adulte », as the white main button). `working`: its look goes side to side. `down`: out of order (Claude
 * unreachable), its eyes crossed out.
 */
export function JarvisMark({ size = 40, working = false, down = false, className }: { size?: number; working?: boolean; /** out of order, its face crossed out */ down?: boolean; className?: string }): React.JSX.Element {
  return <AgentFace face={down ? DOWN : FACE} tint="var(--logo-cell)" size={size} working={working && !down} className={className} />
}

/** Jarvis as a logo, without its face, drawn inside another drawing: the back of the Implementer's laptop. */
export function JarvisTile({ x, y, size }: { x: number; y: number; size: number }): React.JSX.Element {
  return <rect x={x} y={y} width={size} height={size} rx={size * PLATE_CORNER} fill="var(--logo-cell)" />
}
