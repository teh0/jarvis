/**
 * The skills installed on the machine, by where they come from, for the tabs
 * of Réglages › Skills: yours first, then each plugin, the largest first. A
 * family of small plugins sharing a prefix (`ruflo-adr`, `ruflo-core`…) makes
 * one tab, not twenty.
 */

export type InstalledSkill = { name: string; origin: string }

export type SkillGroup = { id: string; skills: InstalledSkill[] }

/** From this many plugins sharing a prefix, they make one tab. */
const FAMILY = 3

export function skillGroups(skills: InstalledSkill[], personal: string): SkillGroup[] {
  const origins = [...new Set(skills.map((s) => s.origin))]
  const prefix = (o: string): string => o.split('-')[0]
  const family = (o: string): string => {
    if (o === personal || !o.includes('-')) return o
    return origins.filter((x) => x !== personal && prefix(x) === prefix(o)).length >= FAMILY ? prefix(o) : o
  }
  const groups = new Map<string, InstalledSkill[]>()
  for (const s of skills) {
    const id = family(s.origin)
    groups.set(id, [...(groups.get(id) ?? []), s])
  }
  return [...groups]
    .map(([id, list]) => ({ id, skills: list }))
    .sort((a, b) => (a.id === personal ? -1 : b.id === personal ? 1 : b.skills.length - a.skills.length || a.id.localeCompare(b.id)))
}
