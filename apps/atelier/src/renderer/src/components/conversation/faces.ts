import type { FaceDrawing } from '@/components/ui/agent-face'
import type { Role } from './roles'

/** A round eye at (x, y), as path data. */
const dot = (x: number, y: number, r = 1.2): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
/** A ring round (x, y): glasses, a monocle, a mouth in O. */
const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/**
 * Each role's face (ui/agent-face.tsx), the same on its avatar (members.tsx) and on its figure (ui/agent-figure.tsx): a
 * little character, its expression on the mascot's screen (Theo, 2026-10-28: « une personnification carrément », « non
 * pixel art ») — the Researcher's glasses, the Planner's calm, the Builder's grin, the Implementer's squint at work, the
 * Reviewer's raised brow, the Investigator's monocle, the Demo's laughing eyes, the Foundation's serenity, the Release's
 * wide eyes and open mouth. An unknown agent keeps its colour and initial.
 */
export const FACES: Partial<Record<Role, FaceDrawing>> = {
  researcher: { eyes: `${dot(8.5, 11, 0.9)}${dot(15.5, 11, 0.9)}`, lines: `${ring(8.5, 11, 2.6)}${ring(15.5, 11, 2.6)}M11.1 11h1.8M10.5 15.8h3` },
  planner: { eyes: `${dot(8.5, 10.8)}${dot(15.5, 10.8)}`, lines: 'M10.3 15.3h3.4' },
  builder: { eyes: `${dot(8.5, 10.3)}${dot(15.5, 10.3)}`, lines: 'M8.3 13.8q3.7 3.6 7.4 0' },
  implementer: { lines: 'M7 9.2l2.2 1.6l-2.2 1.6M17 9.2l-2.2 1.6l2.2 1.6M10.5 15.5h3' },
  reviewer: { eyes: dot(15.5, 11), lines: 'M7.2 11h2.8M14 8l3.2-1.2M10 15.8l4-1' },
  investigator: { eyes: `${dot(8.5, 10.8, 1)}${dot(15.5, 10.8, 1)}`, lines: `${ring(15.5, 10.8, 2.7)}M17.6 12.6l1.4 3.4M10.2 15.6q1.3-.8 2.6 0` },
  demo: { lines: 'M7 11.2q1.5-2.4 3 0M14 11.2q1.5-2.4 3 0M8 13.8q4 4.4 8 0z' },
  'foundation-updater': { lines: 'M7 10.4q1.5 1.8 3 0M14 10.4q1.5 1.8 3 0M10 15q2 1.4 4 0' },
  release: { eyes: `${dot(8.5, 10.3, 1.7)}${dot(15.5, 10.3, 1.7)}`, lines: ring(12, 15.4, 1.3) },
}
