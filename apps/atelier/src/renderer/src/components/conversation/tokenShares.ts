import { roleName, roleOf, type Role } from './members'

export type TokenRun = { title: string; role: Role; tokens: number }
export type TokenGroup = {
  /** 'conversation', or the role */
  key: 'conversation' | Role
  role: Role | null
  tokens: number
  /** its share of the total, in % */
  share: number
  runs: TokenRun[]
}

/**
 * Where a conversation's tokens went, by who spent them: the conversation itself and each role its agents played,
 * heaviest first, each with its share of the total and its runs (heaviest first, untitled ones named after their role).
 * `heaviest`: the three runs that spent the most, called out only when some role ran more than once — otherwise the
 * groups already say it.
 */
export function tokenShares(
  usage: { total: number; agents?: { role: string; description: string; tokens: number }[] },
  main: number,
): { groups: TokenGroup[]; heaviest: TokenRun[] } {
  const total = usage.total
  if (total <= 0) return { groups: [], heaviest: [] }
  const share = (n: number): number => (100 * n) / total
  const byRole = new Map<Role, TokenRun[]>()
  for (const a of usage.agents ?? []) {
    const role = roleOf(a.role)
    byRole.set(role, [...(byRole.get(role) ?? []), { title: a.description || roleName(role), role, tokens: a.tokens }])
  }
  const runs = [...byRole.values()].flat()
  const groups: TokenGroup[] = [
    ...(main > 0 ? [{ key: 'conversation' as const, role: null, tokens: main, share: share(main), runs: [] }] : []),
    ...[...byRole].map(([role, list]) => {
      const tokens = list.reduce((s, r) => s + r.tokens, 0)
      return { key: role, role, tokens, share: share(tokens), runs: [...list].sort((a, b) => b.tokens - a.tokens) }
    }),
  ].sort((a, b) => b.tokens - a.tokens)
  const heaviest = runs.length > byRole.size ? [...runs].sort((a, b) => b.tokens - a.tokens).slice(0, 3) : []
  return { groups, heaviest }
}
