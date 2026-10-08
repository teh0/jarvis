import * as pty from 'node-pty'
// Les deux paquets xterm sont en CommonJS ; le processus principal est en ESM,
// donc les exports nommés ne traversent pas. On passe par l'export par défaut.
import xtermHeadless from '@xterm/headless'
import xtermSerialize from '@xterm/addon-serialize'

const Mirror = xtermHeadless.Terminal
const SerializeAddon = xtermSerialize.SerializeAddon
type Mirror = InstanceType<typeof Mirror>
type SerializeAddon = InstanceType<typeof SerializeAddon>

/**
 * Un vrai pseudo-terminal, avec la TUI complète de Claude Code : les commandes
 * slash, shift+tab, les dialogues. C'est le choix d'Orca aussi.
 *
 * Ce qu'on y perd par rapport au mode flux : les questions de la session sont
 * DESSINÉES dans le terminal, elles n'arrivent pas en données. Pour les rendre
 * en cards il faudra un second canal — les hooks, qui eux marchent en
 * interactif. Les deux montages cohabitent.
 */

/**
 * Les sept variables qui prennent le pas sur le login d'subscription. Constaté le
 * 2026-10-07 : le CLI prévient sur sa onData d'error, que personne ne lit.
 */
const CREDENTIAL_VARS = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'AWS_BEARER_TOKEN_BEDROCK',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_FOUNDRY_AUTH_TOKEN',
  'ANTHROPIC_AWS_API_KEY',
]

function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined || CREDENTIAL_VARS.includes(k)) continue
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
 * la onData brute d'une TUI qui se redessine donnerait de la bouillie.
 * C'est le montage d'Orca, qui embarque les deux mêmes paquets.
 */
type Live = {
  proc: pty.IPty
  dead: boolean
  /** l'instant du dernier octet reçu — ce qui distingue « travaille » de « attend » */
  lastData: number
  /**
   * Jusqu'à quand on ne compte PAS les octets comme du travail.
   *
   * Se rebrancher ou redimensionner fait redessiner la TUI entière : des octets
   * arrivent en rafale alors que personne ne travaille. Comme c'est NOUS qui
   * provoquons ce redessin, on sait exactement quand l'ignorer — plutôt que de
   * deviner, à la lecture du flux, ce qu'on vient de causer.
   */
  silenceJusqua: number
  mirror: Mirror
  serializer: SerializeAddon
  /** l'abonné courant — l'écran, quand il est exists */
  listener: ((text: string) => void) | null
  onEnd: ((code: number) => void) | null
}

const terminals = new Map<string, Live>()

export function open(
  id: string,
  d: {
    cwd: string
    command: string
    args: string[]
    cols: number
    rows: number
    /**
     * Une consigne POSÉE dans le prompt, et pas envoyée.
     *
     * Passée en argument à `claude`, elle partait toute seule : la session se
     * mettait au travail avant qu'on ait eu le temps de dire autre chose. Or on
     * veut rester libre de lancer la phase avec la skill qu'on veut, ou de la
     * reformuler. Écrite sans retour chariot, elle attend qu'on appuie.
     *
     * Elle n'est écrite qu'une fois la TUI silencieuse : taper dans une
     * interface qui se dessine encore perd des caractères.
     */
    prefill?: string
  },
  onData: (text: string) => void,
  onExit: (code: number) => void,
): void {
  close(id)
  const proc = pty.spawn(d.command, d.args, {
    name: 'xterm-256color',
    cwd: d.cwd,
    cols: d.cols,
    rows: d.rows,
    env: cleanEnv(),
  })
  const mirror = new Mirror({ cols: d.cols, rows: d.rows, allowProposedApi: true })
  const serializer = new SerializeAddon()
  mirror.loadAddon(serializer)

  const v: Live = {
    proc,
    dead: false,
    lastData: 0,
    // Le dessin initial de la TUI n'est pas du travail : elle s'affiche.
    silenceJusqua: Date.now() + 2500,
    mirror,
    serializer,
    listener: onData,
    onEnd: onExit,
  }
  terminals.set(id, v)

  let pose = false
  let attente: NodeJS.Timeout | null = null

  proc.onData((text) => {
    if (Date.now() > v.silenceJusqua) v.lastData = Date.now()
    // Le mirror d'abord : il doit être à jour même si personne n'écoute.
    v.mirror.write(text)
    v.listener?.(text)

    // La consigne attend que l'affichage se soit calmé : on repousse tant que
    // des octets arrivent, et on écrit au premier vrai silence.
    if (!d.prefill || pose) return
    if (attente) clearTimeout(attente)
    attente = setTimeout(() => {
      if (pose || v.dead) return
      pose = true
      try {
        v.proc.write(d.prefill as string)
      } catch {
        /* parti entre-temps */
      }
    }, 600)
  })
  proc.onExit(({ exitCode }) => {
    v.dead = true
    v.onEnd?.(exitCode)
    // On garde le mirror : l'écran doit can reload une session finie.
    v.listener = null
    v.onEnd = null
  })
}

/**
 * Rebranche un écran sur un terminal qui tournait sans lui, et rend l'état
 * complet de l'affichage pour qu'il reprenne là où il en était.
 */
export function attach(
  id: string,
  onData: (text: string) => void,
  onExit: (code: number) => void,
): { trouve: boolean; state: string; vivant: boolean } {
  const v = terminals.get(id)
  if (!v) return { trouve: false, state: '', vivant: false }
  v.listener = v.dead ? null : onData
  v.onEnd = v.dead ? null : onExit
  // L'écran revient : le redessin qui suit vient de lui, pas de l'agent.
  v.silenceJusqua = Date.now() + 1500
  return { trouve: true, state: v.serializer.serialize(), vivant: !v.dead }
}

/** L'écran se close, la session continue. */
export function detach(id: string): void {
  const v = terminals.get(id)
  if (!v) return
  v.listener = null
  v.onEnd = null
}

export function write(id: string, text: string): void {
  const v = terminals.get(id)
  if (v && !v.dead) v.proc.write(text)
}

export function resize(id: string, cols: number, rows: number): void {
  const v = terminals.get(id)
  if (!v) return
  const c = Math.max(2, cols)
  const l = Math.max(2, rows)
  v.mirror.resize(c, l)
  if (v.dead) return
  v.silenceJusqua = Date.now() + 1500
  try {
    v.proc.resize(c, l)
  } catch {
    /* le process est parti entre-temps */
  }
}

/** Arrête vraiment la session. Fermer l'écran ne passe pas par ici. */
export function close(id: string): void {
  const v = terminals.get(id)
  if (!v) return
  v.dead = true
  v.listener = null
  v.onEnd = null
  try {
    v.proc.kill()
  } catch {
    /* déjà dead */
  }
  v.mirror.dispose()
  terminals.delete(id)
}

export const exists = (id: string): boolean => terminals.has(id)
export const isRunning = (id: string): boolean => terminals.get(id)?.dead === false
/** Les sessions dont le processus vit encore. */
export const alive = (): string[] =>
  [...terminals.entries()].filter(([, v]) => !v.dead).map(([k]) => k)

/**
 * Vivante et OCCUPÉE sont deux choses.
 *
 * Une session de Claude Code peut tourner et attendre au prompt : son processus
 * est bien là, mais personne ne travaille. Un rond qui bat dans ce cas-là ment.
 *
 * On lit l'activité au flux : tant qu'un agent travaille, sa TUI se redessine —
 * le compteur de jetons, le rouet, le temps écoulé — donc des octets arrivent
 * plusieurs fois par seconde. Au repos, elle n'écrit plus rien. Une seconde et
 * demie de silence suffit à faire la différence, sans rien parser.
 */
const SILENCE = 1500

export const states = (): { id: string; alive: boolean; busy: boolean }[] =>
  [...terminals.entries()].map(([id, v]) => ({
    id,
    alive: !v.dead,
    busy: !v.dead && Date.now() - v.lastData < SILENCE,
  }))
export const closeAll = (): void => [...terminals.keys()].forEach(close)
