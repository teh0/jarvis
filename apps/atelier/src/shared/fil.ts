/**
 * Ce qui se passe dans une session, lu dans sa transcription : qui travaille,
 * et sur quoi. C'est ce que range la vue lisible d'une session, et c'est aussi ce qui dit
 * combien de sous-agents travaillent encore (l'état de gestion en dépend).
 *
 * Claude Code écrit un événement par ligne (JSONL). On n'en dépend pas : on le
 * LIT, et tout ce qu'on ne reconnaît pas est ignoré. Rien ici ne connaît un
 * workflow — c'est Claude Code qui lance les sous-agents, quel que soit le
 * workflow qui le lui demande (décisions 010 et 011). La fiche peut seulement
 * ENRICHIR le fil, par des repères facultatifs.
 *
 * Lu sur Claude Code 2.1.287 (transcriptions réelles, 2026-10-10) :
 * - un sous-agent part par un appel d'outil `Agent` (anciennement `Task`) ;
 * - lancé en fond, son résultat arrive tout de suite (`toolUseResult.isAsync`,
 *   avec son `agentId`), et sa fin arrive plus tard en `<task-notification>`,
 *   d'abord en `queue-operation` puis en message de l'utilisateur ; elle porte
 *   sa durée et ses jetons ;
 * - lancé au premier plan, sa fin est le résultat de l'outil lui-même ;
 * - sa transcription est à part : `<session>/subagents/agent-<agentId>.jsonl`,
 *   avec un `.meta.json` qui nomme l'appel qui l'a lancé (`toolUseId`). Ses
 *   lignes portent `isSidechain` et `agentId` ;
 * - au redémarrage d'une session (hook `SessionStart`), les sous-agents d'avant
 *   sont morts avec l'ancien processus, sans notification.
 */

import { countDistinct, stripCodeBlocks } from './progression.js'

/** Un repère de la fiche : une ligne qui correspond à `motif` devient un événement. */
export type Marker = { pattern: string; label: string }

/**
 * Un document du workflow, d'après la fiche (le plan, la spec…) : un chemin
 * écrit qui correspond à `motif` (un `*` par segment) devient un événement
 * `document`. `compter`, facultatif, compte ses tâches dans ce qui est écrit
 * (le groupe 1, valeurs distinctes, hors blocs de code).
 */
export type WorkflowDocument = { pattern: string; label: string; countPattern?: string }

export type EventKind =
  | 'skill'
  | 'lance'
  | 'fini'
  | 'bash'
  | 'ecrit'
  | 'commit'
  | 'question'
  | 'texte'
  | 'repere'
  /** la réponse à une question, quand la transcription la porte */
  | 'reponse'
  /** le résultat d'une commande de test (`ok` : aucun échec visible) */
  | 'test'
  /** un document de la fiche écrit (spec, plan…) */
  | 'document'
  /** la démo : son plan de vérification (`n` = 0, `etapes`), puis chaque étape rapportée */
  | 'verification'

/** Une ligne du fil. */
export type ThreadEvent = {
  /** horodatage ISO, celui de la transcription */
  at: string
  /** `main` pour la session, `implement·1` pour un sous-agent */
  agent: string
  kind: EventKind
  text: string
  /** le libellé du repère ou du document */
  label?: string
  /** l'appel d'outil : celui qui lance un sous-agent, ou qui pose une question */
  callId?: string
  /** un sous-agent lancé : sa sorte, son modèle, sa tâche */
  agentType?: string
  model?: string
  description?: string
  /** un sous-agent fini : sa durée (ms), ses jetons, et son issue s'il n'a pas fini normalement */
  duration?: number | null
  tokens?: number | null
  status?: string
  /** un commit : son hash court */
  hash?: string
  /** une commande de test : aucun échec visible dans sa sortie */
  ok?: boolean
  /** une étape de démo : son numéro (0 pour le plan) ; son issue est dans `statut` */
  n?: number
  /** le plan de vérification : son nombre d'étapes */
  stepCount?: number
  /** un document : son chemin, et ses tâches quand la fiche sait les compter */
  path?: string
  taskCount?: number
}

/** Un sous-agent lancé, repéré par l'identifiant de l'appel qui l'a lancé. */
export type LaunchedAgent = {
  /** l'identifiant de l'appel d'outil `Agent` */
  callId: string
  /** l'identifiant que Claude Code lui donne (`agentId`), connu au lancement en fond */
  agent: string | null
  /** son nom dans le fil */
  name: string
  finished: boolean
}

/** L'état de lecture d'une session, qui avance ligne après ligne. */
export type ThreadState = {
  launched: Map<string, LaunchedAgent>
  /** le nom d'un sous-agent, par `agentId` */
  names: Map<string, string>
  /** combien de sous-agents de chaque sorte, pour les numéroter */
  counts: Map<string, number>
  /** les commandes Bash en cours, par appel, pour lire leur sortie */
  bash: Map<string, string>
  /** les repères déjà montrés : une ligne réécrite ne revient pas */
  seen: Set<string>
  /** la racine des chemins écrits (le dossier de travail) */
  root: string
  /** la session où celle-ci continue après un compactage (`continued-in`) */
  continuedIn: string | null
  /** les questions posées, par appel, pour reconnaître leur réponse */
  questions: Set<string>
  /** les documents de la fiche à reconnaître dans ce qui s'écrit */
  documents: WorkflowDocument[]
}

export const newThreadState = (root = ''): ThreadState => ({
  launched: new Map(),
  names: new Map(),
  counts: new Map(),
  bash: new Map(),
  seen: new Set(),
  root: root,
  continuedIn: null,
  questions: new Set(),
  documents: [],
})

/** Les outils par lesquels une session lance un sous-agent. */
const AGENT_TOOLS = new Set(['Agent', 'Task'])
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
/** Des sortes de sous-agent qui ne disent rien de ce qu'il fait. */
const GENERIC_AGENT_TYPES = new Set(['', 'general-purpose', 'claude', 'agent', 'task'])

type JsonLine = Record<string, unknown>

const truncate = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const firstLine = (s: string): string => s.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** Le texte d'un contenu de message : une chaîne, ou des parts `text`. */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((c) => (c && typeof c === 'object' && (c as JsonLine).type === 'text' ? String((c as JsonLine).text ?? '') : ''))
    .join('\n')
}

/** Une balise d'une notification de tâche : `<status>completed</status>`. */
const tag = (text: string, name: string): string | null =>
  new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(text)?.[1]?.trim() ?? null

type Notification = { callId: string; status: string; duration: number | null; tokens: number | null }

/** Les notifications de fin de tâche que porte un texte. */
export function notifications(text: string): Notification[] {
  if (!text.includes('<task-notification>')) return []
  return [...text.matchAll(/<task-notification>([\s\S]*?)<\/task-notification>/g)].map((m) => {
    const n = (name: string): number | null => {
      const v = Number(tag(m[1], name))
      return Number.isFinite(v) && tag(m[1], name) !== null ? v : null
    }
    return {
      callId: tag(m[1], 'tool-use-id') ?? '',
      status: tag(m[1], 'status') ?? '',
      duration: n('duration_ms'),
      tokens: n('subagent_tokens') ?? n('total_tokens'),
    }
  })
}

/** « 53 s · 42 k jetons » */
function formatUsage(duration: number | null, tokens: number | null): string {
  const parts: string[] = []
  if (duration !== null)
    parts.push(duration >= 60_000 ? `${Math.round(duration / 60_000)} min` : `${Math.max(1, Math.round(duration / 1000))} s`)
  if (tokens !== null) parts.push(tokens >= 1000 ? `${Math.round(tokens / 1000)} k jetons` : `${tokens} jetons`)
  return parts.join(' · ')
}

/**
 * Le nom d'un sous-agent : sa sorte et un numéro (`reviewer·1`), ou le premier
 * mot de sa description quand la sorte ne dit rien (`general-purpose` →
 * « Implement Task 1 » → `implement·1`).
 */
export function nameSubagent(state: ThreadState, agentType: string, description: string): string {
  const clean = (s: string): string =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9-]+/g, '')
      .slice(0, 16)
  const base = GENERIC_AGENT_TYPES.has(agentType.toLowerCase())
    ? clean(description.split(/\s+/)[0] ?? '') || 'agent'
    : clean(agentType.split(':').pop() ?? agentType) || 'agent'
  const n = (state.counts.get(base) ?? 0) + 1
  state.counts.set(base, n)
  return `${base}·${n}`
}

/**
 * Relie un sous-agent à l'appel qui l'a lancé, d'après son `.meta.json`. Utile
 * quand sa transcription arrive avant le résultat de l'appel (un sous-agent au
 * premier plan ne rend son `agentId` qu'à la fin).
 */
export function linkSubagent(state: ThreadState, agentId: string, callId: string): void {
  const l = state.launched.get(callId)
  if (!l) return
  l.agent = agentId
  state.names.set(agentId, l.name)
}

/** Un chemin, relatif au dossier de travail quand il est dedans. */
function relativePath(path: string, roots: string[]): string {
  for (const r of roots) if (r && path.startsWith(`${r.replace(/\/$/, '')}/`)) return path.slice(r.replace(/\/$/, '').length + 1)
  return path
}

/** Le hash d'un commit dans la sortie d'une commande qui en fait un. */
export function commitOf(command: string, output: string): { hash: string; subject: string } | null {
  if (!/\bgit\b[^\n]*\bcommit\b/.test(command)) return null
  // « [ma-branche a6e2b4d] le sujet » : la sortie habituelle de git commit.
  const m = /^\[[^\]\n]*?\s([0-9a-f]{7,40})\]\s*(.*)$/m.exec(output)
  if (m) return { hash: m[1].slice(0, 8), subject: m[2].trim() }
  // `git commit -q … && git rev-parse --short HEAD` : un hash seul sur sa ligne.
  const bare = /^([0-9a-f]{7,40})$/m.exec(output)
  return bare ? { hash: bare[1].slice(0, 8), subject: '' } : null
}

/** Les repères que portent des lignes, chacun une seule fois. */
function findMarkers(state: ThreadState, text: string, markers: Marker[], ev: Omit<ThreadEvent, 'kind' | 'text'>): ThreadEvent[] {
  if (markers.length === 0 || !text) return []
  const out: ThreadEvent[] = []
  const patterns = markers.flatMap((r) => {
    try {
      return [{ re: new RegExp(r.pattern), label: r.label }]
    } catch {
      return []
    }
  })
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line || state.seen.has(line)) continue
    const r = patterns.find((m) => m.re.test(line))
    if (!r) continue
    state.seen.add(line)
    out.push({ ...ev, kind: 'repere', text: truncate(line, 200), label: r.label })
  }
  return out
}

/** La fin d'un sous-agent, une seule fois. `statut` vide : fini normalement. */
function finish(
  state: ThreadState,
  callId: string,
  at: string,
  status: string,
  duration: number | null = null,
  tokens: number | null = null,
): ThreadEvent[] {
  const l = state.launched.get(callId)
  if (!l || l.finished) return []
  l.finished = true
  const detail = [status, formatUsage(duration, tokens)].filter(Boolean).join(' · ')
  return [
    {
      at: at,
      agent: l.name,
      kind: 'fini',
      text: detail ? `fini — ${detail}` : 'fini',
      callId: callId,
      duration: duration,
      tokens: tokens,
      ...(status ? { status: status } : {}),
    },
  ]
}

/** Un motif de la fiche (`docs/specs/*.md`) en expression régulière, ancrée sur la fin du chemin. */
function pathPattern(pattern: string): RegExp {
  const body = pattern
    .replace(/^\.\//, '')
    .split('/')
    .map((seg) => seg.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))
    .join('/')
  return new RegExp(`(^|/)${body}$`)
}

/** Le document de la fiche qu'est un chemin écrit, s'il en est un. */
function documentOf(state: ThreadState, path: string, written: string, ev: Omit<ThreadEvent, 'kind' | 'text'>): ThreadEvent[] {
  const clean = path.replace(/^(\.\.?\/)+/, '')
  const d = state.documents.find((x) => pathPattern(x.pattern).test(clean))
  if (!d) return []
  let taskCount: number | undefined
  if (d.countPattern && written)
    try {
      taskCount = countDistinct(stripCodeBlocks(written), d.countPattern) || undefined
    } catch {
      /* un motif faux ne coûte que le compte */
    }
  return [{ ...ev, kind: 'document', text: clean, label: d.label, path: clean, ...(taskCount ? { taskCount: taskCount } : {}) }]
}

/**
 * Les fichiers qu'une commande écrit par redirection (`cat > docs/plan.md <<EOF`).
 * Un chemin qui passe par une variable ou vers `/dev` ne se lit pas : ignoré.
 */
export function redirections(command: string): string[] {
  const out: string[] = []
  for (const m of command.matchAll(/(?:^|[\s;&|(])(?:\d?>>?|&>)\s*(['"]?)([^\s'";&|<>()]+)\1/g)) {
    const c = m[2]
    if (c.includes('$') || c.startsWith('/dev/') || c.startsWith('&')) continue
    out.push(c)
  }
  return out
}

/** Une sortie de test sans échec visible. Un « 0 failed » n'en est pas un. */
export function testOk(output: string, isError: boolean): boolean {
  if (isError) return false
  const t = output.replace(/\b0\s+(failed|failures?|errors?|failing)\b/gi, '')
  return !/\bfail(s|ed|ing|ures?)?\b|\berrors?\b|✗|✘|\s-[1-9]\d*:/i.test(t)
}

/** La réponse que porte le résultat d'une question : ses lignes « Réponse : … », ou les réponses d'AskUserQuestion. */
function answerOf(r: unknown, content: unknown): string {
  const o = (r ?? {}) as JsonLine
  if (o.answers && typeof o.answers === 'object' && !Array.isArray(o.answers))
    return Object.values(o.answers as Record<string, unknown>).map(String).join(' · ')
  const t = textOf(content) || textOf(r)
  const lines = [...t.matchAll(/^\s*R[ée]ponse\s*:\s*(.+)$/gim)].map((m) => m[1].trim())
  return lines.length > 0 ? lines.join(' · ') : firstLine(t)
}

/**
 * Fait avancer l'état d'une ligne de transcription, et rend les événements
 * qu'elle porte. Une ligne illisible est ignorée : une vue incomplète vaut
 * mieux qu'un écran vide.
 */
export function ingestLine(state: ThreadState, raw: string, markers: Marker[] = []): ThreadEvent[] {
  if (raw.trim() === '') return []
  let d: JsonLine
  try {
    d = JSON.parse(raw) as JsonLine
  } catch {
    return []
  }
  const at = String(d.timestamp ?? '')
  const message = d.message as { content?: unknown } | undefined
  const isSubagent = d.isSidechain === true && typeof d.agentId === 'string'
  const agent = isSubagent
    ? (state.names.get(d.agentId as string) ?? `agent·${String(d.agentId).slice(0, 4)}`)
    : 'main'
  const roots = [state.root, String(d.cwd ?? '')]

  if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
    state.continuedIn = d.continuedInSessionId
    return []
  }

  // Un redémarrage : les sous-agents de l'ancien processus sont morts avec lui.
  // Pas un compactage, qui continue dans le même processus.
  const attachment = d.attachment as JsonLine | undefined
  if (
    d.type === 'attachment' &&
    attachment?.hookEvent === 'SessionStart' &&
    !String(attachment.hookName ?? '').endsWith(':compact') &&
    !isSubagent
  ) {
    return [...state.launched.keys()].flatMap((appel) => finish(state, appel, at, 'arrêté avec la session'))
  }

  const out: ThreadEvent[] = []

  if (d.type === 'assistant' && Array.isArray(message?.content)) {
    for (const c of message.content as JsonLine[]) {
      if (c?.type === 'text') {
        const t = String(c.text ?? '')
        const r = findMarkers(state, t, markers, { at: at, agent })
        out.push(...r)
        // Les textes de la session principale seulement : ceux des sous-agents
        // sont leur rapport, qui arrive déjà par la fin du sous-agent.
        const l = firstLine(t)
        if (!isSubagent && l && r.length === 0) out.push({ at: at, agent, kind: 'texte', text: truncate(l, 140) })
        continue
      }
      if (c?.type !== 'tool_use') continue
      const name = String(c.name ?? '')
      const callId = String(c.id ?? '')
      const e = (c.input ?? {}) as JsonLine
      if (AGENT_TOOLS.has(name)) {
        if (!callId || state.launched.has(callId)) continue
        const description = String(e.description ?? '')
        const l: LaunchedAgent = { callId: callId, agent: null, name: nameSubagent(state, String(e.subagent_type ?? ''), description), finished: false }
        state.launched.set(callId, l)
        const model = typeof e.model === 'string' ? e.model : ''
        out.push({
          at: at,
          agent: l.name,
          kind: 'lance',
          text: `lancé${model ? ` (${model})` : ''}${description ? ` — ${truncate(description, 100)}` : ''}`,
          callId: callId,
          agentType: String(e.subagent_type ?? ''),
          model: model,
          description,
        })
      } else if (name === 'Skill') {
        out.push({ at: at, agent, kind: 'skill', text: String(e.skill ?? '') })
      } else if (name === 'Bash') {
        const command = String(e.command ?? '')
        state.bash.set(callId, command)
        // Un `cd <dossier> &&` (ou `;`) en tête ne dit rien de ce que fait la commande.
        const display = firstLine(command).replace(/^cd\s+("[^"]*"|[^\s;&]+)\s*(&&|;)\s*/, '')
        out.push({ at: at, agent, kind: 'bash', text: truncate(display, 100) })
        out.push(...findMarkers(state, command, markers, { at: at, agent }))
        // Un document écrit par redirection : `cat > docs/…/plan.md <<'EOF'`.
        for (const c of redirections(command)) out.push(...documentOf(state, relativePath(c, roots), command, { at: at, agent }))
      } else if (WRITE_TOOLS.has(name)) {
        const path = String(e.file_path ?? e.notebook_path ?? '')
        const written = [
          e.content,
          e.new_string,
          e.new_source,
          ...(Array.isArray(e.edits) ? (e.edits as JsonLine[]).map((x) => x?.new_string) : []),
        ]
          .filter((x) => typeof x === 'string')
          .join('\n')
        if (path) {
          out.push({ at: at, agent, kind: 'ecrit', text: relativePath(path, roots) })
          // Le compte des tâches ne vaut que pour un fichier écrit en entier.
          out.push(...documentOf(state, relativePath(path, roots), name === 'Write' ? written : '', { at: at, agent }))
        }
        out.push(...findMarkers(state, written, markers, { at: at, agent }))
      } else if (name.endsWith('__demo_plan')) {
        const n = Array.isArray(e.etapes) ? e.etapes.length : 0
        out.push({ at: at, agent, kind: 'verification', text: 'Plan de vérification', n: 0, stepCount: n })
      } else if (name.endsWith('__demo_etape')) {
        out.push({
          at: at,
          agent,
          kind: 'verification',
          text: truncate(firstLine(String(e.note ?? '')), 140),
          n: Number(e.n) || 0,
          status: String(e.statut ?? ''),
        })
      } else if (name === 'AskUserQuestion' || name.endsWith('__demander')) {
        const qs = Array.isArray(e.questions) ? (e.questions as JsonLine[]) : []
        const titles = qs.map((q) => String(q?.header || q?.question || '').trim()).filter(Boolean)
        if (callId) state.questions.add(callId)
        out.push({ at: at, agent, kind: 'question', text: truncate(titles.join(' · ') || 'question', 140), callId: callId })
      }
    }
    return out
  }

  if (d.type === 'queue-operation' && d.operation === 'enqueue')
    for (const n of notifications(String(d.content ?? '')))
      out.push(...finish(state, n.callId, at, n.status !== 'completed' ? n.status : '', n.duration, n.tokens))

  if (d.type === 'user') {
    for (const n of notifications(textOf(message?.content)))
      out.push(...finish(state, n.callId, at, n.status !== 'completed' ? n.status : '', n.duration, n.tokens))
    if (Array.isArray(message?.content))
      for (const c of message.content as JsonLine[]) {
        if (c?.type !== 'tool_result') continue
        const callId = String(c.tool_use_id ?? '')
        const r = (d.toolUseResult ?? {}) as JsonLine
        const l = state.launched.get(callId)
        if (l) {
          // Lancé en fond : le résultat dit seulement qu'il est parti.
          if (r.isAsync === true || r.status === 'async_launched') {
            if (typeof r.agentId === 'string') linkSubagent(state, r.agentId, callId)
          } else {
            const duration = typeof r.totalDurationMs === 'number' ? r.totalDurationMs : null
            const tokens = typeof r.totalTokens === 'number' ? r.totalTokens : null
            out.push(...finish(state, callId, at, c.is_error ? 'en erreur' : '', duration, tokens))
          }
          continue
        }
        if (state.questions.has(callId)) {
          state.questions.delete(callId)
          const answer = answerOf(d.toolUseResult, c.content)
          if (answer) out.push({ at: at, agent, kind: 'reponse', text: truncate(answer, 140), callId: callId })
          continue
        }
        const command = state.bash.get(callId)
        if (command !== undefined) {
          state.bash.delete(callId)
          const output = typeof r.stdout === 'string' ? `${r.stdout}\n${String(r.stderr ?? '')}` : textOf(c.content)
          const k = commitOf(command, output)
          if (k)
            out.push({ at: at, agent, kind: 'commit', text: k.subject ? `${k.hash} ${truncate(k.subject, 100)}` : k.hash, hash: k.hash })
          // « Une commande dont le texte contient test » : assez pour un résumé.
          if (/test/i.test(command))
            out.push({ at: at, agent, kind: 'test', text: truncate(firstLine(command), 100), ok: testOk(output, c.is_error === true) })
        }
      }
  }
  return out
}

/** Les événements de lignes de transcription, dans l'ordre. */
export function readEvents(lines: string[], markers: Marker[] = [], state: ThreadState = newThreadState()): ThreadEvent[] {
  return lines.flatMap((l) => ingestLine(state, l, markers))
}

/** Le nombre de sous-agents encore au travail. */
export const activeSubagents = (state: ThreadState): number =>
  [...state.launched.values()].filter((l) => !l.finished).length
