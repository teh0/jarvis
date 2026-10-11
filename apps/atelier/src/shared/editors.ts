/**
 * Opening a file AT A LINE, editor by editor.
 *
 * `open -a` opens a file, not a line: for the line, you need the command-line
 * binary each editor ships in its bundle. We don't look for it in the PATH —
 * the atelier launched from the Dock doesn't have the terminal's — but at its
 * place in the app. An editor missing from this table opens on the file,
 * without the line.
 */
type LineStyle = 'g' | 'colon' | 'jetbrains' | 'xed'

export const LINE_COMMANDS: Record<string, { bin: string; style: LineStyle }> = {
  vscode: { bin: 'Contents/Resources/app/bin/code', style: 'g' },
  cursor: { bin: 'Contents/Resources/app/bin/cursor', style: 'g' },
  windsurf: { bin: 'Contents/Resources/app/bin/windsurf', style: 'g' },
  zed: { bin: 'Contents/MacOS/cli', style: 'colon' },
  webstorm: { bin: 'Contents/MacOS/webstorm', style: 'jetbrains' },
  intellij: { bin: 'Contents/MacOS/idea', style: 'jetbrains' },
  phpstorm: { bin: 'Contents/MacOS/phpstorm', style: 'jetbrains' },
  pycharm: { bin: 'Contents/MacOS/pycharm', style: 'jetbrains' },
  androidstudio: { bin: 'Contents/MacOS/studio', style: 'jetbrains' },
  // xed ships with the Xcode tools, outside the bundle.
  xcode: { bin: '/usr/bin/xed', style: 'xed' },
}

/** The binary and its arguments to open `file` at `line`, or null if the editor can't. */
export function commandAtLine(
  id: string,
  app: string,
  file: string,
  line: number,
): { bin: string; args: string[] } | null {
  const l = LINE_COMMANDS[id]
  if (!l) return null
  const bin = l.bin.startsWith('/') ? l.bin : `${app}/${l.bin}`
  const n = String(Math.max(1, Math.floor(line)))
  switch (l.style) {
    case 'g':
      return { bin, args: ['-g', `${file}:${n}`] }
    case 'colon':
      return { bin, args: [`${file}:${n}`] }
    case 'jetbrains':
      return { bin, args: ['--line', n, file] }
    case 'xed':
      return { bin, args: ['--line', n, file] }
  }
}

/** The default editor: the chosen one if it is still there, otherwise the first one found. */
export function defaultEditor<E extends { id: string }>(editors: E[], chosen: string): E | null {
  return editors.find((e) => e.id === chosen) ?? editors[0] ?? null
}
