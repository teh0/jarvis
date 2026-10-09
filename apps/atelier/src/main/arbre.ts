import { readdirSync, readFileSync, existsSync, statSync, openSync, readSync, closeSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { chaine, fichier } from './transcript.js'
import type { Agent, Geste } from '../shared/entities.js'

/**
 * Qui travaille, et à quoi — en direct.
 *
 * Le panneau d'usage dit ce qui a été consommé ; celui-ci dit ce qui se passe
 * MAINTENANT : la session mère, les sous-agents qu'elle a lancés, et le geste
 * que chacun est en train de faire.
 *
 * L'arbre n'est pas deviné, il est ÉCRIT. Claude Code range chaque sous-agent
 * dans son propre fichier, sous `<session>/subagents/`, avec un `.meta.json`
 * qui porte le `toolUseId` de l'appel qui l'a lancé. On rattache donc chaque
 * agent au nœud qui porte cet appel — et ça marche à n'importe quel étage,
 * puisqu'un sous-agent qui délègue écrit ses appels dans SON fichier.
 *
 * On a d'abord cherché les lignes marquées `isSidechain` dans la transcription
 * du parent, comme la 1.x les écrivait. Elles n'y sont plus : c'est ce qui
 * faisait afficher « 0 sous-agent » quelle que soit la délégation.
 */

/** Ce qu'on retient d'un fichier déjà lu, pour ne pas le relire en entier. */
type Lu = {
  /** Jusqu'où on a lu, à la fin d'une ligne complète. */
  taille: number
  gestes: Geste[]
  appels: Map<string, { quoi: string; type: string; modele: string; quand: string; fin: string }>
  jetons: number
  fenetre: number
  /** Son premier et son dernier tour : c'est ÇA sa durée de vie. */
  premier: string
  dernier: string
  /** Quand son fichier a bougé pour la dernière fois. */
  touche: number
}

/**
 * Le cache des lectures.
 *
 * Un panneau qui se rafraîchit toutes les deux secondes relisait tout le
 * fichier à chaque fois — et une transcription de session longue fait des
 * dizaines de mégaoctets. Une transcription ne se réécrit jamais, elle
 * s'ALLONGE : on garde donc où on en était et on ne lit que la suite.
 */
const vus = new Map<string, Lu>()

/** De QUOI parle un appel d'outil, en quelques mots. */
function sujet(entree: Record<string, unknown>): string {
  const court = (v: unknown): string => {
    const t = String(v ?? '').replace(/\s+/g, ' ').trim()
    return t.length > 80 ? `${t.slice(0, 77)}…` : t
  }
  for (const cle of ['file_path', 'path', 'pattern', 'command', 'url', 'description', 'skill']) {
    if (entree[cle] === undefined) continue
    const v = court(entree[cle])
    return cle === 'file_path' || cle === 'path' ? (v.split('/').pop() ?? v) : v
  }
  return ''
}

/**
 * Les octets ajoutés depuis la dernière lecture, coupés à la dernière ligne
 * complète.
 *
 * Un fichier en cours d'écriture peut nous rendre une demi-ligne : on s'arrête
 * donc au dernier saut de ligne, et la suite arrivera au tour suivant. Sans ça
 * on perdait un geste de temps en temps, sans jamais comprendre pourquoi.
 */
function suite(p: string, depuis: number): { texte: string; jusqua: number } {
  let taille = 0
  try {
    taille = statSync(p).size
  } catch {
    return { texte: '', jusqua: depuis }
  }
  // Un fichier qui a RÉTRÉCI n'est plus celui qu'on lisait : on repart de zéro.
  if (taille < depuis) return { texte: lireTout(p), jusqua: taille }
  if (taille === depuis) return { texte: '', jusqua: depuis }
  const fd = openSync(p, 'r')
  try {
    const tampon = Buffer.allocUnsafe(taille - depuis)
    const n = readSync(fd, tampon, 0, tampon.length, depuis)
    const brut = tampon.subarray(0, n).toString('utf8')
    const coupe = brut.lastIndexOf('\n')
    if (coupe < 0) return { texte: '', jusqua: depuis }
    return { texte: brut.slice(0, coupe + 1), jusqua: depuis + Buffer.byteLength(brut.slice(0, coupe + 1)) }
  } finally {
    closeSync(fd)
  }
}

function lireTout(p: string): string {
  try {
    return readFileSync(p, 'utf8')
  } catch {
    return ''
  }
}

/**
 * Ce qu'un fichier de transcription raconte : les gestes, les délégations, et
 * où en est la fenêtre.
 *
 * Tout ce qu'on ne reconnaît pas est IGNORÉ plutôt que d'interrompre la
 * lecture : le format ne nous appartient pas, et une vue incomplète vaut mieux
 * qu'un panneau vide.
 */
function lire(p: string): Lu {
  const deja = vus.get(p)
  const etat: Lu = deja ?? {
    taille: 0,
    gestes: [],
    appels: new Map(),
    jetons: 0,
    fenetre: 0,
    premier: '',
    dernier: '',
    touche: 0,
  }
  try {
    etat.touche = statSync(p).mtimeMs
  } catch {
    /* parti : on garde la dernière date connue */
  }
  const { texte, jusqua } = suite(p, etat.taille)
  etat.taille = jusqua
  if (texte === '') {
    vus.set(p, etat)
    return etat
  }

  for (const ligne of texte.split('\n')) {
    if (ligne.trim() === '') continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(ligne)
    } catch {
      continue
    }
    const quand = String(d.timestamp ?? '')
    if (quand > etat.dernier) etat.dernier = quand
    if (quand !== '' && (etat.premier === '' || quand < etat.premier)) etat.premier = quand

    const msg = d.message as
      | { usage?: Record<string, number>; model?: string; content?: unknown }
      | undefined
    if (d.type === 'assistant' && msg?.usage) {
      const u = msg.usage
      etat.jetons =
        (u.input_tokens ?? 0) +
        (u.cache_read_input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0)
      etat.fenetre = String(msg.model ?? '').includes('1m') ? 1_000_000 : 200_000
    }

    const c = msg?.content
    if (!Array.isArray(c)) continue
    for (const b of c as Record<string, unknown>[]) {
      // Un appel qui REND : le sous-agent a fini, on le datera là.
      if (b.type === 'tool_result') {
        const id = String(b.tool_use_id ?? '')
        const appel = etat.appels.get(id)
        if (appel && appel.fin === '') appel.fin = quand
        continue
      }
      if (b.type !== 'tool_use') continue
      const nom = String(b.name ?? '')
      const entree = (b.input ?? {}) as Record<string, unknown>

      // Une délégation n'est pas un geste parmi d'autres : c'est une branche.
      if (nom === 'Agent') {
        etat.appels.set(String(b.id ?? ''), {
          quoi: String(entree.description ?? entree.name ?? ''),
          type: String(entree.subagent_type ?? ''),
          modele: String(entree.model ?? ''),
          quand,
          fin: '',
        })
        continue
      }

      const pieces = nom.split('__')
      const mcp = nom.startsWith('mcp__') && pieces.length >= 3
      etat.gestes.push({
        nom: mcp ? pieces.slice(2).join('__') : nom,
        serveur: mcp ? pieces[1] : '',
        quoi: sujet(entree),
        quand,
        skill: nom === 'Skill',
        echec: false,
      })
    }
  }
  vus.set(p, etat)
  return etat
}

/**
 * Un agent, prêt à être rendu : ses derniers gestes d'abord.
 *
 * Sa durée de vie se lit sur SES tours, du premier au dernier, et pas sur
 * l'appel qui l'a lancé. Un agent lancé en tâche de fond rend son appel
 * immédiatement et continue de travailler : l'appel affichait « 0 s » pour une
 * recherche de trois minutes.
 *
 * « Vivant » suit la même logique : son fichier a bougé il y a moins d'une
 * minute. C'est ce qui reste vrai quand l'appel a rendu depuis longtemps.
 */
function noeud(cle: string, type: string, quoi: string, modele: string, etat: Lu): Agent {
  return {
    cle,
    type,
    quoi,
    modele,
    vivant: etat.touche > 0 && Date.now() - etat.touche < 60_000,
    debut: etat.premier,
    duree:
      etat.premier !== '' && etat.dernier !== ''
        ? Date.parse(etat.dernier) - Date.parse(etat.premier)
        : 0,
    jetons: etat.jetons,
    fenetre: etat.fenetre,
    // Les huit derniers, du plus récent au plus ancien : on regarde ce panneau
    // pour savoir où il en est MAINTENANT, pas pour relire son histoire.
    gestes: etat.gestes.slice(-8).reverse(),
    total: etat.gestes.length,
    enfants: [],
  }
}

/**
 * L'arbre d'une session : la mère, et tout ce qu'elle a lancé.
 *
 * `travaille` vient des hooks de Claude Code et pas d'ici : un fichier qui
 * s'allonge ne dit pas si l'agent réfléchit ou s'il attend qu'on réponde.
 */
export function arbre(session: string): Agent | null {
  const fichiers = chaine(session)
  if (fichiers.length === 0) return null

  // La mère, cumulée sur toute sa chaîne : une session compactée continue dans
  // un autre fichier, et ses sous-agents d'avant comptent toujours.
  const mere: Lu = {
    taille: 0,
    gestes: [],
    appels: new Map(),
    jetons: 0,
    fenetre: 0,
    premier: '',
    dernier: '',
    touche: 0,
  }
  for (const p of fichiers) {
    const l = lire(p)
    mere.gestes.push(...l.gestes)
    for (const [k, v] of l.appels) mere.appels.set(k, v)
    if (l.jetons > 0) {
      mere.jetons = l.jetons
      mere.fenetre = l.fenetre
    }
    if (l.dernier > mere.dernier) mere.dernier = l.dernier
    if (l.premier !== '' && (mere.premier === '' || l.premier < mere.premier)) {
      mere.premier = l.premier
    }
    if (l.touche > mere.touche) mere.touche = l.touche
  }

  const racine = noeud('', '', '', '', mere)
  const parCle = new Map<string, Agent>()
  /** Les appels que porte chaque nœud : c'est par là que les enfants s'accrochent. */
  const appelsDe = new Map<Agent, Lu['appels']>([[racine, mere.appels]])

  // Les sous-agents de chaque fichier de la chaîne. Un dossier par session,
  // à côté de son fichier.
  const tous: Agent[] = []
  for (const p of fichiers) {
    const dossier = join(dirname(p), basename(p, '.jsonl'), 'subagents')
    if (!existsSync(dossier)) continue
    let noms: string[] = []
    try {
      noms = readdirSync(dossier).filter((x) => x.endsWith('.meta.json'))
    } catch {
      continue
    }
    for (const nom of noms) {
      let meta: Record<string, unknown>
      try {
        meta = JSON.parse(readFileSync(join(dossier, nom), 'utf8'))
      } catch {
        continue
      }
      const cle = String(meta.toolUseId ?? '')
      if (cle === '') continue
      const sien = join(dossier, nom.replace('.meta.json', '.jsonl'))
      const etat = existsSync(sien)
        ? lire(sien)
        : {
            taille: 0,
            gestes: [],
            appels: new Map(),
            jetons: 0,
            fenetre: 0,
            premier: '',
            dernier: '',
            touche: 0,
          }
      const a = noeud(
        cle,
        String(meta.agentType ?? ''),
        String(meta.description ?? ''),
        String(meta.model ?? ''),
        etat,
      )
      parCle.set(cle, a)
      appelsDe.set(a, etat.appels)
      tous.push(a)
    }
  }

  // Chacun sous le nœud qui l'a lancé. L'appel donne aussi son début, sa fin et
  // ce qu'on lui a demandé — la mère l'a écrit mieux que son méta.
  for (const a of tous) {
    let pere: Agent = racine
    for (const [n, appels] of appelsDe) {
      if (n !== a && appels.has(a.cle)) {
        pere = n
        break
      }
    }
    /* L'appel donne la DEMANDE — la mère l'écrit mieux que le méta — et sert
       de repli pour la date de départ quand le sous-agent n'a pas encore écrit
       sa première ligne. Mais ni sa durée ni son état : voir `noeud`. */
    const appel = appelsDe.get(pere)?.get(a.cle)
    if (appel) {
      if (a.debut === '') a.debut = appel.quand
      if (appel.quoi !== '') a.quoi = appel.quoi
      if (appel.type !== '') a.type = appel.type
    }
    pere.enfants.push(a)
  }

  // Dans l'ordre où ils ont été lancés : c'est l'ordre dans lequel on les a
  // vus partir, donc celui qu'on cherche des yeux.
  const trier = (n: Agent): void => {
    n.enfants.sort((x, y) => (x.debut < y.debut ? -1 : 1))
    n.enfants.forEach(trier)
  }
  trier(racine)
  return racine
}

/** Oublier ce qu'on a lu d'une session — après un « recommencer à neuf ». */
export function oublier(session: string): void {
  const p = fichier(session)
  if (p) vus.delete(p)
}
