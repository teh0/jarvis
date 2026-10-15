/**
 * Jarvis's skills in layers (Theo, 2026-10-15), read from the skills themselves so the map never
 * drifts: the first layer is what `brain` names; a skill of the second layer sits under the
 * first-layer skill that names it — the one naming the most of them first, so a step skill lands
 * under the skill that runs the steps (plan under ticket, not under to-ticket).
 */
export type SkillFacts = { name: string; description: string; refs: string[] }
export type SkillNode = { name: string; description: string; children: SkillNode[] }

/** The names of other skills a skill's text mentions: `jarvis:name` or a backticked `name`. */
export function refsOf(body: string, known: string[], self: string): string[] {
  const found = new Set<string>()
  for (const m of body.matchAll(/jarvis:([a-z][a-z-]*)|`([a-z][a-z-]*)`/g)) {
    const n = m[1] ?? m[2]
    if (n && n !== self && known.includes(n)) found.add(n)
  }
  return [...found]
}

export function skillMap(skills: SkillFacts[], root = 'brain'): SkillNode | null {
  const by = new Map(skills.map((s) => [s.name, s]))
  const top = by.get(root)
  if (!top) return null
  const first = top.refs.filter((n) => by.has(n) && n !== root)
  const placed = new Set([root, ...first])
  const under = (s: SkillFacts): string[] => s.refs.filter((n) => by.has(n) && !placed.has(n))
  const owners = [...first].sort((a, b) => under(by.get(b)!).length - under(by.get(a)!).length)
  const kids = new Map<string, string[]>()
  for (const o of owners) {
    const mine = under(by.get(o)!)
    mine.forEach((n) => placed.add(n))
    kids.set(o, mine)
  }
  const node = (n: string, children: SkillNode[] = []): SkillNode => ({ name: n, description: by.get(n)?.description ?? '', children })
  const rest = skills.filter((s) => !placed.has(s.name)).map((s) => node(s.name))
  return node(root, [...first.map((n) => node(n, (kids.get(n) ?? []).map((c) => node(c)))), ...rest])
}
