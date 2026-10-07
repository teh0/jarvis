import * as pty from 'node-pty'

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

type Vivant = { proc: pty.IPty; mort: boolean }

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
  const v: Vivant = { proc, mort: false }
  terminaux.set(id, v)
  proc.onData(sortie)
  proc.onExit(({ exitCode }) => {
    v.mort = true
    terminaux.delete(id)
    fin(exitCode)
  })
}

export function ecris(id: string, texte: string): void {
  const v = terminaux.get(id)
  if (v && !v.mort) v.proc.write(texte)
}

export function redimensionne(id: string, colonnes: number, lignes: number): void {
  const v = terminaux.get(id)
  if (!v || v.mort) return
  try {
    v.proc.resize(Math.max(2, colonnes), Math.max(2, lignes))
  } catch {
    /* le process est parti entre-temps */
  }
}

export function ferme(id: string): void {
  const v = terminaux.get(id)
  if (!v) return
  v.mort = true
  try {
    v.proc.kill()
  } catch {
    /* déjà mort */
  }
  terminaux.delete(id)
}

export const ouvert = (id: string): boolean => terminaux.has(id)
export const fermeTout = (): void => [...terminaux.keys()].forEach(ferme)
