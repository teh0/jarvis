import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  watch as watchFs,
  type FSWatcher,
} from 'node:fs'
import { join } from 'node:path'


/**
 * Le draft d'un ticket est un FICHIER, pas une ligne de base ni un état de
 * l'interface. C'est ce qui permet à l'agent de l'écrire avec `Write` et `Edit`
 * — ses outils native — pendant que l'atelier le regarde changer. Aucun
 * protocole, aucun server MCP, une seule vérité.
 */
let root = ''

export function init(dossier: string): void {
  root = join(dossier, 'tickets')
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

export const write = (id: string, text: string): void => {
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(pathOf(id), text, 'utf8')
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
 * Les réglages passés à la session : elle ne peut écrire que le draft.
 * La règle de refus tient même avec --dangerously-skip-permissions — vérifié le
 * 2026-10-07 — donc on peut supprimer toutes les demandes de permission sans
 * openPanel le dépôt à l'écriture.
 */
export function settingsFile(id: string): string {
  const path = join(folderOf(id), 'settingsFile.json')
  writeFileSync(
    path,
    // Une seule règle : pour les fichiers, Claude Code ne regarde que
    // « Edit(chemin) », et elle couvre déjà Write et NotebookEdit. Les deux
    // autres ne servaient à rien et il le disait à chaque lancement.
    JSON.stringify({ permissions: { deny: ['Edit(./**)'] } }),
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
export function mcpConfig(id: string, repo: string): string {
  const own = join(repo, '.mcp.json')
  if (existsSync(own)) return own
  const fallback = join(folderOf(id), 'empty.mcp.json')
  mkdirSync(folderOf(id), { recursive: true })
  writeFileSync(fallback, JSON.stringify({ mcpServers: {} }), 'utf8')
  return fallback
}

/**
 * Le témoin de fin, écrit par l'agent lui-même dans le dossier du brouillon.
 *
 * On ne peut pas déduire la fin de la présence des sections : l'agent pose
 * souvent ses titres d'abord et les complète ensuite. Et on ne peut pas lire une
 * phrase dans un terminal. Il déclare donc par un fait — un fichier — comme il
 * écrit déjà le ticket. L'atelier vérifie quand même que les sections y sont :
 * une déclaration ne promeut pas un ticket vide.
 */
export const statePath = (id: string, phase: string): string =>
  join(folderOf(id), `etat-${phase}.txt`)

export function readState(id: string, phase: string): string {
  try {
    return readFileSync(statePath(id, phase), 'utf8').trim()
  } catch {
    return ''
  }
}

/** Le plan d'un ticket : des étapes ordonnées, écrites par la phase de plan. */
export const planPath = (id: string): string => join(folderOf(id), 'plan.md')

export const readPlan = (id: string): string => {
  try {
    return readFileSync(planPath(id), 'utf8')
  } catch {
    return ''
  }
}

/** Efface le dossier d'un brouillon — appelé quand son ticket est supprimé. */
export function remove(id: string): void {
  try {
    rmSync(folderOf(id), { recursive: true, force: true })
  } catch {
    /* déjà parti */
  }
}
