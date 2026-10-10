import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'
import {
  avaler,
  lier,
  nouvelEtat,
  sousAgentsActifs,
  type DocumentFiche,
  type EtatFil,
  type Evenement,
  type Repere,
} from '../shared/fil.js'
import { fichier } from './transcript.js'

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
export function lignesNouvelles(p: string, depuis: number): { lignes: string[]; offset: number; reprise: boolean } {
  let fd: number
  try {
    fd = openSync(p, 'r')
  } catch {
    return { lignes: [], offset: depuis, reprise: false }
  }
  try {
    const taille = fstatSync(fd).size
    const reprise = taille < depuis
    const debut = reprise ? 0 : depuis
    if (taille === debut) return { lignes: [], offset: debut, reprise }
    const buf = Buffer.alloc(taille - debut)
    readSync(fd, buf, 0, buf.length, debut)
    // On coupe sur l'octet du saut de ligne, pas sur la chaîne décodée : un
    // caractère accentué coupé en deux à la fin ne décale rien.
    const fin = buf.lastIndexOf(10)
    if (fin < 0) return { lignes: [], offset: debut, reprise }
    return {
      lignes: buf.subarray(0, fin).toString('utf8').split('\n'),
      offset: debut + fin + 1,
      reprise,
    }
  } finally {
    closeSync(fd)
  }
}

type Suivi = {
  /** change quand le suivi repart de zéro : l'écran jette alors ce qu'il avait */
  generation: string
  etat: EtatFil
  /** les sessions de la chaîne (compactages), dans l'ordre */
  sessions: string[]
  /** le chemin de chaque session, une fois trouvé */
  chemins: Map<string, string>
  offsets: Map<string, number>
  /** les sous-agents déjà reliés à l'appel qui les a lancés */
  relies: Set<string>
  reperes: Repere[]
  /** tout le fil lu jusqu'ici, dans l'ordre de lecture */
  evenements: Evenement[]
}

const suivis = new Map<string, Suivi>()

/**
 * Les transcriptions des sous-agents d'une session : à côté de la sienne, dans
 * `<session>/subagents/agent-<agentId>.jsonl`, chacune avec un `.meta.json` qui
 * nomme l'appel qui l'a lancée. Vérifié sur Claude Code 2.1.287.
 */
function sousAgentsDe(chemin: string): { agentId: string; p: string; meta: string }[] {
  const dossier = join(chemin.replace(/\.jsonl$/, ''), 'subagents')
  try {
    return readdirSync(dossier)
      .filter((n) => /^agent-.+\.jsonl$/.test(n))
      .sort()
      .map((n) => ({
        agentId: n.slice(6, -6),
        p: join(dossier, n),
        meta: join(dossier, n.replace(/\.jsonl$/, '.meta.json')),
      }))
  } catch {
    return []
  }
}

/** Lit ce qui s'est écrit dans un fichier depuis la dernière fois ; faux s'il a été réécrit. */
function avancer(s: Suivi, p: string): boolean {
  const r = lignesNouvelles(p, s.offsets.get(p) ?? 0)
  if (r.reprise) return false
  for (const l of r.lignes) s.evenements.push(...avaler(s.etat, l, s.reperes))
  s.offsets.set(p, r.offset)
  return true
}

/**
 * Le suivi d'une session, mis à jour de ce qui s'est écrit depuis la dernière
 * lecture : la session d'abord, puis ses sous-agents.
 */
/** Ce que la fiche apporte au fil : où est le dossier, quels repères, quels documents. */
export type Reglages = { racine?: string; reperes?: Repere[]; documents?: DocumentFiche[] }

export function suivre(session: string, d: Reglages = {}): Suivi {
  let s = suivis.get(session)
  if (!s) {
    s = {
      generation: `${session}:${Date.now().toString(36)}`,
      etat: nouvelEtat(d.racine ?? ''),
      sessions: [session],
      chemins: new Map(),
      offsets: new Map(),
      relies: new Set(),
      reperes: d.reperes ?? [],
      evenements: [],
    }
    suivis.set(session, s)
  }
  if (d.racine) s.etat.racine = d.racine
  if (d.reperes) s.reperes = d.reperes
  if (d.documents) s.etat.documents = d.documents
  for (let i = 0; i < s.sessions.length && i < 50; i++) {
    const id = s.sessions[i]
    let p = s.chemins.get(id)
    if (!p) {
      const trouve = fichier(id)
      if (!trouve) break
      p = trouve
      s.chemins.set(id, p)
    }
    if (!avancer(s, p)) {
      // Réécrit : on relit tout, depuis un état neuf.
      suivis.delete(session)
      return suivre(session, d)
    }
    for (const a of sousAgentsDe(p)) {
      if (!s.relies.has(a.agentId)) {
        try {
          const m = JSON.parse(readFileSync(a.meta, 'utf8')) as { toolUseId?: string }
          if (m.toolUseId) lier(s.etat, a.agentId, m.toolUseId)
          s.relies.add(a.agentId)
        } catch {
          /* pas encore de méta : on réessaiera, et le résultat de l'appel le reliera */
        }
      }
      avancer(s, a.p)
    }
    if (s.etat.suite && !s.sessions.includes(s.etat.suite)) s.sessions.push(s.etat.suite)
  }
  return s
}

/** Le nombre de sous-agents qui travaillent encore pour une session. */
export const sousAgents = (session: string, d: Reglages = {}): number =>
  sousAgentsActifs(suivre(session, d).etat)

/**
 * Le fil d'une session à partir du rang `depuis`. `generation` change quand le
 * suivi repart de zéro : l'écran repart alors de zéro lui aussi.
 */
export function lireFil(
  session: string,
  depuis: number,
  d: Reglages = {},
): { generation: string; total: number; evenements: Evenement[] } {
  const s = suivre(session, d)
  return { generation: s.generation, total: s.evenements.length, evenements: s.evenements.slice(depuis) }
}
