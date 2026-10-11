import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'
import {
  ingestLine,
  linkSubagent,
  newThreadState,
  activeSubagents as activeSubagentsIn,
  type WorkflowDocument,
  type ThreadState,
  type ThreadEvent,
  type Marker,
} from '../shared/fil.js'
import { transcriptPath } from './transcript.js'

/**
 * La lecture d'une session au fil de l'eau : on reprend chaque fichier là où on
 * l'avait laissé. Le tableau demande toutes les secondes et demie ; relire une
 * transcription de plusieurs mégaoctets à chaque fois serait du travail pour
 * rien. La logique, elle, est pure et vit dans `shared/fil.ts`.
 */

/**
 * Les lignes complètes écrites depuis `depuis` (en octets), et où reprendre.
 * Une ligne à moitié écrite reste pour la prochaine fois. Un fichier plus court
 * qu'avant a été réécrit : on repart du début.
 */
export function newLines(p: string, fromOffset: number): { lines: string[]; offset: number; restarted: boolean } {
  let fd: number
  try {
    fd = openSync(p, 'r')
  } catch {
    return { lines: [], offset: fromOffset, restarted: false }
  }
  try {
    const size = fstatSync(fd).size
    const restarted = size < fromOffset
    const start = restarted ? 0 : fromOffset
    if (size === start) return { lines: [], offset: start, restarted: restarted }
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)
    // On coupe sur l'octet du saut de ligne, pas sur la chaîne décodée : un
    // caractère accentué coupé en deux à la fin ne décale rien.
    const end = buf.lastIndexOf(10)
    if (end < 0) return { lines: [], offset: start, restarted: restarted }
    return {
      lines: buf.subarray(0, end).toString('utf8').split('\n'),
      offset: start + end + 1,
      restarted: restarted,
    }
  } finally {
    closeSync(fd)
  }
}

type Tracking = {
  /** change quand le suivi repart de zéro : l'écran jette alors ce qu'il avait */
  generation: string
  state: ThreadState
  /** les sessions de la chaîne (compactages), dans l'ordre */
  sessions: string[]
  /** le chemin de chaque session, une fois trouvé */
  paths: Map<string, string>
  offsets: Map<string, number>
  /** les sous-agents déjà reliés à l'appel qui les a lancés */
  linked: Set<string>
  markers: Marker[]
  /** tout le fil lu jusqu'ici, dans l'ordre de lecture */
  events: ThreadEvent[]
}

const trackings = new Map<string, Tracking>()

/**
 * Les transcriptions des sous-agents d'une session : à côté de la sienne, dans
 * `<session>/subagents/agent-<agentId>.jsonl`, chacune avec un `.meta.json` qui
 * nomme l'appel qui l'a lancée. Vérifié sur Claude Code 2.1.287.
 */
function subagentsOf(path: string): { agentId: string; p: string; meta: string }[] {
  const dir = join(path.replace(/\.jsonl$/, ''), 'subagents')
  try {
    return readdirSync(dir)
      .filter((n) => /^agent-.+\.jsonl$/.test(n))
      .sort()
      .map((n) => ({
        agentId: n.slice(6, -6),
        p: join(dir, n),
        meta: join(dir, n.replace(/\.jsonl$/, '.meta.json')),
      }))
  } catch {
    return []
  }
}

/** Lit ce qui s'est écrit dans un fichier depuis la dernière fois ; faux s'il a été réécrit. */
function advance(s: Tracking, p: string): boolean {
  const r = newLines(p, s.offsets.get(p) ?? 0)
  if (r.restarted) return false
  for (const l of r.lines) s.events.push(...ingestLine(s.state, l, s.markers))
  s.offsets.set(p, r.offset)
  return true
}

/**
 * Le suivi d'une session, mis à jour de ce qui s'est écrit depuis la dernière
 * lecture : la session d'abord, puis ses sous-agents.
 */
/** Ce que la fiche apporte au fil : où est le dossier, quels repères, quels documents. */
export type ThreadSettings = { root?: string; markers?: Marker[]; documents?: WorkflowDocument[] }

export function track(session: string, d: ThreadSettings = {}): Tracking {
  let s = trackings.get(session)
  if (!s) {
    s = {
      generation: `${session}:${Date.now().toString(36)}`,
      state: newThreadState(d.root ?? ''),
      sessions: [session],
      paths: new Map(),
      offsets: new Map(),
      linked: new Set(),
      markers: d.markers ?? [],
      events: [],
    }
    trackings.set(session, s)
  }
  if (d.root) s.state.root = d.root
  if (d.markers) s.markers = d.markers
  if (d.documents) s.state.documents = d.documents
  for (let i = 0; i < s.sessions.length && i < 50; i++) {
    const id = s.sessions[i]
    let p = s.paths.get(id)
    if (!p) {
      const found = transcriptPath(id)
      if (!found) break
      p = found
      s.paths.set(id, p)
    }
    if (!advance(s, p)) {
      // Réécrit : on relit tout, depuis un état neuf.
      trackings.delete(session)
      return track(session, d)
    }
    for (const a of subagentsOf(p)) {
      if (!s.linked.has(a.agentId)) {
        try {
          const m = JSON.parse(readFileSync(a.meta, 'utf8')) as { toolUseId?: string }
          if (m.toolUseId) linkSubagent(s.state, a.agentId, m.toolUseId)
          s.linked.add(a.agentId)
        } catch {
          /* pas encore de méta : on réessaiera, et le résultat de l'appel le reliera */
        }
      }
      advance(s, a.p)
    }
    if (s.state.continuedIn && !s.sessions.includes(s.state.continuedIn)) s.sessions.push(s.state.continuedIn)
  }
  return s
}

/** Le nombre de sous-agents qui travaillent encore pour une session. */
export const activeSubagents = (session: string, d: ThreadSettings = {}): number =>
  activeSubagentsIn(track(session, d).state)

/**
 * Le fil d'une session à partir du rang `depuis`. `generation` change quand le
 * suivi repart de zéro : l'écran repart alors de zéro lui aussi.
 */
export function readThread(
  session: string,
  from: number,
  d: ThreadSettings = {},
): { generation: string; total: number; events: ThreadEvent[] } {
  const s = track(session, d)
  return { generation: s.generation, total: s.events.length, events: s.events.slice(from) }
}
