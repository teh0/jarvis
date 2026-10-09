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
    // Tout l'héritage de Claude Code est coupé. Lancé depuis une session —
    // pendant le développement, ou depuis un terminal où Claude tourne —
    // l'atelier transmettait son marqueur de session fille : ses propres
    // sessions N'ENREGISTRAIENT ALORS PAS leur transcription, et « --resume »
    // n'avait rien à reprendre. Constaté le 2026-10-08, le CLI le dit dans son
    // bandeau : « Transcript saving is off — inherited CLAUDE_CODE_CHILD_SESSION
    // marker ». Les sessions de l'atelier ne descendent de personne.
    if (k.startsWith('CLAUDE_CODE')) continue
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
    mirror,
    serializer,
    listener: onData,
    onEnd: onExit,
  }
  terminals.set(id, v)

  proc.onData((text) => {
    // Le mirror d'abord : il doit être à jour même si personne n'écoute.
    v.mirror.write(text)
    v.listener?.(text)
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

/**
 * Envoyer un message à la session, comme si on l'avait tapé puis validé.
 *
 * Le texte part en COLLAGE (les séquences `ESC[200~` / `ESC[201~`) et pas frappe
 * par frappe : dans une saisie multi-ligne, un simple saut de ligne vaut
 * validation, et un message de trois lignes partait en trois morceaux. Encadré
 * ainsi, la TUI le reçoit d'un bloc. Le retour chariot suit, seul, pour valider.
 *
 * Le court délai laisse la TUI finir son rendu : validée dans le même souffle,
 * la saisie partait parfois vide.
 */
export function envoyer(id: string, texte: string): void {
  const v = terminals.get(id)
  if (!v || v.dead || texte.trim() === '') return
  v.proc.write(`\u001b[200~${texte}\u001b[201~`)
  setTimeout(() => {
    const w = terminals.get(id)
    if (w && !w.dead) w.proc.write('\r')
  }, 120)
}

/** Interrompre ce que la session est en train de faire, sans la tuer. */
export function interrompre(id: string): void {
  const v = terminals.get(id)
  if (v && !v.dead) v.proc.write('\u001b')
}

export function resize(id: string, cols: number, rows: number): void {
  const v = terminals.get(id)
  if (!v) return
  const c = Math.max(2, cols)
  const l = Math.max(2, rows)
  v.mirror.resize(c, l)
  if (v.dead) return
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

/** L'écran du terminal tel qu'il est, sans s'y brancher. */
export const ecran = (id: string): string => {
  const v = terminals.get(id)
  return v ? v.serializer.serialize() : ''
}

/**
 * Attendre que la TUI accepte une saisie, puis envoyer.
 *
 * Un délai fixe était un pari : trop court, le texte part avant que Claude Code
 * ait fini de négocier avec le terminal et il atterrit nulle part ; trop long,
 * on regarde un écran vide. Une session qui démarre à froid dans un worktree
 * neuf, avec ses serveurs MCP, met bien plus que trois secondes.
 *
 * On REGARDE donc l'écran : la boîte de saisie de Claude Code se reconnaît à son
 * chevron. Et on abandonne au bout d'une minute plutôt que d'attendre pour
 * toujours — mieux vaut un texte qui tombe mal qu'un texte qui ne part jamais.
 */
export function envoyerQuandPret(id: string, texte: string): void {
  const debut = Date.now()
  const voir = (): void => {
    const v = terminals.get(id)
    if (!v || v.dead || texte.trim() === '') return
    const vu = v.serializer.serialize()
    const pret = vu.includes('\u203a') || /bypass permissions|shift\+tab/i.test(vu)
    if (pret || Date.now() - debut > 60000) {
      console.log(
        `[atelier] consigne envoyée à ${id} après ${Date.now() - debut} ms` +
          (pret ? '' : ' (sans avoir vu la boîte de saisie)'),
      )
      // Un dernier souffle : le chevron paraît avant que la saisie ne prenne.
      setTimeout(() => envoyer(id, texte), 600)
      return
    }
    setTimeout(voir, 400)
  }
  setTimeout(voir, 800)
}

export const exists = (id: string): boolean => terminals.has(id)
export const isRunning = (id: string): boolean => terminals.get(id)?.dead === false
/** Les sessions dont le processus vit encore. */
export const alive = (): string[] =>
  [...terminals.entries()].filter(([, v]) => !v.dead).map(([k]) => k)

/**
 * Tous les terminaux connus, vivants ou morts.
 *
 * Ce module ne dit PAS si une session travaille : lire l'activité au flux était
 * un proxy — il bouge aussi quand on tape, et quand la TUI se redessine après un
 * redimensionnement. C'est Claude Code qui le dit, par ses hooks, et le processus
 * principal recoupe les deux.
 */
export const states = (): { id: string; alive: boolean }[] =>
  [...terminals.entries()].map(([id, v]) => ({ id, alive: !v.dead }))
export const closeAll = (): void => [...terminals.keys()].forEach(close)
