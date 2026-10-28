import { AgentFace, type FaceDrawing } from '@/components/ui/agent-face'

/** The mascot's face (build/logo.png): its `>_`, the cursor (the part that blinks) under the line. */
const FACE: FaceDrawing = { eyes: 'M12.75 14.2h3.5a.75 .75 0 0 1 0 1.5h-3.5a.75 .75 0 0 1 0-1.5z', lines: 'M7.6 8.8l3 2.6l-3 2.6' }

/**
 * Jarvis's face, everywhere it shows (the rail, the home, the conversation, a toast): the mascot, of the same family as
 * its agents' faces — its shell the mascot's gradient turning slowly, its `>_` on the screen, the cursor blinking as a
 * terminal's (Theo, 2026-10-28: « une anim stylée dans le fond avec ce beau gradient », « mets à jour le logo
 * partout »). `working`: the gradient turns and the cursor blinks twice as fast.
 */
export function JarvisMark({ size = 40, working = false, className }: { size?: number; working?: boolean; className?: string }): React.JSX.Element {
  return <AgentFace face={FACE} tint="var(--accent)" size={size} working={working} flowing className={`agent-face-jarvis ${className ?? ''}`.trim()} />
}
