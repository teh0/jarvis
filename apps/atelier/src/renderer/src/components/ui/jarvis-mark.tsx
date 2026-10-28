import { AgentFace, type FaceDrawing } from '@/components/ui/agent-face'

/** The mascot's face (build/logo.png): its `>_`, still — no cursor blinking (Theo, 2026-10-28). */
const FACE: FaceDrawing = { lines: 'M7.6 8.8l3 2.6l-3 2.6M13.1 14.95h3.3' }

/**
 * Jarvis's face, everywhere it shows (the rail, the home, the conversation, a toast): the mascot, of the same family as
 * its agents' faces — the logo's near-black plate, its `>_` in the mascot's cyan and violet turning slowly, no pink (Theo, 2026-10-28: « une anim stylée dans le fond avec ce beau gradient », « mets à jour le logo
 * partout »). `working`: the colours turn twice as fast.
 */
export function JarvisMark({ size = 40, working = false, className }: { size?: number; working?: boolean; className?: string }): React.JSX.Element {
  return <AgentFace face={FACE} tint="var(--accent)" size={size} working={working} flowing className={`agent-face-jarvis ${className ?? ''}`.trim()} />
}
