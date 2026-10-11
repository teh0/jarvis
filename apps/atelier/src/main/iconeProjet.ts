import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { open, dbPath } from './db.js'

/**
 * L'icône d'un projet : l'image qu'on a choisie, sinon celle de l'app trouvée
 * dans le dépôt, sinon rien (l'écran met alors l'initiale).
 *
 * Aucune IA : on regarde à des endroits connus, dans un ordre fixe, et le
 * premier fichier trouvé gagne. Même dépôt, même icône.
 */

/** Ce qui n'est pas l'app : les dépendances, les builds, les dossiers cachés. */
const IGNORES = new Set(['node_modules', 'build', 'dist', 'out', 'Pods', 'vendor', 'coverage', 'target'])

/** La racine, puis ses sous-dossiers sur deux niveaux (app/, apps/mobile/). */
function racines(depot: string): string[] {
  const enfants = (d: string): string[] => {
    try {
      return readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !IGNORES.has(e.name))
        .map((e) => join(d, e.name))
        .sort()
    } catch {
      return []
    }
  }
  const un = enfants(depot)
  return [depot, ...un, ...un.flatMap(enfants)]
}

/** Le plus grand PNG d'un jeu d'icônes Xcode : le 1024 px. */
function plusGrandPng(dossier: string): string | null {
  if (!existsSync(dossier)) return null
  const pngs = readdirSync(dossier)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .map((f) => join(dossier, f))
  if (pngs.length === 0) return null
  return pngs.reduce((a, b) => (statSync(b).size > statSync(a).size ? b : a))
}

const fichier = (chemin: string): string | null => (existsSync(chemin) ? chemin : null)

const FAVICONS = ['icon.png', 'apple-touch-icon.png', 'favicon.png', 'favicon.svg', 'icon.svg', 'favicon.ico']
const DOSSIERS_WEB = ['public', 'app', 'web', 'src/app', 'static']

/** Les sources, dans l'ordre : une icône d'app passe avant un favicon. */
const SOURCES: ((r: string) => string | null)[] = [
  (r) => plusGrandPng(join(r, 'ios/Runner/Assets.xcassets/AppIcon.appiconset')),
  (r) => fichier(join(r, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png')),
  (r) => plusGrandPng(join(r, 'macos/Runner/Assets.xcassets/AppIcon.appiconset')),
  (r) => {
    for (const d of DOSSIERS_WEB) for (const f of FAVICONS) if (existsSync(join(r, d, f))) return join(r, d, f)
    return null
  },
]

/** Le chemin de l'icône de l'app dans le dépôt, ou null. */
export function iconeDuDepot(depot: string): string | null {
  const rs = racines(depot)
  for (const source of SOURCES)
    for (const r of rs) {
      const trouve = source(r)
      if (trouve) return trouve
    }
  return null
}

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

const dataUrl = (type: string, octets: Uint8Array): string =>
  `data:${type};base64,${Buffer.from(octets).toString('base64')}`

export type IconeProjet = { source: 'image' | 'depot'; url: string }

export function iconeProjet(projet: string): IconeProjet | null {
  const r = open(dbPath()).prepare('select image, type from project_icon where project = ?').get(projet) as
    | { image: Uint8Array; type: string }
    | undefined
  if (r) return { source: 'image', url: dataUrl(r.type, r.image) }
  const chemin = iconeDuDepot(projet)
  if (!chemin) return null
  try {
    return { source: 'depot', url: dataUrl(TYPES[extname(chemin).toLowerCase()] ?? 'image/png', readFileSync(chemin)) }
  } catch {
    return null
  }
}

/** Au-delà, c'est une photo pleine taille : l'icône s'affiche en 16 px. */
const MAX = 2 * 1024 * 1024

/** Garder l'image choisie pour un projet. Elle vit dans la base, comme les captures de démo. */
export function poserIcone(projet: string, octets: Uint8Array, type: string): void {
  if (!type.startsWith('image/')) throw new Error("Ce fichier n'est pas une image.")
  if (octets.byteLength > MAX) throw new Error('Image trop lourde : 2 Mo au plus.')
  open(dbPath())
    .prepare(
      `insert into project_icon (project, image, type, updated_at) values (?, ?, ?, ?)
       on conflict(project) do update set image = excluded.image, type = excluded.type, updated_at = excluded.updated_at`,
    )
    .run(projet, octets, type, new Date().toISOString())
}

/** Revenir à l'icône du dépôt. */
export function retirerIcone(projet: string): void {
  open(dbPath()).prepare('delete from project_icon where project = ?').run(projet)
}
