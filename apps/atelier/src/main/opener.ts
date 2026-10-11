import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import { shell } from 'electron'
import type { Editor } from '../shared/types.js'
import { LINE_COMMANDS, commandAtLine } from '../shared/editeurs.js'

/**
 * The editors we know how to open on a folder. We only offer the ones actually
 * installed on the machine: a menu that promises a missing app lies.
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
    return [{ id, name, path: appPath, opensAtLine }]
  })
  return foundEditors
}

export function reveal(path: string): void {
  shell.openPath(path)
}

export function openWith(path: string, appPath: string): void {
  // `open -a` rather than a command-line binary: no PATH to guess, and the app
  // opens as on a double-click.
  execFile('open', ['-a', appPath, path], () => {})
}

/**
 * Open a file at a line in the `appPath` editor. Through its command-line
 * binary when it has one (`code -g`, `zed f:l`, `webstorm --line`); otherwise,
 * or if the binary fails, on the file alone — the right file without the line
 * beats nothing.
 */
export function openAtLine(file: string, line: number, appPath: string): void {
  const e = editors().find((x) => x.path === appPath)
  const c = e?.opensAtLine ? commandAtLine(e.id, e.path, file, line) : null
  if (!c) return openWith(file, appPath)
  // VS Code's binary relaunches Electron in node mode: our own
  // ELECTRON_RUN_AS_NODE, if left lying around, would make it start wrong.
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  execFile(c.bin, c.args, { env }, (err) => {
    if (err) openWith(file, appPath)
  })
}

export function copy(text: string): void {
  execFile('/bin/sh', ['-c', `printf %s ${JSON.stringify(text)} | pbcopy`], () => {})
}
