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
export type { Tour, Analyse } from '../shared/entities.js'
import type { Analyse } from '../shared/entities.js'
import type { Tour } from '../shared/entities.js'

/**
 * Les fichiers d'une session, dans l'ordre.
 *
 * Une session qui se compacte ne continue PAS dans son fichier : Claude Code y
 * écrit une ligne `continued-in` avec un nouvel identifiant, et la suite part
 * ailleurs. On ne lisait que le premier, donc la conversation s'arrêtait net au
 * compactage alors que le terminal, lui, continuait — c'est ça qui donnait
 * l'impression que des messages manquaient.
 */
function chaine(session: string): string[] {
  const vus = new Set<string>()
  const out: string[] = []
  let id: string | null = session
  // Une borne, parce qu'un fichier abîmé ne doit pas tourner en rond.
  while (id && !vus.has(id) && out.length < 50) {
    vus.add(id)
    const p: string | null = fichier(id)
    if (!p) break
    out.push(p)
    id = suite(p)
  }
  return out
}

/** L'identifiant de la session où celle-ci a continué, s'il y en a une. */
function suite(p: string): string | null {
  try {
    for (const ligne of readFileSync(p, 'utf8').split('\n')) {
      if (!ligne.includes('continued-in')) continue
      const d = JSON.parse(ligne) as Record<string, unknown>
      if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
        return d.continuedInSessionId
      }
    }
  } catch {
    /* ligne illisible ou fichier parti : la chaîne s'arrête là */
  }
  return null
}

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
  /* Une skill invoquée en commande est DÉPLIÉE dans le message : tout son texte
     y passe, suivi de « ARGUMENTS: ». À l'écran, ça noie la demande sous cent
     lignes de consignes qui ne s'adressent pas à l'humain. On garde le nom de
     la skill et ce qu'on lui a vraiment dit. */
  if (texte.includes('Base directory for this skill:') && texte.includes('ARGUMENTS:')) {
    const nom =
      /Base directory for this skill:\s*\S*\/([^/\s]+)\s*$/m.exec(texte)?.[1] ?? 'une skill'
    const args = texte.slice(texte.indexOf('ARGUMENTS:') + 'ARGUMENTS:'.length).trim()
    return args === '' ? `/${nom}` : `/${nom}\n\n${args}`
  }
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

/**
 * Une tâche de fond qui rend son résultat.
 *
 * Quand un appel d'outil dure — et `demander` dure, puisqu'il attend un humain —
 * Claude Code le passe en tâche de fond et réinjecte son résultat plus tard, sous
 * la forme d'un message d'utilisateur enveloppé de XML. Laissé tel quel, ça
 * s'affichait comme une phrase de l'humain contenant « </result> </task-notification> ».
 */
function tache(texte: string): { resume: string; resultat: string } | null {
  if (!texte.includes('<task-notification>')) return null
  const dedans = (balise: string): string =>
    new RegExp(`<${balise}>([\\s\\S]*?)</${balise}>`).exec(texte)?.[1]?.trim() ?? ''
  return { resume: dedans('summary'), resultat: dedans('result') }
}

/**
 * Ce que l'outil a fait, en français et en une ligne.
 *
 * À la PREMIÈRE PERSONNE : dans la conversation, c'est l'agent qui parle, et ce
 * qu'il raconte de ses gestes appartient au même fil que ses phrases. « a lu »
 * faisait d'un geste le compte rendu d'un tiers, au milieu d'un échange où il
 * dit « je » partout ailleurs.
 */
const VERBES: Record<string, string> = {
  Read: "j'ai lu",
  Write: "j'ai écrit",
  Edit: "j'ai modifié",
  Grep: "j'ai cherché",
  Glob: "j'ai listé",
  Bash: "j'ai lancé",
  Task: "j'ai délégué à un sous-agent",
  Agent: "j'ai délégué à un sous-agent",
  Skill: "j'ai invoqué la skill",
  WebFetch: "j'ai consulté",
  WebSearch: "j'ai cherché sur le web",
  AskUserQuestion: "j'ai posé une question",
  demander: "j'ai posé une question",
  ticket_read: "j'ai lu le ticket",
  ticket_write: "j'ai écrit le ticket",
  ticket_amend: "j'ai complété le ticket",
  plan_read: "j'ai lu le plan",
  plan_write: "j'ai écrit le plan",
  plan_amend: "j'ai complété le plan",
  phase_done: "j'ai passé la main",
}

export function conversation(session: string): Tour[] {
  const fichiers = chaine(session)
  if (fichiers.length === 0) return []
  let brut = ''
  for (const p of fichiers) {
    try {
      brut += `${readFileSync(p, 'utf8')}\n`
    } catch {
      /* un maillon illisible n'empêche pas de lire les autres */
    }
  }
  if (brut.trim() === '') return []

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
      const t = tache(contenu)
      if (t) {
        tours.push(
          REPONSE.test(t.resultat)
            ? { quoi: 'humain', texte: t.resultat.replace(REPONSE, '').trim(), quand }
            : {
                quoi: 'outil',
                nom: 'tache',
                serveur: '',
                resume: t.resume || 'une tâche de fond a rendu son résultat',
                detail: t.resultat.slice(0, 4000),
                echec: false,
                quand,
              },
        )
        continue
      }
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
        // `mcp__<serveur>__<outil>` : le serveur a sa place à l'écran, c'est lui
        // qui dit à QUI la session vient de parler.
        const pieces = nom.split('__')
        const mcp = nom.startsWith('mcp__') && pieces.length >= 3
        const serveur = mcp ? pieces[1] : ''
        const court = mcp ? pieces.slice(2).join('__') : nom
        const quoi = sujet(nom, (b.input ?? {}) as Record<string, unknown>)
        const r = resultats.get(String(b.id ?? ''))
        /* Une question posée par l'atelier n'est pas un appel d'outil à afficher
           comme tel : ce qui compte, c'est la réponse qu'on a donnée. On la sort
           de son enveloppe de refus et on la rend à l'humain. */
        const reponse = r && REPONSE.test(r.texte) ? r.texte.replace(REPONSE, '').trim() : ''
        tours.push({
          quoi: 'outil',
          nom: court,
          serveur,
          resume: `${VERBES[court] ?? VERBES[nom] ?? `j'ai utilisé ${court}`}${quoi ? ` ${quoi}` : ''}`,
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
  // Le DERNIER maillon : c'est lui qui bouge quand la session continue ailleurs,
  // et se fier au premier figeait la conversation au moment du compactage.
  let dernier = 0
  for (const p of chaine(session)) {
    try {
      dernier = Math.max(dernier, statSync(p).mtimeMs)
    } catch {
      /* maillon parti */
    }
  }
  return dernier
}

/**
 * Le relevé d'une session : ce qu'elle a consommé, et ce dont elle s'est servie.
 *
 * Tout vient de la transcription, qui porte bien plus que la conversation : une
 * ligne `cost-state` tient le compte des jetons par modèle, des durées et des
 * lignes de code touchées, et les appels d'outils disent à quels serveurs MCP et
 * à quelles skills la session a réellement eu recours.
 *
 * Le coût est celui qu'aurait facturé l'API. Nos sessions passent par
 * l'abonnement, donc personne ne le paie : c'est une mesure de POIDS, pas une
 * facture. Elle reste la seule façon honnête de comparer deux phases entre elles.
 */

export function analyse(session: string): Analyse | null {
  const fichiers = chaine(session)
  if (fichiers.length === 0) return null

  const vide: Analyse = {
    cout: 0,
    duree: 0,
    dureeOutils: 0,
    lignesAjoutees: 0,
    lignesRetirees: 0,
    modeles: [],
    compactages: Math.max(0, fichiers.length - 1),
    sousAgents: 0,
    outils: [],
    skills: [],
    contexte: { jetons: 0, fenetre: 0 },
  }

  const parModele = new Map<string, Analyse['modeles'][number]>()
  const parOutil = new Map<string, { nom: string; serveur: string; appels: number; echecs: number }>()
  const parSkill = new Map<string, number>()
  const rates = new Set<string>()
  const sidechains = new Set<string>()

  for (const p of fichiers) {
    let brut = ''
    try {
      brut = readFileSync(p, 'utf8')
    } catch {
      continue
    }
    for (const ligne of brut.split('\n')) {
      if (ligne.trim() === '') continue
      let d: Record<string, unknown>
      try {
        d = JSON.parse(ligne)
      } catch {
        continue
      }

      // Le compte, tenu par Claude Code lui-même. La DERNIÈRE ligne de chaque
      // fichier fait foi : elle cumule tout ce qui précède.
      if (d.type === 'cost-state') {
        vide.cout += Number(d.totalCostUSD ?? 0)
        vide.duree += Number(d.totalDuration ?? 0)
        vide.dureeOutils += Number(d.totalToolDuration ?? 0)
        vide.lignesAjoutees += Number(d.totalLinesAdded ?? 0)
        vide.lignesRetirees += Number(d.totalLinesRemoved ?? 0)
        const m = (d.modelUsage ?? {}) as Record<string, Record<string, number>>
        for (const [nom, u] of Object.entries(m)) {
          parModele.set(nom, {
            nom,
            entree: u.inputTokens ?? 0,
            sortie: u.outputTokens ?? 0,
            reflexion: u.thinkingTokens ?? 0,
            cacheLu: u.cacheReadInputTokens ?? 0,
            cacheEcrit: u.cacheCreationInputTokens ?? 0,
            cout: u.costUSD ?? 0,
          })
        }
        continue
      }

      // La taille du contexte au dernier tour : ce que le modèle a relu en cache
      // plus ce qu'il vient d'y poser. C'est la mesure de remplissage, et elle
      // n'existe nulle part ailleurs.
      const msg = d.message as { usage?: Record<string, number>; model?: string } | undefined
      if (d.type === 'assistant' && msg?.usage && d.isSidechain !== true) {
        const u = msg.usage
        vide.contexte = {
          jetons:
            (u.input_tokens ?? 0) +
            (u.cache_read_input_tokens ?? 0) +
            (u.cache_creation_input_tokens ?? 0),
          // La fenêtre se lit sur le nom du modèle : « [1m] » le dit.
          fenetre: String(msg.model ?? '').includes('1m') ? 1_000_000 : 200_000,
        }
      }

      const c = (d.message as { content?: unknown } | undefined)?.content
      if (!Array.isArray(c)) continue
      if (d.isSidechain === true) sidechains.add(String(d.parentUuid ?? d.uuid ?? ''))
      for (const b of c as Record<string, unknown>[]) {
        if (b.type === 'tool_result' && b.is_error === true) {
          rates.add(String(b.tool_use_id ?? ''))
          continue
        }
        if (b.type !== 'tool_use') continue
        const nom = String(b.name ?? '')
        const pieces = nom.split('__')
        const mcp = nom.startsWith('mcp__') && pieces.length >= 3
        const cle = mcp ? pieces.slice(2).join('__') : nom
        const serveur = mcp ? pieces[1] : ''
        const vu = parOutil.get(nom) ?? { nom: cle, serveur, appels: 0, echecs: 0 }
        vu.appels += 1
        parOutil.set(nom, vu)
        if (nom === 'Skill') {
          const s = String((b.input as Record<string, unknown> | undefined)?.skill ?? '')
          if (s) parSkill.set(s, (parSkill.get(s) ?? 0) + 1)
        }
      }
    }
  }

  // Les cumuls se recomptent par fichier : une session compactée en a plusieurs,
  // et chacun repart de zéro. Sauf le détail par modèle, qui est remplacé à
  // chaque relevé — on garde donc le dernier vu, pas la somme.
  vide.modeles = [...parModele.values()].sort((a, b) => b.cout - a.cout)
  vide.sousAgents = sidechains.size
  vide.outils = [...parOutil.values()].sort((a, b) => b.appels - a.appels)
  vide.skills = [...parSkill.entries()]
    .map(([nom, appels]) => ({ nom, appels }))
    .sort((a, b) => b.appels - a.appels)
  return vide
}
