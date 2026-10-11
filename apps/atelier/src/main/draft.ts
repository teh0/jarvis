import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  rmSync,
  chmodSync,
  watch as watchFs,
  type FSWatcher,
} from 'node:fs'
import { join, basename } from 'node:path'

import type { Ask } from '../shared/entities.js'
import { splitLiveAsks } from '../shared/questions.js'


/**
 * Le draft d'un ticket est un FICHIER, pas une ligne de base ni un état de
 * l'interface. C'est ce qui permet à l'agent de l'écrire avec `Write` et `Edit`
 * — ses outils native — pendant que l'atelier le regarde changer. Aucun
 * protocole, aucun server MCP, une seule vérité.
 */
let root = ''

export function init(dir: string): void {
  root = join(dir, 'tickets')
  mkdirSync(root, { recursive: true })
}

export const folderOf = (id: string): string => join(root, id)
export const pathOf = (id: string): string => join(root, id, 'ticket.md')

/** Un identifiant court, trié par naissance, qui ne ressemble pas à un numéro GitHub. */
export const newId = (): string => `t${Date.now().toString(36)}`

/**
 * Un brouillon naît VIDE. Le gabarit n'y est plus posé : il décrivait à l'agent
 * ce qu'il devait écrire, et l'utilisateur lisait ce mode d'emploi à la place du
 * ticket. Les sections vivent maintenant dans le prompt système.
 */
export function create(id: string): string {
  mkdirSync(folderOf(id), { recursive: true })
  const path = pathOf(id)
  if (!existsSync(path)) writeFileSync(path, '# \n', 'utf8')
  return path
}

export const read = (id: string): string => {
  try {
    return readFileSync(pathOf(id), 'utf8')
  } catch {
    return ''
  }
}

/**
 * Surveille le fichier. `fs.watch` tire plusieurs fois pour une seule écriture
 * — un éditeur écrit souvent en deux temps — donc on temporise avant de prévenir.
 */
export function watch(id: string, notify: (text: string) => void): FSWatcher | null {
  try {
    let timer: NodeJS.Timeout | null = null
    const w = watchFs(folderOf(id), () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => notify(read(id)), 60)
    })
    return w
  } catch {
    return null
  }
}

/**
 * UNE QUESTION ATTEND SA RÉPONSE, ET LA SESSION AVEC ELLE.
 *
 * `demander` (le serveur MCP de l'atelier) attend la réponse de l'humain
 * jusqu'à une heure. Depuis la v2.1.212, Claude Code passe en arrière-plan tout
 * appel MCP qui dure plus de deux minutes : le modèle reçoit un numéro de tâche
 * et CONTINUE SANS LA RÉPONSE. Constaté le 2026-10-10 sur une démo (« is still
 * running after 120s. It was moved to the background as task… »).
 *
 * La variable officielle `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS=0` coupe ce
 * passage en arrière-plan. Vérifié le 2026-10-10 sur Claude Code 2.1.287, avec
 * un outil MCP qui dort 150 s : sans elle l'appel part en tâche de fond, avec
 * elle il reste bloquant et le modèle reçoit le résultat.
 *
 * Elle passe dans l'environnement du pseudo-terminal, pas dans les réglages :
 * c'est la seule porte qui ne dépend pas du moment où le CLI lit ses variables.
 */
export const SESSION_ENV: Readonly<Record<string, string>> = {
  CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS: '0',
}

/**
 * Le délai donné à NOTRE serveur MCP, par appel : une heure d'attente de
 * `demander`, plus de la marge. Sans lui, un appel stdio qui ne dit rien
 * pendant 30 minutes est coupé en erreur (`CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT`,
 * défaut des serveurs stdio) — avant la fin de l'attente. La documentation le
 * dit : un `timeout` par serveur relève cette fenêtre d'inactivité au moins à
 * sa valeur. Vérifié le 2026-10-10 en réduit (inactivité 20 s, timeout 200 s,
 * outil de 30 s : il aboutit ; sans le timeout : erreur).
 */
export const ATELIER_SERVER_TIMEOUT_MS = 65 * 60 * 1000

/**
 * Les réglages passés à la session : elle ne peut écrire que le draft.
 * La règle de refus tient même avec --dangerously-skip-permissions — vérifié le
 * 2026-10-07 — donc on peut supprimer toutes les demandes de permission sans
 * openPanel le dépôt à l'écriture.
 */
export function settingsFile(id: string, writes = false, suffix = ''): string {
  // Un fichier par session quand il le faut : la démo tourne pendant que le
  // workflow vit encore, et réécrire SES réglages lui retirerait le droit
  // d'écrire au moment où on lui renvoie un échec à corriger.
  const path = join(folderOf(id), `settingsFile${suffix ? `-${suffix}` : ''}.json`)
  writeFileSync(
    path,
    // Une seule règle : pour les fichiers, Claude Code ne regarde que
    // « Edit(chemin) », et elle couvre déjà Write et NotebookEdit. Les deux
    // autres ne servaient à rien et il le disait à chaque lancement.
    //
    // La mise au propre ne touche pas au dépôt : elle écrit un ticket. Le
    // workflow, lui, n'a que ça à faire — et il travaille dans un worktree qui
    // n'appartient qu'à ce ticket, donc ce qu'il casse ne casse que là.
    JSON.stringify({
      permissions: { deny: writes ? [] : ['Edit(./**)'] },
      // L'appel d'`AskUserQuestion` est détourné vers l'interface. Le délai est
      // long parce qu'il attend un humain ; passé ce délai le hook rend la main
      // et la question s'affiche dans le terminal.
      hooks: {
        PreToolUse: [
          {
            matcher: 'AskUserQuestion',
            // Le chemin est ENTRE GUILLEMETS : la commande d'un hook passe par
            // un shell, et notre dossier de données s'appelle « Application
            // Support ». Sans protection, l'espace coupe la commande en deux et
            // le hook échoue SANS RIEN DIRE — la question part alors dans le
            // terminal comme si de rien n'était. Mesuré le 2026-10-08.
            hooks: [{ type: 'command', command: `"${hookFile(id)}"`, timeout: 3600 }],
          },
        ],
        // Claude Code dit lui-même quand il commence à répondre et quand il a
        // fini. On ne le devine plus au flux du terminal, qui bouge aussi quand
        // on tape et quand la TUI se redessine.
        UserPromptSubmit: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" start`, timeout: 5 }] },
        ],
        Stop: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" stop`, timeout: 5 }] },
        ],
        // Un témoin peut rester posé si la session meurt en plein tour. Le
        // démarrage le balaie, et la mort du pseudo-terminal aussi : un état ne
        // vaut que si quelque chose le remet d'aplomb.
        SessionStart: [
          { hooks: [{ type: 'command', command: `"${busyHookFile(id)}" stop`, timeout: 5 }] },
        ],
        // Le workflow écrit ses documents ; l'atelier doit les attraper avant
        // qu'il les efface. Ce hook prévient à chaque écriture par un outil,
        // sous-agents compris (vérifié le 2026-10-10, Claude Code 2.1.287 : la
        // charge porte alors `agent_id`). Ce qui s'écrit par Bash lui échappe :
        // le rattrapage des sondages le prend.
        ...(writes
          ? {
              PostToolUse: [
                {
                  matcher: 'Write|Edit|MultiEdit|NotebookEdit',
                  hooks: [{ type: 'command', command: `"${writeHookFile(id)}"`, timeout: 5 }],
                },
              ],
            }
          : {}),
      },
    }),
    'utf8',
  )
  return path
}

/**
 * Le fichier MCP passé à une session. Celui du dépôt s'il existe, sinon un
 * fichier vide — parce qu'avec `--strict-mcp-config`, ne rien passer vaut
 * tout refuser, et c'est exactement ce qu'on veut : un projet obtient ce
 * qu'il déclare, et rien de la machine.
 */
export function mcpConfig(
  id: string,
  repo: string,
  d: { phase: string; server: string; dbPath: string; session: string },
): string {
  // Les serveurs du dépôt, tels qu'il les déclare — la source de confiance reste
  // le projet.
  let servers: Record<string, unknown> = {}
  try {
    const own = join(repo, '.mcp.json')
    if (existsSync(own)) servers = JSON.parse(readFileSync(own, 'utf8'))?.mcpServers ?? {}
  } catch {
    // Un .mcp.json illisible ne doit pas empêcher la session de démarrer.
  }

  // Et le nôtre, par-dessus. C'est par lui que l'agent lit et écrit le ticket :
  // tant que c'était un fichier, « n'écrase rien, ajoute et signe » était une
  // consigne qu'on espérait suivie. Ici, aucune opération ne réécrit le besoin
  // d'origine.
  const merged = {
    mcpServers: {
      ...servers,
      atelier: {
        command: process.execPath,
        args: [
          d.server,
          '--ticket', id,
          '--phase', d.phase,
          '--db', d.dbPath,
          // Le dossier du ticket : c'est là que les questions se déposent et que
          // les réponses arrivent. Même rendez-vous que le hook, autre porte.
          '--dossier', folderOf(id),
          '--session', d.session,
        ],
        env: { ELECTRON_RUN_AS_NODE: '1' },
        // `demander` attend un humain jusqu'à une heure : voir DELAI_SERVEUR_ATELIER_MS.
        timeout: ATELIER_SERVER_TIMEOUT_MS,
      },
    },
  }
  // La démo a le sien : le workflow, encore vivant, garde ses outils.
  const path = join(folderOf(id), d.phase === 'demo' ? 'mcp-demo.json' : 'mcp.json')
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(path, JSON.stringify(merged, null, 2), 'utf8')
  return path
}

/** Efface le dossier d'un brouillon — appelé quand son ticket est supprimé. */
export function remove(id: string): void {
  try {
    rmSync(folderOf(id), { recursive: true, force: true })
  } catch {
    /* déjà parti */
  }
}


// ── Les questions de l'agent ────────────────────────────────────────────────
//
// L'agent appelle `AskUserQuestion`. Un hook `PreToolUse` intercepte l'appel
// AVANT qu'il n'atteigne le terminal, dépose la question ici, et ATTEND. L'écran
// l'affiche en carte, la réponse revient par un second fichier, et le hook la
// rend à l'agent comme résultat de son outil.
//
// Le rendez-vous est un fichier et pas un socket, pour la même raison que le
// ticket est un fichier : aucun protocole, aucun port, rien à rétablir après un
// redémarrage. Et les noms sont À PLAT, pas dans un sous-dossier, parce que la
// surveillance du dossier n'est pas récursive.
//
// Mesuré le 2026-10-08 : la charge utile du hook porte les questions en
// structure complète (question, header, options[label, description],
// multiSelect) et le `session_id`, et une réponse rendue par le motif de refus
// est bien reprise par l'agent comme la réponse à SA question.

const askPath = (id: string, qid: string): string => join(folderOf(id), `ask-${qid}.json`)
const replyPath = (id: string, qid: string): string => join(folderOf(id), `ask-${qid}.reply`)

/**
 * Les questions posées et pas encore répondues, les plus anciennes d'abord.
 * Celles d'une session close partent au passage : voir `questionsVivantes`.
 */
export function pendingAsks(id: string, closed: ReadonlySet<string> = new Set()): Ask[] {
  const { live: vivantes, dead: mortes } = splitLiveAsks(readAsks(id), closed)
  for (const a of mortes) {
    rmSync(askPath(id, a.qid), { force: true })
    rmSync(replyPath(id, a.qid), { force: true })
  }
  return vivantes
}

function readAsks(id: string): Ask[] {
  let names: string[]
  try {
    names = readdirSync(folderOf(id))
  } catch {
    return []
  }
  // Une question DÉJÀ répondue n'en est plus une. Le hook efface les deux
  // fichiers quand il reprend la main, mais entre notre écriture et son réveil
  // il s'écoule jusqu'à une demi-seconde : sans ce filtre, la carte réapparaît
  // le temps d'un battement.
  const replied = new Set(
    names.filter((n) => n.startsWith('ask-') && n.endsWith('.reply')).map((n) => n.slice(4, -6)),
  )
  return names
    .filter((n) => n.startsWith('ask-') && n.endsWith('.json'))
    .map((n) => n.slice(4, -5))
    .filter((qid) => !replied.has(qid))
    .sort()
    .flatMap((qid) => {
      try {
        const d = JSON.parse(readFileSync(askPath(id, qid), 'utf8'))
        const questions = d?.tool_input?.questions
        // Le hook nous donne le `session_id` : une question appartient à la
        // session qui l'a posée. Sans lui, elle flotterait
        // au-dessus du ticket sans qu'on sache qui attend.
        return Array.isArray(questions)
          ? [{ qid, session: String(d?.session_id ?? ''), questions }]
          : []
      } catch {
        // Écrit à moitié : la prochaine notification le relira entier.
        return []
      }
    })
}

/**
 * Répondre, c'est poser le fichier que le hook attend.
 *
 * On REFUSE l'outil et on met la réponse dans le motif : c'est le seul canal
 * qu'un hook ait pour parler à l'agent. Vérifié le 2026-10-08, il la reprend —
 * mais seulement parce qu'elle répond à une question qu'il a posée. La même
 * phrase injectée sans question a été rejetée comme une tentative d'injection,
 * à juste titre. Ce canal ne vaut donc qu'ici.
 */
export function replyAsk(id: string, qid: string, answer: string): void {
  writeFileSync(
    replyPath(id, qid),
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `Réponse de l'utilisateur, recueillie par l'atelier dans son interface : ${answer}`,
      },
    }),
    'utf8',
  )
}

/**
 * Le hook, écrit à côté du brouillon qu'il sert.
 *
 * Il attend jusqu'à une heure. S'il n'a rien reçu, il sort SANS rien dire : la
 * question suit alors son cours normal et s'affiche dans le terminal. L'interface
 * est le chemin confortable, le terminal reste la sortie de secours — on ne perd
 * jamais une question parce que l'écran était fermé.
 */
/**
 * Le témoin « cet agent est en train de répondre ».
 *
 * Lire l'activité au flux du terminal était un PROXY : il bouge aussi quand on
 * tape, et quand la TUI se redessine. Claude Code, lui, dit exactement quand il
 * commence et quand il a fini — `UserPromptSubmit` au départ, `Stop` à l'arrivée.
 * Un contrat vaut mieux qu'une devinette, et c'est la même leçon que pour les
 * questions.
 *
 * Le témoin est nommé par le `session_id` : c'est la session qui travaille, pas
 * le terminal qui l'affiche.
 */
export function busyHookFile(id: string): string {
  const path = join(folderOf(id), 'hook-busy.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      "# Écrit par l'atelier. Pose un témoin tant que l'agent répond.",
      'd="$(cd "$(dirname "$0")" && pwd)"',
      'charge="$(cat)"',
      // sed plutôt qu'un outil JSON : un hook doit partir en quelques
      // millisecondes, et on ne cherche qu'un champ au format connu.
      'sid=$(printf %s "$charge" | sed -n \'s/.*"session_id"[[:space:]]*:[[:space:]]*"\\([^"]*\\)".*/\\1/p\')',
      '[ -n "$sid" ] || exit 0',
      'case "$1" in',
      // « vu » reste après la fin du tour : la session a répondu au moins une
      // fois. Une session au repos qui n'a encore rien dit démarre ; une qui a
      // déjà parlé a rendu la main, et c'est toi qu'elle attend.
      '  start) : > "$d/busy-$sid"; : > "$d/vu-$sid" ;;',
      '  stop)  rm -f "$d/busy-$sid" ;;',
      'esac',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}

/**
 * Les sessions qui répondent en ce moment, d'après leurs témoins.
 *
 * Le témoin d'une session CLOSE est ignoré, et retiré au passage : une session
 * finie ne répond plus, quoi qu'en dise un fichier resté derrière. Le ménage se
 * fait à la fermeture ; ceci rattrape ce qui y aurait échappé (une session tuée
 * avant son hook `Stop`, un atelier coupé net).
 */
export function busySessions(id: string, closed: ReadonlySet<string> = new Set()): string[] {
  let busyIds: string[]
  try {
    busyIds = readdirSync(folderOf(id))
      .filter((n) => n.startsWith('busy-'))
      .map((n) => n.slice(5))
  } catch {
    return []
  }
  return busyIds.filter((sid) => {
    if (!closed.has(sid)) return true
    clearBusy(id, sid)
    return false
  })
}

/** La session a-t-elle déjà commencé à répondre une fois ? Voir le témoin « vu ». */
export const hasResponded = (id: string, session: string): boolean =>
  existsSync(join(folderOf(id), `vu-${session}`))

/**
 * Les questions d'une session morte ne sont plus des questions.
 *
 * Le hook qui attendait a disparu avec elle : le fichier reste, l'écran l'affiche,
 * et y répondre écrirait une réponse que personne ne lit. On les retire donc
 * quand le pseudo-terminal meurt — un état ne vaut que si quelque chose le remet
 * d'aplomb.
 */
export function clearAsks(id: string, session: string, recordResume = false): void {
  let names: string[]
  try {
    names = readdirSync(folderOf(id))
  } catch {
    return
  }
  for (const n of names) {
    if (!n.startsWith('ask-') || !n.endsWith('.json')) continue
    try {
      const d = JSON.parse(readFileSync(join(folderOf(id), n), 'utf8'))
      if (String(d?.session_id ?? '') !== session) continue
      if (recordResume) recordResumeNote(id, join(folderOf(id), n))
      rmSync(join(folderOf(id), n), { force: true })
      rmSync(join(folderOf(id), `${n.slice(0, -5)}.reply`), { force: true })
    } catch {
      /* écrit à moitié, ou déjà parti */
    }
  }
}

/**
 * Au démarrage, toute question en attente est orpheline.
 *
 * Un hook qui attend est un processus fils de la session, elle-même fille du
 * pseudo-terminal : si l'atelier n'est plus là, aucun des trois ne l'est. Le
 * fichier, lui, survit — et l'écran affichait alors une question que personne
 * n'écoutait. On y répondait, le fichier de réponse était écrit, et rien ne se
 * passait.
 *
 * La règle est donc absolue et se démontre : au lancement, aucun hook du
 * lancement précédent ne tourne. On balaie.
 */
export function sweepAsks(): void {
  let tickets: string[]
  try {
    tickets = readdirSync(root)
  } catch {
    return
  }
  for (const t of tickets) {
    let names: string[]
    try {
      names = readdirSync(join(root, t))
    } catch {
      continue
    }
    for (const n of names) {
      if (!n.startsWith('ask-') && !n.startsWith('busy-') && !n.startsWith('ecrit-')) continue
      // Avant d'effacer une question, on note qu'elle existait : la session qui
      // reprendra ne sait pas qu'elle attendait une réponse, et resterait au
      // prompt sans rien dire.
      if (n.endsWith('.json')) recordResumeNote(t, join(root, t, n))
      rmSync(join(root, t, n), { force: true })
    }
  }
}

/** Le chemin de la consigne de relance d'une session. */
const resumeNotePath = (id: string, session: string): string =>
  join(folderOf(id), `relance-${session}.txt`)

/**
 * Noter qu'une session a été coupée alors qu'elle attendait une réponse.
 *
 * Reprendre une session ne lui dit pas ce qui lui est arrivé : son appel d'outil
 * n'a jamais rendu de réponse, et elle se retrouve au prompt sans savoir qu'elle
 * attendait. La consigne lui est POSÉE au redémarrage, pas envoyée — on reste
 * libre de lui demander autre chose.
 */
function recordResumeNote(ticket: string, askFile: string): void {
  try {
    const d = JSON.parse(readFileSync(askFile, 'utf8'))
    const session = String(d?.session_id ?? '')
    const count = Array.isArray(d?.tool_input?.questions) ? d.tool_input.questions.length : 0
    if (!session || count === 0) return
    writeFileSync(
      resumeNotePath(ticket, session),
      count > 1
        ? `Tu m'avais posé ${count} questions, et l'atelier a été relancé avant que j'y réponde. Repose-les.`
        : "Tu m'avais posé une question, et l'atelier a été relancé avant que j'y réponde. Repose-la.",
      'utf8',
    )
  } catch {
    /* écrit à moitié : tant pis, on efface sans note */
  }
}

/**
 * Poser une consigne de relance à la main : la session la recevra à sa reprise.
 * C'est par là que l'échec d'une démo revient à un workflow dont le terminal
 * est mort (décision 015).
 */
export function setResumeNote(id: string, session: string, text: string): void {
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(resumeNotePath(id, session), text, 'utf8')
}

/** La consigne de relance d'une session, consommée au passage. */
export function takeResumeNote(id: string, session: string): string | null {
  const path = resumeNotePath(id, session)
  try {
    const text = readFileSync(path, 'utf8')
    rmSync(path, { force: true })
    return text.trim() || null
  } catch {
    return null
  }
}

/**
 * Une image jointe à un ticket, écrite dans son dossier.
 *
 * L'agent ne reçoit pas de pièce jointe : il reçoit un CHEMIN, qu'il ouvre avec
 * `Read` comme n'importe quel fichier. Le dossier du brouillon lui est déjà
 * ouvert par `--add-dir`, donc il n'y a rien d'autre à autoriser.
 */
/**
 * Joindre une image à un ticket. Rend l'adresse qui l'affiche ET qui se lit.
 *
 * Le fichier reste sur le disque, dans le dossier du ticket : l'agent l'ouvre
 * avec Read, parce qu'une capture d'écran EST souvent la demande — la nôtre
 * portait quatre paragraphes de texte que personne n'a lus.
 */
export function attachImage(id: string, name: string, data: Uint8Array): string {
  const dir = join(folderOf(id), 'images')
  mkdirSync(dir, { recursive: true })
  // Un nom de fichier venu du presse-papier peut contenir n'importe quoi.
  const safeName = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '') || 'image.png'
  const path = join(dir, `${Date.now().toString(36)}-${safeName}`)
  writeFileSync(path, data)
  // On rend une ADRESSE, pas un chemin, et pas un `file://` : Chromium refuse de
  // charger un fichier local depuis une page servie en http, ce qui est le cas
  // en développement. Notre protocole marche des deux côtés, et il est encodé —
  // notre dossier passe par « Application Support », dont l'espace couperait la
  // syntaxe Markdown d'une image en deux.
  return `atelier://image/${id}/${encodeURIComponent(basename(path))}`
}

/**
 * Le témoin « le workflow vient d'écrire » : un fichier `ecrit-…` posé dans le
 * dossier du ticket, que l'atelier voit passer (il surveille ce dossier) et
 * qui déclenche la capture. Même rendez-vous que les questions : un fichier,
 * aucun protocole. Le workflow, lui, ne sait rien de tout ça.
 */
export function writeHookFile(id: string): string {
  const path = join(folderOf(id), 'hook-ecrit.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      "# Écrit par l'atelier. Prévient qu'un document vient d'être écrit.",
      'd="$(cd "$(dirname "$0")" && pwd)"',
      // La charge du hook arrive sur l'entrée standard ; on la lit pour ne pas
      // bloquer Claude Code, mais la capture relit les fichiers elle-même.
      'cat > /dev/null',
      ': > "$d/ecrit-$(date +%s)-$$"',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}

/** Retire les témoins d'écriture ; rend vrai s'il y en avait. */
export function takeWrites(id: string): boolean {
  let names: string[]
  try {
    names = readdirSync(folderOf(id)).filter((n) => n.startsWith('ecrit-'))
  } catch {
    return false
  }
  for (const n of names) rmSync(join(folderOf(id), n), { force: true })
  return names.length > 0
}

/** Le témoin survit à une session tuée : on le retire quand elle meurt. */
export function clearBusy(id: string, session: string): void {
  try {
    rmSync(join(folderOf(id), `busy-${session}`), { force: true })
  } catch {
    /* rien à retirer */
  }
}

export function hookFile(id: string): string {
  const path = join(folderOf(id), 'hook-ask.sh')
  writeFileSync(
    path,
    [
      '#!/usr/bin/env bash',
      "# Écrit par l'atelier. L'agent demande ici, l'interface répond là.",
      'd="$(cd "$(dirname "$0")" && pwd)"',
      'qid="$(date +%s)-$$"',
      'q="$d/ask-$qid.json"',
      'r="$d/ask-$qid.reply"',
      'cat > "$q"',
      'for _ in $(seq 1 7200); do',
      '  if [ -f "$r" ]; then',
      '    rep="$(cat "$r")"',
      '    rm -f "$q" "$r"',
      '    printf %s "$rep"',
      '    exit 0',
      '  fi',
      '  sleep 0.5',
      'done',
      '# Personne n\'a répondu : on rend la main au terminal.',
      'rm -f "$q"',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}
