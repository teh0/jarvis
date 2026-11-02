import { AgentFace, SliceTile, type FaceDrawing } from '@/components/ui/agent-face'
import { ROLES, roleColor } from '@/components/conversation/roles'

/** A round eye at (x, y), as path data. */
const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/** Its face, calm and kind, as its agents': two eyes that blink and a smile. */
const FACE: FaceDrawing = { eyes: `${dot(8.6, 10.9, 1.2)}${dot(15.4, 10.9, 1.2)}`, lines: 'M10 14.8q2 1.3 4 0' }
/** Down (Claude unreachable, shell/claudeOffline.tsx): crossed eyes, a flat mouth — nothing to blink. */
const DOWN: FaceDrawing = { lines: 'M7.6 9.9l2 2M9.6 9.9l-2 2M14.4 9.9l2 2M16.4 9.9l-2 2M10.3 15.2h3.4' }
/** Its shell: one part for each member of its team, in their colours — the guide made of all of them. */
const TEAM = ROLES.map(roleColor)

/**
 * Jarvis's face, everywhere it shows (the rail, the home, the conversation, a toast): a member of its own team's
 * family, its shell cut in the colours of all its agents to show it guides them (Theo, 2026-10-29: « un fond découpé
 * en parts de gâteau de toutes les couleurs de ses sous-agents pour montrer qu'il est le guide »). `working`: the
 * parts turn slowly. `down`: out of order (Claude unreachable), its eyes crossed out.
 */
export function JarvisMark({ size = 40, working = false, down = false, className }: { size?: number; working?: boolean; /** out of order, its face crossed out */ down?: boolean; className?: string }): React.JSX.Element {
  return <AgentFace face={down ? DOWN : FACE} tint="var(--accent)" size={size} working={working && !down} slices={TEAM} className={className} />
}

/** Jarvis's colours as a logo, without his face, drawn inside another drawing: the back of the Implementer's laptop. */
export function JarvisTile({ x, y, size }: { x: number; y: number; size: number }): React.JSX.Element {
  return <SliceTile slices={TEAM} x={x} y={y} size={size} />
}
