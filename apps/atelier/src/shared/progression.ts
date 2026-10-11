/**
 * La progression d'un ticket, lue dans les documents de son workflow. L'atelier
 * la LIT, il ne la définit pas : la fiche dit où compter, par deux motifs
 * (voir docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md).
 *
 * - `total` se cherche dans le plan, hors blocs de code : un exemple de plan
 *   dans le plan ne compte pas ;
 * - `faite` se cherche dans le journal.
 *
 * Chaque nombre est celui des valeurs DISTINCTES du groupe 1 : une tâche notée
 * finie deux fois ne compte qu'une fois. Sans motifs, la carte dit seulement
 * « entretien », « en cours » ou « fini ».
 *
 * `demo` ne vient pas du workflow : c'est l'atelier qui la pose quand le code
 * est fini et que la démo du ticket attend ou tourne (`shared/demo.ts`).
 */
export type ProgressStage = 'entretien' | 'plan' | 'code' | 'en_cours' | 'fini' | 'demo'

export type Progress = {
  stage: ProgressStage
  done: number
  total: number
  /** ce que la carte affiche : « entretien », « plan », « code 2/5 », « en cours », « fini » */
  label: string
}

/** Les deux motifs de la fiche, en expressions régulières (sources). */
export type ProgressPatterns = { total: string; done: string }

/** Le texte hors des blocs de code. */
export const stripCodeBlocks = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')

/** Le nombre de valeurs distinctes du groupe 1 d'un motif dans un texte. */
export function countDistinct(text: string, pattern: string): number {
  const n = new Set<string>()
  for (const m of text.matchAll(new RegExp(pattern, 'gm'))) if (m[1] !== undefined) n.add(m[1])
  return n.size
}

export function progressOf(d: {
  plan: string | null
  journal: string | null
  ended: boolean
  patterns?: ProgressPatterns | null
}): Progress {
  if (!d.patterns) {
    if (d.ended) return { stage: 'fini', done: 0, total: 0, label: 'fini' }
    if (d.plan !== null || d.journal !== null)
      return { stage: 'en_cours', done: 0, total: 0, label: 'en cours' }
    return { stage: 'entretien', done: 0, total: 0, label: 'entretien' }
  }
  const total = d.plan ? countDistinct(stripCodeBlocks(d.plan), d.patterns.total) : 0
  const done = d.journal ? countDistinct(d.journal, d.patterns.done) : 0
  if (d.ended) return { stage: 'fini', done: done, total, label: 'fini' }
  if (d.journal !== null)
    return { stage: 'code', done: done, total, label: total > 0 ? `code ${done}/${total}` : `code ${done}` }
  if (d.plan !== null) return { stage: 'plan', done: done, total, label: 'plan' }
  return { stage: 'entretien', done: done, total, label: 'entretien' }
}
