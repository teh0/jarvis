/**
 * Ce qui se passe dans une session, lu dans sa transcription.
 *
 * Claude Code écrit un événement par ligne (JSONL). On n'en dépend pas : on le
 * LIT, et tout ce qu'on ne reconnaît pas est ignoré. Rien ici ne connaît un
 * workflow — c'est Claude Code qui lance les sous-agents, quel que soit le
 * workflow qui le lui demande (décisions 010 et 011).
 *
 * Lu sur Claude Code 2.1.287 (transcriptions réelles, 2026-10-10) :
 * - un sous-agent part par un appel d'outil `Agent` (anciennement `Task`) ;
 * - lancé en fond, son résultat arrive tout de suite (`toolUseResult.isAsync`,
 *   avec son `agentId`), et sa fin arrive plus tard en `<task-notification>`,
 *   d'abord en `queue-operation` puis en message de l'utilisateur ;
 * - lancé au premier plan, sa fin est le résultat de l'outil lui-même ;
 * - au redémarrage d'une session (hook `SessionStart`), les sous-agents d'avant
 *   sont morts avec l'ancien processus, sans notification.
 */

/** Un sous-agent lancé, repéré par l'identifiant de l'appel qui l'a lancé. */
export type Lance = {
  /** l'identifiant de l'appel d'outil `Agent` */
  appel: string
  /** l'identifiant que Claude Code lui donne (`agentId`), connu au lancement en fond */
  agent: string | null
  fini: boolean
}

/** L'état de lecture d'une session, qui avance ligne après ligne. */
export type EtatFil = {
  lances: Map<string, Lance>
  /** la session où celle-ci continue après un compactage (`continued-in`) */
  suite: string | null
}

export const nouvelEtat = (): EtatFil => ({ lances: new Map(), suite: null })

/** Les outils par lesquels une session lance un sous-agent. */
const OUTILS_AGENT = new Set(['Agent', 'Task'])

type Ligne = Record<string, unknown>

/** Le texte d'un contenu de message : une chaîne, ou des parts `text`. */
function texteDe(contenu: unknown): string {
  if (typeof contenu === 'string') return contenu
  if (!Array.isArray(contenu)) return ''
  return contenu
    .map((c) => (c && typeof c === 'object' && (c as Ligne).type === 'text' ? String((c as Ligne).text ?? '') : ''))
    .join('\n')
}

/** Une balise d'une notification de tâche : `<status>completed</status>`. */
const balise = (texte: string, nom: string): string | null =>
  new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`).exec(texte)?.[1]?.trim() ?? null

/** Les notifications de fin de tâche que porte un texte. */
export function notifications(texte: string): { appel: string; tache: string; statut: string; texte: string }[] {
  if (!texte.includes('<task-notification>')) return []
  return [...texte.matchAll(/<task-notification>([\s\S]*?)<\/task-notification>/g)].map((m) => ({
    appel: balise(m[1], 'tool-use-id') ?? '',
    tache: balise(m[1], 'task-id') ?? '',
    statut: balise(m[1], 'status') ?? '',
    texte: m[1],
  }))
}

/**
 * Fait avancer l'état d'une ligne de transcription. Une ligne illisible est
 * ignorée : une vue incomplète vaut mieux qu'un écran vide.
 */
export function avaler(etat: EtatFil, brut: string): void {
  if (brut.trim() === '') return
  let d: Ligne
  try {
    d = JSON.parse(brut) as Ligne
  } catch {
    return
  }
  const message = d.message as { content?: unknown } | undefined

  if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
    etat.suite = d.continuedInSessionId
    return
  }

  // Un redémarrage : les sous-agents de l'ancien processus sont morts avec lui.
  // Pas un compactage, qui continue dans le même processus.
  const pj = d.attachment as Ligne | undefined
  if (
    d.type === 'attachment' &&
    pj?.hookEvent === 'SessionStart' &&
    !String(pj.hookName ?? '').endsWith(':compact') &&
    !d.isSidechain
  ) {
    for (const l of etat.lances.values()) l.fini = true
    return
  }

  if (d.type === 'assistant' && Array.isArray(message?.content)) {
    for (const c of message.content as Ligne[]) {
      if (c?.type !== 'tool_use' || !OUTILS_AGENT.has(String(c.name))) continue
      const appel = String(c.id ?? '')
      if (appel && !etat.lances.has(appel)) etat.lances.set(appel, { appel, agent: null, fini: false })
    }
    return
  }

  const fins: string[] = []
  if (d.type === 'queue-operation' && d.operation === 'enqueue')
    fins.push(...notifications(String(d.content ?? '')).map((n) => n.appel))

  if (d.type === 'user') {
    fins.push(...notifications(texteDe(message?.content)).map((n) => n.appel))
    if (Array.isArray(message?.content))
      for (const c of message.content as Ligne[]) {
        if (c?.type !== 'tool_result') continue
        const l = etat.lances.get(String(c.tool_use_id ?? ''))
        if (!l) continue
        const r = (d.toolUseResult ?? {}) as Ligne
        // Lancé en fond : le résultat dit seulement qu'il est parti.
        if (r.isAsync === true || r.status === 'async_launched') {
          if (typeof r.agentId === 'string') l.agent = r.agentId
        } else l.fini = true
      }
  }
  for (const appel of fins) {
    const l = etat.lances.get(appel)
    if (l) l.fini = true
  }
}

/** Le nombre de sous-agents encore au travail. */
export const sousAgentsActifs = (etat: EtatFil): number =>
  [...etat.lances.values()].filter((l) => !l.fini).length
