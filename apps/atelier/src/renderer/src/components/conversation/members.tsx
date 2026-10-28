import { createContext, useContext } from 'react'
import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { AgentFace, type FaceDrawing } from '@/components/ui/agent-face'
import { ModelFrame } from '@/components/ui/model-frame'

/**
 * Who speaks in a conversation (GLOSSARY.md, 'Message'): you, Jarvis, and each subagent as a member of the team —
 * its role in French, read from its agent type (agents/*.md), a colour of its own taken from the chart tokens, a
 * face drawn in the logo's cells (`FACES`; its colour and initial for a role not drawn yet), framed by its model's
 * rank. Every face a rounded square, never a disc (Theo, 2026-10-28).
 */

/** `model`: the one Jarvis or the agent answers with (`claude-opus-5-5`), when known: the frame round its face. */
export type Author = { kind: 'you' } | { kind: 'jarvis'; model?: string } | { kind: 'agent'; role: Role; model?: string }

export const ROLES = ['researcher', 'planner', 'builder', 'implementer', 'reviewer', 'investigator', 'demo', 'foundation-updater', 'release'] as const
export type Role = (typeof ROLES)[number] | 'agent'

/** An agent type as the Agent tool names it ('jarvis:planner', 'planner', 'Explore'): its role, else 'agent'. */
export function roleOf(type: unknown): Role {
  const bare = (typeof type === 'string' ? type : '').split(':').pop()?.toLowerCase() ?? ''
  return (ROLES as readonly string[]).includes(bare) ? (bare as Role) : 'agent'
}

/** Each role's colour: one per member, stable, from the tokens (never the red, kept for failures). */
const COLOR: Record<Role, string> = {
  researcher: 'var(--phase-implement)',
  planner: 'var(--chart-7)',
  builder: 'var(--chart-2)',
  implementer: 'var(--chart-3)',
  reviewer: 'var(--chart-5)',
  investigator: 'var(--chart-4)',
  demo: 'var(--phase-demo)',
  'foundation-updater': 'var(--phase-plan)',
  release: 'var(--chart-6)',
  agent: 'var(--text-faint)',
}

export const roleColor = (role: Role): string => COLOR[role]

/** A round eye at (x, y), as path data. */
const dot = (x: number, y: number, r = 1.2): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
/** A ring round (x, y): glasses, a monocle, a mouth in O. */
const ring = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/**
 * Each role's face (ui/agent-face.tsx): a little character, its expression on the mascot's screen (Theo, 2026-10-28:
 * « une personnification carrément », « non pixel art ») — the Researcher's glasses, the Planner's calm, the Builder's
 * grin, the Implementer's squint at work, the Reviewer's raised brow, the Investigator's monocle, the Demo's laughing
 * eyes, the Foundation's serenity, the Release's wide eyes and open mouth. An unknown agent keeps its colour and initial.
 */
/**
 * My face, the mascot's: its `>_`, the cursor (the part that blinks) under the line; and its headset, the one only I
 * wear, the one who listens and sends the others (Theo, 2026-10-28: « voir qu'il est au-dessus des autres »).
 */
const JARVIS_FACE: FaceDrawing = {
  eyes: 'M12.75 14.2h3.5a.75 .75 0 0 1 0 1.5h-3.5a.75 .75 0 0 1 0-1.5z',
  lines: 'M7.6 8.8l3 2.6l-3 2.6',
  gear:
    'M3.6 8.6V7.4Q3.6 1.9 12 1.9T20.4 7.4V8.6H19.1V7.4Q19.1 3.3 12 3.3T4.9 7.4V8.6Z' +
    'M2.9 8.2h1.6a1.4 1.4 0 0 1 1.4 1.4v4.8a1.4 1.4 0 0 1-1.4 1.4h-1.6a1.4 1.4 0 0 1-1.4-1.4v-4.8a1.4 1.4 0 0 1 1.4-1.4z' +
    'M19.5 8.2h1.6a1.4 1.4 0 0 1 1.4 1.4v4.8a1.4 1.4 0 0 1-1.4 1.4h-1.6a1.4 1.4 0 0 1-1.4-1.4v-4.8a1.4 1.4 0 0 1 1.4-1.4z',
}

const FACES: Partial<Record<Role, FaceDrawing>> = {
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
export const roleName = (role: Role): string => t(`conversation.role.${role}` as MessageKey)
/** 'the Researcher', 'the Implementer' (with the French article): the role inside a sentence. */
export const roleThe = (role: Role): string => t(`conversation.the.${role}` as MessageKey)

/** Who you are, for your messages: your GitHub account, given by the shell (the same as the user bar). */
export const Me = createContext<{ account: string | null }>({ account: null })

export function useAuthorName(a: Author): string {
  const me = useContext(Me)
  return a.kind === 'you' ? (me.account ?? t('shell.you')) : a.kind === 'jarvis' ? t('conversation.jarvis') : roleName(a.role)
}

/** An author's name colour: yours in the strong ink as Discord's default, Jarvis's in its accent, an agent's in its role's. */
export function authorColor(a: Author): string {
  if (a.kind === 'you') return 'var(--text-default)'
  if (a.kind === 'jarvis') return 'var(--accent)'
  // Lifted a step towards white: a dark chart colour stays readable as text.
  return `color-mix(in oklab, ${roleColor(a.role)}, white 22%)`
}

/**
 * An author's face, a rounded square: yours from GitHub; mine the mascot's (`>_`), its cursor quicker while I
 * work; an agent's in the logo's cells and its colour (its colour and initial until it is drawn); mine and an agent's framed by the
 * rank of the model behind it (`ModelFrame`).
 */
export function AuthorAvatar({ author, size = 40, working = false, className }: { author: Author; size?: number; working?: boolean; className?: string }): React.JSX.Element {
  const me = useContext(Me)
  const name = useAuthorName(author)
  if (author.kind === 'you')
    return (
      <span className={cn('flex shrink-0', className)}>
        <Avatar name={name} src={githubPicture(me.account)} size={size} />
      </span>
    )
  if (author.kind === 'jarvis')
    return (
      <ModelFrame model={author.model} size={size} className={className}>
        <AgentFace face={JARVIS_FACE} tint="var(--accent)" size={size} working={working} className="agent-face-jarvis" />
      </ModelFrame>
    )
  const face = FACES[author.role]
  return (
    <ModelFrame model={author.model} size={size} className={className}>
      {face ? <AgentFace face={face} tint={roleColor(author.role)} size={size} /> : <Avatar name={roleName(author.role)} color={roleColor(author.role)} size={size} />}
    </ModelFrame>
  )
}
