import { roleOf, type Role } from './members'

export type TokenGroup = {
  /** 'conversation', or the role */
  key: 'conversation' | Role
  role: Role | null
  tokens: number
  /** its share of the total, in % */
  share: number
}

/**
 * Where a conversation's tokens went, by who spent them: the conversation itself and each role its agents played,
 * heaviest first, each with its share of the total.
 */
export function tokenShares(usage: { total: number; agents?: { role: string; tokens: number }[] }, main: number): TokenGroup[] {
  const total = usage.total
  if (total <= 0) return []
  const share = (n: number): number => (100 * n) / total
  const byRole = new Map<Role, number>()
  for (const a of usage.agents ?? []) {
    const role = roleOf(a.role)
    byRole.set(role, (byRole.get(role) ?? 0) + a.tokens)
  }
  return [
    ...(main > 0 ? [{ key: 'conversation' as const, role: null, tokens: main, share: share(main) }] : []),
    ...[...byRole].map(([role, tokens]) => ({ key: role, role, tokens, share: share(tokens) })),
  ].sort((a, b) => b.tokens - a.tokens)
}

/** The first `top` groups shown, the rest folded behind « + n autres » — never one alone, which would take a row too. */
export function foldShares<T>(groups: T[], top = 4): { shown: T[]; rest: T[] } {
  if (groups.length <= top + 1) return { shown: groups, rest: [] }
  return { shown: groups.slice(0, top), rest: groups.slice(top) }
}
