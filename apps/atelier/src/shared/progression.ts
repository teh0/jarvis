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
export type Etape = 'entretien' | 'plan' | 'code' | 'en_cours' | 'fini' | 'demo'

export type Progression = {
  etape: Etape
  faites: number
  total: number
  /** ce que la carte affiche : « entretien », « plan », « code 2/5 », « en cours », « fini » */
  libelle: string
}

/** Les deux motifs de la fiche, en expressions régulières (sources). */
export type MotifsProgression = { total: string; faite: string }

/** Le texte hors des blocs de code. */
export const horsCode = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')

/** Le nombre de valeurs distinctes du groupe 1 d'un motif dans un texte. */
export function compter(texte: string, motif: string): number {
  const n = new Set<string>()
  for (const m of texte.matchAll(new RegExp(motif, 'gm'))) if (m[1] !== undefined) n.add(m[1])
  return n.size
}

export function progression(d: {
  plan: string | null
  journal: string | null
  terminee: boolean
  motifs?: MotifsProgression | null
}): Progression {
  if (!d.motifs) {
    if (d.terminee) return { etape: 'fini', faites: 0, total: 0, libelle: 'fini' }
    if (d.plan !== null || d.journal !== null)
      return { etape: 'en_cours', faites: 0, total: 0, libelle: 'en cours' }
    return { etape: 'entretien', faites: 0, total: 0, libelle: 'entretien' }
  }
  const total = d.plan ? compter(horsCode(d.plan), d.motifs.total) : 0
  const faites = d.journal ? compter(d.journal, d.motifs.faite) : 0
  if (d.terminee) return { etape: 'fini', faites, total, libelle: 'fini' }
  if (d.journal !== null)
    return { etape: 'code', faites, total, libelle: total > 0 ? `code ${faites}/${total}` : `code ${faites}` }
  if (d.plan !== null) return { etape: 'plan', faites, total, libelle: 'plan' }
  return { etape: 'entretien', faites, total, libelle: 'entretien' }
}
