import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { correspond, garderVersion, segment, type TypeDocument } from './documents.js'

/**
 * La capture : l'atelier attrape les documents qu'un workflow écrit dans le
 * dossier de travail, et en range chaque version en base (`documents.ts`).
 *
 * Le workflow n'en sait rien. Il écrit ses fichiers comme d'habitude ; un hook
 * `PostToolUse` sur les outils d'écriture prévient l'atelier, et un rattrapage
 * à chaque sondage et à la fin de la session prend ce qui s'écrit autrement —
 * superpowers tient son journal par des scripts shell, que le hook ne voit pas.
 * Changer de workflow, c'est écrire une fiche : les motifs viennent d'elle.
 */
export type Branchement = { onglets: { plan: string; journal: string }; garder: string[] }

/**
 * Les fichiers qui répondent à un motif relatif (`docs/plans/*.md`), le plus
 * récent d'abord. Un `*` vaut dans un seul segment ; pas de `**` : les fiches
 * n'en ont pas besoin, et un parcours récursif d'un dépôt à chaque sondage
 * coûterait cher.
 */
export function chercher(racine: string, motif: string): string[] {
  let ici = [racine]
  for (const s of motif.split('/').filter(Boolean)) {
    if (!s.includes('*')) {
      ici = ici.map((d) => join(d, s))
      continue
    }
    const re = segment(s)
    ici = ici.flatMap((d) => {
      try {
        return readdirSync(d)
          .filter((n) => re.test(n))
          .map((n) => join(d, n))
      } catch {
        return []
      }
    })
  }
  return ici
    .flatMap((p) => {
      try {
        const st = statSync(p)
        return st.isFile() ? [{ p, t: st.mtimeMs }] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => b.t - a.t)
    .map((x) => x.p)
}

/** Le type d'un document, d'après l'onglet qu'il remplit. */
export const typeDe = (chemin: string, onglets: Branchement['onglets']): TypeDocument =>
  correspond(onglets.plan, chemin) ? 'plan' : correspond(onglets.journal, chemin) ? 'journal' : 'autre'

/**
 * Ce qu'on a déjà lu, par fichier : date et taille. Le tableau rattrape toutes
 * les secondes et demie, pour chaque ticket ; relire et hacher chaque fichier à
 * chaque fois serait du travail pour rien. L'empreinte en base reste le juge :
 * ceci n'évite que les lectures.
 */
const vus = new Map<string, string>()

/**
 * Range en base une version de chaque document que la fiche désigne (onglets et
 * `garder`), s'il a changé. Rend le nombre de versions ajoutées.
 */
export function capturer(ticket: string, worktree: string, f: Branchement): number {
  if (!worktree) return 0
  let ajoutees = 0
  for (const motif of new Set([f.onglets.plan, f.onglets.journal, ...f.garder]))
    for (const p of chercher(worktree, motif)) {
      try {
        const st = statSync(p)
        const cle = `${ticket}\0${p}`
        const marque = `${st.mtimeMs}:${st.size}`
        if (vus.get(cle) === marque) continue
        const chemin = relative(worktree, p).split(sep).join('/')
        if (garderVersion(ticket, chemin, typeDe(chemin, f.onglets), readFileSync(p, 'utf8')))
          ajoutees += 1
        vus.set(cle, marque)
      } catch {
        /* effacé entre-temps : la version d'avant reste */
      }
    }
  return ajoutees
}
