import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { documentKindOf, type CaptureSpec } from './capture.js'
import { contentHash, keepVersion, versions, type DocumentKind } from './documents.js'

/**
 * La reprise des copies d'avant. L'atelier gardait les documents d'un ticket
 * sur le disque, dans son dossier de données : `garde/<chemin relatif>`, et
 * plus tôt encore le seul journal, dans `journal/<dossier du plan>/`. Tout
 * cela entre en base, daté de la dernière écriture du fichier, puis le
 * dossier part.
 *
 * On peut la rejouer sans rien doubler : une version déjà en base (même
 * chemin, même empreinte) n'est pas reversée. Une coupure au milieu se
 * reprend au lancement suivant.
 */
type OldCopy = { path: string; type: DocumentKind; content: string; modifiedAt: number }

/** Tous les fichiers d'un dossier, à toute profondeur. */
function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    return e.isDirectory() ? filesIn(p) : e.isFile() ? [p] : []
  })
}

const readOldCopy = (p: string, path: string, type: DocumentKind): OldCopy => ({
  path: path,
  type,
  content: readFileSync(p, 'utf8'),
  modifiedAt: statSync(p).mtimeMs,
})

/**
 * Le chemin d'origine d'un ancien journal : `journal/<plan>/progress.md` venait
 * de `.superpowers/sdd/<plan>/progress.md`, soit le motif de l'onglet journal
 * dont le `*` vaut le dossier du plan. Sans motif qui s'y prête, on garde le
 * chemin de la copie.
 */
function oldJournalPath(f: CaptureSpec | null, planDir: string, name: string): string {
  const pattern = f?.tabs.journal ?? ''
  const segments = pattern.split('/')
  if (segments.filter((s) => s.includes('*')).length === 1 && segments.at(-1) === name)
    return pattern.replace(/[^/]*\*[^/]*/, planDir)
  return `journal/${planDir}/${name}`
}

/** Verse les copies de chaque ticket en base, puis les efface. Rend le nombre de versions versées. */
export function importOldCopies(root: string, workflowSheetOf: (ticket: string) => CaptureSpec | null): number {
  let tickets: string[]
  try {
    tickets = readdirSync(root)
  } catch {
    return 0
  }
  let imported = 0
  for (const t of tickets) {
    const keptDir = join(root, t, 'garde')
    const oldJournalDir = join(root, t, 'journal')
    if (!existsSync(keptDir) && !existsSync(oldJournalDir)) continue
    try {
      const f = workflowSheetOf(t)
      const copies: OldCopy[] = []
      if (existsSync(oldJournalDir))
        for (const p of filesIn(oldJournalDir)) {
          const [planDir, ...rest] = relative(oldJournalDir, p).split(sep)
          if (rest.length !== 1) continue
          copies.push(readOldCopy(p, oldJournalPath(f, planDir, rest[0]), 'journal'))
        }
      if (existsSync(keptDir))
        for (const p of filesIn(keptDir)) {
          const path = relative(keptDir, p).split(sep).join('/')
          copies.push(readOldCopy(p, path, f ? documentKindOf(path, f.tabs) : 'autre'))
        }
      // Dans l'ordre où elles ont été écrites : la dernière version doit être la plus récente.
      for (const x of copies.sort((a, b) => a.modifiedAt - b.modifiedAt)) {
        const e = contentHash(x.content)
        if (versions(t, x.path).some((v) => v.hash === e)) continue
        if (keepVersion(t, x.path, x.type, x.content, new Date(x.modifiedAt).toISOString())) imported += 1
      }
      rmSync(keptDir, { recursive: true, force: true })
      rmSync(oldJournalDir, { recursive: true, force: true })
    } catch (e) {
      // Un ticket qui résiste n'empêche pas les autres ; ses copies restent
      // sur le disque, et le prochain lancement réessaiera.
      console.log('[atelier] reprise des copies de', t, ':', e instanceof Error ? e.message : String(e))
    }
  }
  return imported
}
