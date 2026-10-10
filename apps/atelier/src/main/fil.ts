import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { avaler, nouvelEtat, sousAgentsActifs, type EtatFil } from '../shared/fil.js'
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
  etat: EtatFil
  /** les sessions de la chaîne (compactages), dans l'ordre */
  sessions: string[]
  /** le chemin de chaque session, une fois trouvé */
  chemins: Map<string, string>
  offsets: Map<string, number>
}

const suivis = new Map<string, Suivi>()

/** L'état d'une session, mis à jour de ce qui s'est écrit depuis la dernière lecture. */
export function suivre(session: string): EtatFil {
  let s = suivis.get(session)
  if (!s) {
    s = { etat: nouvelEtat(), sessions: [session], chemins: new Map(), offsets: new Map() }
    suivis.set(session, s)
  }
  for (let i = 0; i < s.sessions.length && i < 50; i++) {
    const id = s.sessions[i]
    let p = s.chemins.get(id)
    if (!p) {
      const trouve = fichier(id)
      if (!trouve) break
      p = trouve
      s.chemins.set(id, p)
    }
    const r = lignesNouvelles(p, s.offsets.get(p) ?? 0)
    if (r.reprise) {
      // Réécrit : on relit tout, depuis un état neuf.
      suivis.delete(session)
      return suivre(session)
    }
    for (const l of r.lignes) avaler(s.etat, l)
    s.offsets.set(p, r.offset)
    if (s.etat.suite && !s.sessions.includes(s.etat.suite)) s.sessions.push(s.etat.suite)
  }
  return s.etat
}

/** Le nombre de sous-agents qui travaillent encore pour une session. */
export const sousAgents = (session: string): number => sousAgentsActifs(suivre(session))
