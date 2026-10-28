import { createContext, useContext } from 'react'
import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { AgentFace, type CellMap } from '@/components/ui/agent-face'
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

/**
 * Each role's face, in the logo's cells (ui/agent-face.tsx): a character, as the mascot's screen shows its `>_` (Theo,
 * 2026-10-28: « une personnification carrément »): two eyes, a mouth and one trait of its own — the Researcher's
 * glasses, the Planner's neat parting, the Builder's helmet, the Implementer's headset, the Reviewer's raised brow, the
 * Investigator's hat and monocle, the Demo's grin, the Foundation's beard, the Release's antenna. An unknown agent keeps
 * its colour and initial.
 */
const FACES: Partial<Record<Role, CellMap>> = {
  researcher: ['.......', '###.###', '#o###o#', '###.###', '.......', '..###..', '.......'],
  planner: ['.######', '#......', '.......', '.o...o.', '.......', '..###..', '.......'],
  builder: ['.#####.', '#######', '.......', '.o...o.', '.......', '.#...#.', '..###..'],
  implementer: ['.#####.', '#.....#', '#.o.o.#', '#.....#', '.......', '..###..', '.......'],
  reviewer: ['....##.', '.##....', '.......', '.o...o.', '.......', '.......', '..####.'],
  investigator: ['..###..', '#######', '.......', '.o..###', '....#o#', '....###', '.##....'],
  demo: ['.......', '.#...#.', '#.#.#.#', '.......', '#.....#', '.#####.', '.......'],
  'foundation-updater': ['.......', '.......', 'oo...oo', '.......', '##...##', '###.###', '.#####.'],
  release: ['...#...', '.oo.oo.', '.oo.oo.', '.......', '..###..', '..#.#..', '..###..'],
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
 * An author's face, a rounded square: yours from GitHub; mine the app icon's plate (`JarvisMark`), breathing while I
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
        <JarvisMark size={size} working={working} />
      </ModelFrame>
    )
  const face = FACES[author.role]
  return (
    <ModelFrame model={author.model} size={size} className={className}>
      {face ? <AgentFace cells={face} tint={roleColor(author.role)} size={size} /> : <Avatar name={roleName(author.role)} color={roleColor(author.role)} size={size} />}
    </ModelFrame>
  )
}
