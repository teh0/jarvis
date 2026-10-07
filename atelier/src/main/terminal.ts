import * as pty from 'node-pty'
// Les deux paquets xterm sont en CommonJS ; le processus principal est en ESM,
// donc les exports nommés ne traversent pas. On passe par l'export par défaut.
import xtermHeadless from '@xterm/headless'
import xtermSerialize from '@xterm/addon-serialize'

const Miroir = xtermHeadless.Terminal
const SerializeAddon = xtermSerialize.SerializeAddon
type Miroir = InstanceType<typeof Miroir>
type SerializeAddon = InstanceType<typeof SerializeAddon>

/**
 * Un vrai pseudo-terminal, avec la TUI complète de Claude Code : les commandes
 * slash, shift+tab, les dialogues. C'est le choix d'Orca aussi.
 *
 * Ce qu'on y perd par rapport au mode flux : les questions de la session sont
 * DESSINÉES dans le terminal, elles n'arrivent pas en données. Pour les rendre
 * en cartes il faudra un second canal — les hooks, qui eux marchent en
 * interactif. Les deux montages cohabitent.
 */

/**
 * Les sept variables qui prennent le pas sur le login d'abonnement. Constaté le
 * 2026-10-07 : le CLI prévient sur sa sortie d'erreur, que personne ne lit.
 */
const IDENTIFIANTS = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'AWS_BEARER_TOKEN_BEDROCK',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_FOUNDRY_AUTH_TOKEN',
  'ANTHROPIC_AWS_API_KEY',
]

function environnementPropre(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined || IDENTIFIANTS.includes(k)) continue
    env[k] = v
  }
  // Un terminal sans ces deux-là rend des couleurs fausses et des cadres cassés.
  env.TERM = 'xterm-256color'
  env.COLORTERM = 'truecolor'
  env.LANG = env.LANG ?? 'fr_FR.UTF-8'
  return env
}

/**
 * Chaque pseudo-terminal est doublé d'un terminal sans écran, dans ce processus.
 * Il garde l'état exact de l'affichage pendant que la fenêtre est fermée, et
 * sait le rendre en une chaîne qu'on réécrit à la réouverture. Sans lui, rejouer
 * la sortie brute d'une TUI qui se redessine donnerait de la bouillie.
 * C'est le montage d'Orca, qui embarque les deux mêmes paquets.
 */
type Vivant = {
  proc: pty.IPty
  mort: boolean
  miroir: Miroir
  serialise: SerializeAddon
  /** l'abonné courant — l'écran, quand il est ouvert */
  ecoute: ((texte: string) => void) | null
  finit: ((code: number) => void) | null
}

const terminaux = new Map<string, Vivant>()

export function ouvre(
  id: string,
  d: { cwd: string; commande: string; args: string[]; colonnes: number; lignes: number },
  sortie: (texte: string) => void,
  fin: (code: number) => void,
): void {
  ferme(id)
  const proc = pty.spawn(d.commande, d.args, {
    name: 'xterm-256color',
    cwd: d.cwd,
    cols: d.colonnes,
    rows: d.lignes,
    env: environnementPropre(),
  })
  const miroir = new Miroir({ cols: d.colonnes, rows: d.lignes, allowProposedApi: true })
  const serialise = new SerializeAddon()
  miroir.loadAddon(serialise)

  const v: Vivant = { proc, mort: false, miroir, serialise, ecoute: sortie, finit: fin }
  terminaux.set(id, v)

  proc.onData((texte) => {
    // Le miroir d'abord : il doit être à jour même si personne n'écoute.
    v.miroir.write(texte)
    v.ecoute?.(texte)
  })
  proc.onExit(({ exitCode }) => {
    v.mort = true
    v.finit?.(exitCode)
    // On garde le miroir : l'écran doit pouvoir relire une session finie.
    v.ecoute = null
    v.finit = null
  })
}

/**
 * Rebranche un écran sur un terminal qui tournait sans lui, et rend l'état
 * complet de l'affichage pour qu'il reprenne là où il en était.
 */
export function rattache(
  id: string,
  sortie: (texte: string) => void,
  fin: (code: number) => void,
): { trouve: boolean; etat: string; vivant: boolean } {
  const v = terminaux.get(id)
  if (!v) return { trouve: false, etat: '', vivant: false }
  v.ecoute = v.mort ? null : sortie
  v.finit = v.mort ? null : fin
  return { trouve: true, etat: v.serialise.serialize(), vivant: !v.mort }
}

/** L'écran se ferme, la session continue. */
export function detache(id: string): void {
  const v = terminaux.get(id)
  if (!v) return
  v.ecoute = null
  v.finit = null
}

export function ecris(id: string, texte: string): void {
  const v = terminaux.get(id)
  if (v && !v.mort) v.proc.write(texte)
}

export function redimensionne(id: string, colonnes: number, lignes: number): void {
  const v = terminaux.get(id)
  if (!v) return
  const c = Math.max(2, colonnes)
  const l = Math.max(2, lignes)
  v.miroir.resize(c, l)
  if (v.mort) return
  try {
    v.proc.resize(c, l)
  } catch {
    /* le process est parti entre-temps */
  }
}

/** Arrête vraiment la session. Fermer l'écran ne passe pas par ici. */
export function ferme(id: string): void {
  const v = terminaux.get(id)
  if (!v) return
  v.mort = true
  v.ecoute = null
  v.finit = null
  try {
    v.proc.kill()
  } catch {
    /* déjà mort */
  }
  v.miroir.dispose()
  terminaux.delete(id)
}

export const ouvert = (id: string): boolean => terminaux.has(id)
export const tourne = (id: string): boolean => terminaux.get(id)?.mort === false
/** Les sessions vivantes, pour que le tableau sache lesquelles travaillent. */
export const vivants = (): string[] =>
  [...terminaux.entries()].filter(([, v]) => !v.mort).map(([k]) => k)
export const fermeTout = (): void => [...terminaux.keys()].forEach(ferme)
