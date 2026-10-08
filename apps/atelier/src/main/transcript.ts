import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * La conversation d'une session, lue dans sa transcription.
 *
 * Claude Code écrit un événement par ligne, en JSONL. On n'y touche pas : on le
 * LIT, et c'est tout l'intérêt — le terminal montre ce qui s'affiche, ceci montre
 * ce qui s'est dit. Deux vues de la même chose, dont une seule se résume.
 *
 * Ce format ne nous appartient pas et peut changer d'une version à l'autre. Tout
 * ce qu'on ne reconnaît pas est donc IGNORÉ plutôt que d'interrompre la lecture :
 * une vue incomplète vaut mieux qu'un écran vide.
 */
export type { Tour } from '../shared/entities.js'
import type { Tour } from '../shared/entities.js'

/** Le fichier d'une session, où qu'il soit rangé. */
function fichier(session: string): string | null {
  const racine = join(homedir(), '.claude', 'projects')
  try {
    for (const d of readdirSync(racine)) {
      const p = join(racine, d, `${session}.jsonl`)
      if (existsSync(p)) return p
    }
  } catch {
    /* pas de dossier de projets */
  }
  return null
}

/** Le premier argument qui dit de QUOI parle un appel d'outil. */
function sujet(nom: string, entree: Record<string, unknown>): string {
  const court = (v: unknown): string => {
    const s = String(v ?? '').replace(/\s+/g, ' ').trim()
    return s.length > 120 ? `${s.slice(0, 117)}…` : s
  }
  for (const cle of ['file_path', 'path', 'pattern', 'command', 'url', 'prompt', 'description', 'skill']) {
    if (entree[cle] !== undefined) {
      const v = court(entree[cle])
      // Un chemin se lit par sa fin : c'est le fichier qui compte, pas l'arbre.
      return cle === 'file_path' || cle === 'path' ? (v.split('/').pop() ?? v) : v
    }
  }
  if (nom === 'demander' && Array.isArray(entree.questions)) {
    return `${entree.questions.length} question${entree.questions.length > 1 ? 's' : ''}`
  }
  return ''
}

/** Ce que l'outil a fait, en français et en une ligne. */
const VERBES: Record<string, string> = {
  Read: 'a lu',
  Write: 'a écrit',
  Edit: 'a modifié',
  Grep: 'a cherché',
  Glob: 'a listé',
  Bash: 'a lancé',
  Task: 'a délégué à un sous-agent',
  Agent: 'a délégué à un sous-agent',
  Skill: 'a invoqué la skill',
  WebFetch: 'a consulté',
  AskUserQuestion: 'a posé une question',
}

export function conversation(session: string): Tour[] {
  const p = fichier(session)
  if (!p) return []
  let brut = ''
  try {
    brut = readFileSync(p, 'utf8')
  } catch {
    return []
  }

  const tours: Tour[] = []
  for (const ligne of brut.split('\n')) {
    if (ligne.trim() === '') continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(ligne)
    } catch {
      continue
    }
    const type = d.type
    if (type !== 'user' && type !== 'assistant') continue
    // Un sous-agent a sa propre conversation : on ne mélange pas la sienne.
    if (d.isSidechain === true) continue

    const quand = String(d.timestamp ?? '')
    const message = d.message as { content?: unknown } | undefined
    const contenu = message?.content
    if (typeof contenu === 'string') {
      if (contenu.trim() !== '') tours.push({ quoi: 'humain', texte: contenu, quand })
      continue
    }
    if (!Array.isArray(contenu)) continue

    for (const b of contenu as Record<string, unknown>[]) {
      if (b.type === 'text' && String(b.text ?? '').trim() !== '') {
        tours.push({
          quoi: type === 'user' ? 'humain' : 'agent',
          texte: String(b.text),
          quand,
        })
      } else if (b.type === 'tool_use') {
        const nom = String(b.name ?? '')
        const court = nom.startsWith('mcp__') ? (nom.split('__').pop() ?? nom) : nom
        const quoi = sujet(nom, (b.input ?? {}) as Record<string, unknown>)
        tours.push({
          quoi: 'outil',
          nom: court,
          resume: `${VERBES[nom] ?? `a utilisé ${court}`}${quoi ? ` ${quoi}` : ''}`,
          quand,
        })
      }
      // Les blocs « thinking », « image » et « tool_result » ne sont pas rendus :
      // le premier n'est pas de la conversation, les deux autres sont du détail
      // que le terminal montre déjà.
    }
  }
  return tours
}

/** Quand la transcription a changé pour la dernière fois, pour ne pas relire pour rien. */
export function touche(session: string): number {
  const p = fichier(session)
  if (!p) return 0
  try {
    return statSync(p).mtimeMs
  } catch {
    return 0
  }
}
