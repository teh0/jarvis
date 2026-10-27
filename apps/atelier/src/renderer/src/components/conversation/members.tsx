import { createContext, useContext } from 'react'
import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { JarvisMark } from '@/components/design/jarvisMark'
import { Avatar } from '@/components/shell/userBar'

/**
 * Who speaks in a conversation (GLOSSARY.md, « Message »): you, Jarvis, and each subagent as a member of the team —
 * its role in French, read from its agent type (agents/*.md), a colour of its own taken from the chart tokens, a
 * round face. The faces are placeholders (a disc and an initial) until the characters are drawn.
 */

export type Author = { kind: 'you' } | { kind: 'jarvis' } | { kind: 'agent'; role: Role }

export const ROLES = ['researcher', 'planner', 'builder', 'implementer', 'reviewer', 'investigator', 'demo', 'foundation-updater', 'release'] as const
export type Role = (typeof ROLES)[number] | 'agent'

/** An agent type as the Agent tool names it (« jarvis:planner », « planner », « Explore »): its role, else « agent ». */
export function roleOf(type: unknown): Role {
  const bare = (typeof type === 'string' ? type : '').split(':').pop()?.toLowerCase() ?? ''
  return (ROLES as readonly string[]).includes(bare) ? (bare as Role) : 'agent'
}

/** Each role's colour: one per member, stable, from the tokens (never the red, kept for failures). */
const COLOR: Record<Role, string> = {
  researcher: 'var(--phase-implement)',
  planner: 'var(--viz-7)',
  builder: 'var(--viz-2)',
  implementer: 'var(--viz-3)',
  reviewer: 'var(--viz-5)',
  investigator: 'var(--viz-4)',
  demo: 'var(--phase-demo)',
  'foundation-updater': 'var(--phase-plan)',
  release: 'var(--viz-6)',
  agent: 'var(--state-neutral)',
}

export const roleColor = (role: Role): string => COLOR[role]
export const roleName = (role: Role): string => t(`conversation.role.${role}` as MessageKey)
/** « le Chercheur », « l'Implémenteur »: the role inside a sentence. */
export const roleThe = (role: Role): string => t(`conversation.the.${role}` as MessageKey)

/** Who you are, for your messages: your GitHub account, given by the shell (the same as the user bar). */
export const Me = createContext<{ account: string | null }>({ account: null })

export function useAuthorName(a: Author): string {
  const me = useContext(Me)
  return a.kind === 'you' ? (me.account ?? t('shell.you')) : a.kind === 'jarvis' ? t('conversation.jarvis') : roleName(a.role)
}

/** An author's name colour: yours in the strong ink as Discord's default, Jarvis's in its accent, an agent's in its role's. */
export function authorColor(a: Author): string {
  if (a.kind === 'you') return 'var(--strong-foreground)'
  if (a.kind === 'jarvis') return 'var(--state-active)'
  // Lifted a step towards white: a dark chart colour stays readable as text.
  return `color-mix(in oklab, ${roleColor(a.role)}, white 22%)`
}

/**
 * An author's face: yours from GitHub, round; mine the app icon's plate (`JarvisMark`), breathing while I work; an
 * agent's disc of its colour with its initial.
 */
export function AuthorAvatar({ author, size = 40, working = false, className }: { author: Author; size?: number; working?: boolean; className?: string }): React.JSX.Element {
  const me = useContext(Me)
  const name = useAuthorName(author)
  if (author.kind === 'you')
    return (
      <span className={cn('flex shrink-0', className)}>
        <Avatar account={me.account} name={name} size={size} />
      </span>
    )
  if (author.kind === 'jarvis')
    return (
      <span className={cn('flex shrink-0', className)}>
        <JarvisMark size={size} working={working} />
      </span>
    )
  return (
    <span
      style={{ width: size, height: size, background: roleColor(author.role), fontSize: Math.round(size * 0.42) }}
      className={cn('grid shrink-0 place-items-center rounded-full leading-none font-semibold text-[var(--shell-rail)] select-none', className)}
      aria-hidden
    >
      {roleName(author.role).charAt(0)}
    </span>
  )
}
