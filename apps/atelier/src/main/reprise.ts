import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { typeDe, type Branchement } from './capture.js'
import { empreinte, garderVersion, versions, type TypeDocument } from './documents.js'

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
type Piece = { chemin: string; type: TypeDocument; contenu: string; quand: number }

/** Tous les fichiers d'un dossier, à toute profondeur. */
function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = join(dossier, e.name)
    return e.isDirectory() ? fichiers(p) : e.isFile() ? [p] : []
  })
}

const piece = (p: string, chemin: string, type: TypeDocument): Piece => ({
  chemin,
  type,
  contenu: readFileSync(p, 'utf8'),
  quand: statSync(p).mtimeMs,
})

/**
 * Le chemin d'origine d'un ancien journal : `journal/<plan>/progress.md` venait
 * de `.superpowers/sdd/<plan>/progress.md`, soit le motif de l'onglet journal
 * dont le `*` vaut le dossier du plan. Sans motif qui s'y prête, on garde le
 * chemin de la copie.
 */
function cheminDuJournal(f: Branchement | null, dossier: string, nom: string): string {
  const motif = f?.onglets.journal ?? ''
  const segments = motif.split('/')
  if (segments.filter((s) => s.includes('*')).length === 1 && segments.at(-1) === nom)
    return motif.replace(/[^/]*\*[^/]*/, dossier)
  return `journal/${dossier}/${nom}`
}

/** Verse les copies de chaque ticket en base, puis les efface. Rend le nombre de versions versées. */
export function verserLesCopies(racine: string, ficheDe: (ticket: string) => Branchement | null): number {
  let tickets: string[]
  try {
    tickets = readdirSync(racine)
  } catch {
    return 0
  }
  let versees = 0
  for (const t of tickets) {
    const garde = join(racine, t, 'garde')
    const ancien = join(racine, t, 'journal')
    if (!existsSync(garde) && !existsSync(ancien)) continue
    try {
      const f = ficheDe(t)
      const pieces: Piece[] = []
      if (existsSync(ancien))
        for (const p of fichiers(ancien)) {
          const [dossier, ...reste] = relative(ancien, p).split(sep)
          if (reste.length !== 1) continue
          pieces.push(piece(p, cheminDuJournal(f, dossier, reste[0]), 'journal'))
        }
      if (existsSync(garde))
        for (const p of fichiers(garde)) {
          const chemin = relative(garde, p).split(sep).join('/')
          pieces.push(piece(p, chemin, f ? typeDe(chemin, f.onglets) : 'autre'))
        }
      // Dans l'ordre où elles ont été écrites : la dernière version doit être la plus récente.
      for (const x of pieces.sort((a, b) => a.quand - b.quand)) {
        const e = empreinte(x.contenu)
        if (versions(t, x.chemin).some((v) => v.empreinte === e)) continue
        if (garderVersion(t, x.chemin, x.type, x.contenu, new Date(x.quand).toISOString())) versees += 1
      }
      rmSync(garde, { recursive: true, force: true })
      rmSync(ancien, { recursive: true, force: true })
    } catch (e) {
      // Un ticket qui résiste n'empêche pas les autres ; ses copies restent
      // sur le disque, et le prochain lancement réessaiera.
      console.log('[atelier] reprise des copies de', t, ':', e instanceof Error ? e.message : String(e))
    }
  }
  return versees
}
