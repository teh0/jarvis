/**
 * La progression d'un ticket chez superpowers (`progression: journal-superpowers`
 * dans sa fiche). L'atelier la LIT, il ne la définit pas : voir
 * docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md.
 *
 * Superpowers ne coche jamais les cases de son plan sous Claude Code. Ce qui
 * avance, c'est son journal : une ligne `Task N: complete (…)` par tâche finie.
 * Le total vient du plan, dont chaque tâche est un titre `### Task N: …`.
 */
export type Etape = 'entretien' | 'plan' | 'code' | 'fini'

export type Progression = {
  etape: Etape
  faites: number
  total: number
  /** ce que la carte affiche : « entretien », « plan », « code 2/5 », « fini » */
  libelle: string
}

/** Le texte hors des blocs de code : un exemple de plan dans le plan ne compte pas. */
const horsCode = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')

/** Le nombre de tâches d'un plan : ses titres « ### Task N: », numéros distincts. */
export function compterTaches(plan: string): number {
  const n = new Set<string>()
  for (const m of horsCode(plan).matchAll(/^#{2,4}\s+Task\s+(\d+)\s*:/gm)) n.add(m[1])
  return n.size
}

/** Le nombre de tâches finies d'après le journal : numéros distincts. */
export function tachesFinies(journal: string): number {
  const n = new Set<string>()
  for (const m of journal.matchAll(/\bTask\s+(\d+):\s*complete\b/g)) n.add(m[1])
  return n.size
}

export function progression(d: {
  plan: string | null
  journal: string | null
  terminee: boolean
}): Progression {
  const total = d.plan ? compterTaches(d.plan) : 0
  const faites = d.journal ? tachesFinies(d.journal) : 0
  if (d.terminee) return { etape: 'fini', faites, total, libelle: 'fini' }
  if (d.journal !== null)
    return { etape: 'code', faites, total, libelle: total > 0 ? `code ${faites}/${total}` : `code ${faites}` }
  if (d.plan !== null) return { etape: 'plan', faites, total, libelle: 'plan' }
  return { etape: 'entretien', faites, total, libelle: 'entretien' }
}
