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

/**
 * Un texte d'humain tel qu'il est RÉELLEMENT arrivé.
 *
 * Claude Code enveloppe beaucoup de choses dans le message de l'utilisateur :
 * le nom d'une commande et ses arguments, la sortie d'une commande locale, les
 * rappels système. Rien de tout ça n'a été tapé par quelqu'un, et le laisser
 * passer donnait une conversation où l'humain semblait parler en XML.
 */
function parole(texte: string): string {
  return texte
    .replace(/<command-message>[\s\S]*?<\/command-message>/g, '')
    .replace(/<command-args>([\s\S]*?)<\/command-args>/g, '$1')
    .replace(/<command-name>([\s\S]*?)<\/command-name>/g, '$1')
    .replace(/<local-command-stdout>[\s\S]*?<\/local-command-stdout>/g, '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .trim()
}

/** Le texte d'un résultat d'outil, quelle que soit la forme qu'il a prise. */
function rendu(contenu: unknown): string {
  if (typeof contenu === 'string') return contenu
  if (!Array.isArray(contenu)) return ''
  return (contenu as Record<string, unknown>[])
    .filter((b) => b.type === 'text')
    .map((b) => String(b.text ?? ''))
    .join('\n')
}

/**
 * Notre réponse à une question, telle qu'elle revient dans la transcription.
 *
 * Elle voyage dans le motif d'un REFUS, parce que c'est le seul canal qu'un hook
 * ait pour reparler à l'agent. Dans le terminal elle s'affiche donc en rouge. Ici
 * on la rend à ce qu'elle est : une phrase de l'utilisateur.
 */
const REPONSE = /^(?:\[Request interrupted[^\]]*\]\s*)?R[ée]ponse de l'utilisateur[^:]*:\s*/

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

  /* Les résultats d'abord, rangés par appel : un outil n'a d'intérêt que si on
     peut voir ce qu'il a rendu, et le résultat arrive APRÈS dans le fichier. */
  const resultats = new Map<string, { texte: string; echec: boolean }>()
  for (const ligne of brut.split('\n')) {
    if (ligne.trim() === '') continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(ligne)
    } catch {
      continue
    }
    const c = (d.message as { content?: unknown } | undefined)?.content
    if (!Array.isArray(c)) continue
    for (const b of c as Record<string, unknown>[]) {
      if (b.type !== 'tool_result') continue
      resultats.set(String(b.tool_use_id ?? ''), {
        texte: rendu(b.content),
        echec: b.is_error === true,
      })
    }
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
      const dit = parole(contenu)
      if (dit !== '') tours.push({ quoi: 'humain', texte: dit, quand })
      continue
    }
    if (!Array.isArray(contenu)) continue

    for (const b of contenu as Record<string, unknown>[]) {
      if (b.type === 'text') {
        const dit = type === 'user' ? parole(String(b.text ?? '')) : String(b.text ?? '')
        if (dit.trim() !== '') tours.push({ quoi: type === 'user' ? 'humain' : 'agent', texte: dit, quand })
      } else if (b.type === 'thinking') {
        const pensee = String(b.thinking ?? '').trim()
        if (pensee !== '') tours.push({ quoi: 'pensee', texte: pensee, quand })
      } else if (b.type === 'tool_use') {
        const nom = String(b.name ?? '')
        const court = nom.startsWith('mcp__') ? (nom.split('__').pop() ?? nom) : nom
        const quoi = sujet(nom, (b.input ?? {}) as Record<string, unknown>)
        const r = resultats.get(String(b.id ?? ''))
        /* Une question posée par l'atelier n'est pas un appel d'outil à afficher
           comme tel : ce qui compte, c'est la réponse qu'on a donnée. On la sort
           de son enveloppe de refus et on la rend à l'humain. */
        const reponse = r && REPONSE.test(r.texte) ? r.texte.replace(REPONSE, '').trim() : ''
        tours.push({
          quoi: 'outil',
          nom: court,
          resume: `${VERBES[nom] ?? `a utilisé ${court}`}${quoi ? ` ${quoi}` : ''}`,
          // Une sortie de commande peut peser des mégaoctets, et elle traverse
          // l'IPC toutes les secondes et demie. On en garde de quoi vérifier ;
          // qui veut tout voir a le terminal à côté.
          detail: reponse ? '' : (r?.texte ?? '').slice(0, 4000),
          echec: reponse ? false : (r?.echec ?? false),
          quand,
        })
        if (reponse) tours.push({ quoi: 'humain', texte: reponse, quand })
      }
      // Les blocs « image » et « tool_result » ne sont pas rendus ici : le
      // premier est du détail que le terminal montre déjà, le second a été
      // rattaché plus haut à l'appel dont il est la réponse.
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
