/**
 * Ouvrir un fichier À UNE LIGNE, éditeur par éditeur.
 *
 * `open -a` ouvre un fichier, pas une ligne : pour la ligne, il faut le binaire
 * en ligne de commande que chaque éditeur range dans son paquet. On ne le
 * cherche pas dans le PATH — l'atelier lancé du Dock n'a pas celui du terminal —
 * mais à sa place dans l'app. Un éditeur absent de cette table s'ouvre sur le
 * fichier, sans la ligne.
 */
type LineStyle = 'g' | 'deux-points' | 'jetbrains' | 'xed'

export const LINE_COMMANDS: Record<string, { bin: string; style: LineStyle }> = {
  vscode: { bin: 'Contents/Resources/app/bin/code', style: 'g' },
  cursor: { bin: 'Contents/Resources/app/bin/cursor', style: 'g' },
  windsurf: { bin: 'Contents/Resources/app/bin/windsurf', style: 'g' },
  zed: { bin: 'Contents/MacOS/cli', style: 'deux-points' },
  webstorm: { bin: 'Contents/MacOS/webstorm', style: 'jetbrains' },
  intellij: { bin: 'Contents/MacOS/idea', style: 'jetbrains' },
  phpstorm: { bin: 'Contents/MacOS/phpstorm', style: 'jetbrains' },
  pycharm: { bin: 'Contents/MacOS/pycharm', style: 'jetbrains' },
  androidstudio: { bin: 'Contents/MacOS/studio', style: 'jetbrains' },
  // xed est livré avec les outils de Xcode, hors du paquet.
  xcode: { bin: '/usr/bin/xed', style: 'xed' },
}

/** Le binaire et ses arguments pour ouvrir `fichier` à `ligne`, ou null si l'éditeur ne sait pas. */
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
    case 'deux-points':
      return { bin, args: [`${file}:${n}`] }
    case 'jetbrains':
      return { bin, args: ['--line', n, file] }
    case 'xed':
      return { bin, args: ['--line', n, file] }
  }
}

/** L'éditeur par défaut : celui qu'on a choisi s'il est encore là, sinon le premier trouvé. */
export function defaultEditor<E extends { id: string }>(editors: E[], chosen: string): E | null {
  return editors.find((e) => e.id === chosen) ?? editors[0] ?? null
}
