import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import { shell } from 'electron'
import type { Editor } from '../shared/types.js'
import { LINE_COMMANDS, commandAtLine } from '../shared/editeurs.js'

/**
 * Les éditeurs qu'on sait openPanel sur un dossier. On ne propose que ceux
 * réellement posés sur la machine : un menu qui promet une app absente ment.
 */
const KNOWN_EDITORS: { id: string; name: string; app: string }[] = [
  { id: 'webstorm', name: 'WebStorm', app: 'WebStorm.app' },
  { id: 'intellij', name: 'IntelliJ IDEA', app: 'IntelliJ IDEA.app' },
  { id: 'phpstorm', name: 'PhpStorm', app: 'PhpStorm.app' },
  { id: 'pycharm', name: 'PyCharm', app: 'PyCharm.app' },
  { id: 'vscode', name: 'VS Code', app: 'Visual Studio Code.app' },
  { id: 'cursor', name: 'Cursor', app: 'Cursor.app' },
  { id: 'windsurf', name: 'Windsurf', app: 'Windsurf.app' },
  { id: 'zed', name: 'Zed', app: 'Zed.app' },
  { id: 'androidstudio', name: 'Android Studio', app: 'Android Studio.app' },
  { id: 'xcode', name: 'Xcode', app: 'Xcode.app' },
  { id: 'orca', name: 'Orca', app: 'Orca.app' },
  { id: 'warp', name: 'Warp', app: 'Warp.app' },
  { id: 'iterm', name: 'iTerm', app: 'iTerm.app' },
]

const APP_DIRS = ['/Applications', join(homedir(), 'Applications'), '/System/Applications']

let foundEditors: Editor[] | null = null

export function editors(): Editor[] {
  if (foundEditors) return foundEditors
  foundEditors = KNOWN_EDITORS.flatMap(({ id, name, app }) => {
    const d = APP_DIRS.find((dir) => existsSync(join(dir, app)))
    if (!d) return []
    const appPath = join(d, app)
    const l = LINE_COMMANDS[id]
    const opensAtLine = !!l && existsSync(l.bin.startsWith('/') ? l.bin : join(appPath, l.bin))
    return [{ id, name, path: appPath, opensAtLine: opensAtLine }]
  })
  return foundEditors
}

export function reveal(path: string): void {
  shell.openPath(path)
}

export function openWith(path: string, appPath: string): void {
  // `open -a` plutôt qu'un binaire en ligne de commande : pas de PATH à
  // deviner, et l'app s'open comme un double-clic.
  execFile('open', ['-a', appPath, path], () => {})
}

/**
 * Ouvrir un fichier à une ligne dans l'éditeur `appChemin`. Par son binaire en
 * ligne de commande quand il en a un (`code -g`, `zed f:l`, `webstorm --line`) ;
 * sinon, ou si le binaire échoue, sur le fichier seul — mieux vaut le bon
 * fichier sans la ligne que rien.
 */
export function openAtLine(file: string, line: number, appPath: string): void {
  const e = editors().find((x) => x.path === appPath)
  const c = e?.opensAtLine ? commandAtLine(e.id, e.path, file, line) : null
  if (!c) return openWith(file, appPath)
  // Le binaire de VS Code relance Electron en mode node : notre propre
  // ELECTRON_RUN_AS_NODE, s'il traînait, le ferait mal démarrer.
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  execFile(c.bin, c.args, { env }, (err) => {
    if (err) openWith(file, appPath)
  })
}

export function copy(text: string): void {
  execFile('/bin/sh', ['-c', `printf %s ${JSON.stringify(text)} | pbcopy`], () => {})
}
