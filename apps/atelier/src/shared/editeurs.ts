/**
 * Ouvrir un fichier À UNE LIGNE, éditeur par éditeur.
 *
 * `open -a` ouvre un fichier, pas une ligne : pour la ligne, il faut le binaire
 * en ligne de commande que chaque éditeur range dans son paquet. On ne le
 * cherche pas dans le PATH — l'atelier lancé du Dock n'a pas celui du terminal —
 * mais à sa place dans l'app. Un éditeur absent de cette table s'ouvre sur le
 * fichier, sans la ligne.
 */
type Forme = 'g' | 'deux-points' | 'jetbrains' | 'xed'

export const LIGNE: Record<string, { bin: string; forme: Forme }> = {
  vscode: { bin: 'Contents/Resources/app/bin/code', forme: 'g' },
  cursor: { bin: 'Contents/Resources/app/bin/cursor', forme: 'g' },
  windsurf: { bin: 'Contents/Resources/app/bin/windsurf', forme: 'g' },
  zed: { bin: 'Contents/MacOS/cli', forme: 'deux-points' },
  webstorm: { bin: 'Contents/MacOS/webstorm', forme: 'jetbrains' },
  intellij: { bin: 'Contents/MacOS/idea', forme: 'jetbrains' },
  phpstorm: { bin: 'Contents/MacOS/phpstorm', forme: 'jetbrains' },
  pycharm: { bin: 'Contents/MacOS/pycharm', forme: 'jetbrains' },
  androidstudio: { bin: 'Contents/MacOS/studio', forme: 'jetbrains' },
  // xed est livré avec les outils de Xcode, hors du paquet.
  xcode: { bin: '/usr/bin/xed', forme: 'xed' },
}

/** Le binaire et ses arguments pour ouvrir `fichier` à `ligne`, ou null si l'éditeur ne sait pas. */
export function commandeALaLigne(
  id: string,
  app: string,
  fichier: string,
  ligne: number,
): { bin: string; args: string[] } | null {
  const l = LIGNE[id]
  if (!l) return null
  const bin = l.bin.startsWith('/') ? l.bin : `${app}/${l.bin}`
  const n = String(Math.max(1, Math.floor(ligne)))
  switch (l.forme) {
    case 'g':
      return { bin, args: ['-g', `${fichier}:${n}`] }
    case 'deux-points':
      return { bin, args: [`${fichier}:${n}`] }
    case 'jetbrains':
      return { bin, args: ['--line', n, fichier] }
    case 'xed':
      return { bin, args: ['--line', n, fichier] }
  }
}

/** L'éditeur par défaut : celui qu'on a choisi s'il est encore là, sinon le premier trouvé. */
export function editeurParDefaut<E extends { id: string }>(liste: E[], choisi: string): E | null {
  return liste.find((e) => e.id === choisi) ?? liste[0] ?? null
}
