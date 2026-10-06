import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import { shell } from 'electron'
import type { Editeur } from '../partage/types.js'

/**
 * Les éditeurs qu'on sait ouvrir sur un dossier. On ne propose que ceux
 * réellement posés sur la machine : un menu qui promet une app absente ment.
 */
const CONNUS: { id: string; nom: string; app: string }[] = [
  { id: 'webstorm', nom: 'WebStorm', app: 'WebStorm.app' },
  { id: 'intellij', nom: 'IntelliJ IDEA', app: 'IntelliJ IDEA.app' },
  { id: 'phpstorm', nom: 'PhpStorm', app: 'PhpStorm.app' },
  { id: 'pycharm', nom: 'PyCharm', app: 'PyCharm.app' },
  { id: 'vscode', nom: 'VS Code', app: 'Visual Studio Code.app' },
  { id: 'cursor', nom: 'Cursor', app: 'Cursor.app' },
  { id: 'windsurf', nom: 'Windsurf', app: 'Windsurf.app' },
  { id: 'zed', nom: 'Zed', app: 'Zed.app' },
  { id: 'androidstudio', nom: 'Android Studio', app: 'Android Studio.app' },
  { id: 'xcode', nom: 'Xcode', app: 'Xcode.app' },
  { id: 'orca', nom: 'Orca', app: 'Orca.app' },
  { id: 'warp', nom: 'Warp', app: 'Warp.app' },
  { id: 'iterm', nom: 'iTerm', app: 'iTerm.app' },
]

const DOSSIERS = ['/Applications', join(homedir(), 'Applications'), '/System/Applications']

let trouves: Editeur[] | null = null

export function editeurs(): Editeur[] {
  if (trouves) return trouves
  trouves = CONNUS.flatMap(({ id, nom, app }) => {
    const d = DOSSIERS.find((dossier) => existsSync(join(dossier, app)))
    return d ? [{ id, nom, chemin: join(d, app) }] : []
  })
  return trouves
}

export function revele(chemin: string): void {
  shell.openPath(chemin)
}

export function ouvreDans(chemin: string, appChemin: string): void {
  // `open -a` plutôt qu'un binaire en ligne de commande : pas de PATH à
  // deviner, et l'app s'ouvre comme un double-clic.
  execFile('open', ['-a', appChemin, chemin], () => {})
}

export function copie(texte: string): void {
  execFile('/bin/sh', ['-c', `printf %s ${JSON.stringify(texte)} | pbcopy`], () => {})
}
