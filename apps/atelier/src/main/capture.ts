import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { matches, keepVersion, segment, type DocumentKind } from './documents.js'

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
export type CaptureSpec = { tabs: { plan: string; journal: string }; keep: string[] }

/**
 * Les fichiers qui répondent à un motif relatif (`docs/plans/*.md`), le plus
 * récent d'abord. Un `*` vaut dans un seul segment ; pas de `**` : les fiches
 * n'en ont pas besoin, et un parcours récursif d'un dépôt à chaque sondage
 * coûterait cher.
 */
export function findFiles(root: string, pattern: string): string[] {
  let candidates = [root]
  for (const s of pattern.split('/').filter(Boolean)) {
    if (!s.includes('*')) {
      candidates = candidates.map((d) => join(d, s))
      continue
    }
    const re = segment(s)
    candidates = candidates.flatMap((d) => {
      try {
        return readdirSync(d)
          .filter((n) => re.test(n))
          .map((n) => join(d, n))
      } catch {
        return []
      }
    })
  }
  return candidates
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
export const documentKindOf = (path: string, tabs: CaptureSpec['tabs']): DocumentKind =>
  matches(tabs.plan, path) ? 'plan' : matches(tabs.journal, path) ? 'journal' : 'autre'

/**
 * Ce qu'on a déjà lu, par fichier : date et taille. Le tableau rattrape toutes
 * les secondes et demie, pour chaque ticket ; relire et hacher chaque fichier à
 * chaque fois serait du travail pour rien. L'empreinte en base reste le juge :
 * ceci n'évite que les lectures.
 */
const seen = new Map<string, string>()

/**
 * Range en base une version de chaque document que la fiche désigne (onglets et
 * `garder`), s'il a changé. Rend le nombre de versions ajoutées.
 */
export function captureDocuments(ticket: string, worktree: string, f: CaptureSpec): number {
  if (!worktree) return 0
  let added = 0
  for (const pattern of new Set([f.tabs.plan, f.tabs.journal, ...f.keep]))
    for (const p of findFiles(worktree, pattern)) {
      try {
        const st = statSync(p)
        const key = `${ticket}\0${p}`
        const stamp = `${st.mtimeMs}:${st.size}`
        if (seen.get(key) === stamp) continue
        const path = relative(worktree, p).split(sep).join('/')
        if (keepVersion(ticket, path, documentKindOf(path, f.tabs), readFileSync(p, 'utf8')))
          added += 1
        seen.set(key, stamp)
      } catch {
        /* effacé entre-temps : la version d'avant reste */
      }
    }
  return added
}
