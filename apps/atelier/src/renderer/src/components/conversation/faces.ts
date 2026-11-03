import type { FaceDrawing } from '@/components/ui/agent-face'
import type { Role } from './roles'

/** A round eye at (x, y), as path data. */
const dot = (x: number, y: number, r = 1.2): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
/** A ring round (x, y): glasses, a monocle, a mouth in O. */
const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/** An upright eye centred on (x, y), a short bar with round ends, as Jarvis's (ui/jarvis-mark.tsx). */
const bar = (x: number, y: number, h = 1.8): string => `M${x - 1.1} ${y - h / 2}a1.1 1.1 0 0 1 2.2 0v${h}a1.1 1.1 0 0 1 -2.2 0z`

/**
 * Each role's face (ui/agent-face.tsx), the same on its avatar (members.tsx) and on its figure (ui/agent-figure.tsx):
 * a member of Jarvis's family told apart by its look alone, no mouth (Theo, 2026-11-03: « visage sobre, adulte ») —
 * the Researcher's glasses, the Planner's calm bars, the Builder's square eyes, the Implementer's squint at work, the
 * Reviewer's raised brow, the Investigator's monocle, the Demo's laughing eyes, the Foundation's closed eyes, the
 * Release's wide eyes. An unknown agent keeps its colour and initial.
 */
export const FACES: Partial<Record<Role, FaceDrawing>> = {
  researcher: { eyes: `${dot(8.5, 12, 0.9)}${dot(15.5, 12, 0.9)}`, lines: `${ring(8.5, 12, 2.6)}${ring(15.5, 12, 2.6)}M11.1 12h1.8` },
  planner: { eyes: `${bar(9.2, 12)}${bar(14.8, 12)}`, lines: '' },
  builder: { eyes: 'M7.9 10.7h2.6v2.6h-2.6zM13.5 10.7h2.6v2.6h-2.6z', lines: '' },
  implementer: { lines: 'M7.6 10.4l2.2 1.6l-2.2 1.6M16.4 10.4l-2.2 1.6l2.2 1.6' },
  reviewer: { eyes: bar(14.8, 12.4), lines: 'M7.8 12.4h2.8M13.4 9l3-1' },
  investigator: { eyes: `${dot(8.5, 12, 1)}${dot(15.5, 12, 1)}`, lines: `${ring(15.5, 12, 2.7)}M17.6 13.8l1.4 3.4` },
  demo: { lines: 'M7.4 12.8q1.6-2.6 3.2 0M13.4 12.8q1.6-2.6 3.2 0' },
  'foundation-updater': { lines: 'M7.4 11.6q1.6 1.9 3.2 0M13.4 11.6q1.6 1.9 3.2 0' },
  release: { eyes: `${dot(8.8, 12, 1.7)}${dot(15.2, 12, 1.7)}`, lines: '' },
}
