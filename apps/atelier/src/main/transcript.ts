import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Usage } from '../shared/types.js'

/**
 * Ce qu'une session a consommé, lu dans sa transcription.
 *
 * Claude Code écrit un événement par ligne, en JSONL, et y tient lui-même le
 * compte des jetons, des durées et des outils. On n'y touche pas : on le LIT.
 *
 * Ce format ne nous appartient pas et peut changer d'une version à l'autre. Tout
 * ce qu'on ne reconnaît pas est donc IGNORÉ plutôt que d'interrompre la lecture :
 * une vue incomplète vaut mieux qu'un écran vide.
 */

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

/**
 * La taille de la fenêtre de contexte.
 *
 * Le modèle des tours ne la dit pas : une session en 1 M s'y écrit
 * « claude-opus-5 », exactement comme une session en 200 k. Mais les lignes
 * `cost-state`, elles, nomment le modèle EN ENTIER — « claude-opus-5[1m] ». On
 * lit donc là, et le reste n'est qu'un filet de sécurité : un tour au-delà de
 * 200 000 jetons prouve à lui seul que la fenêtre est plus grande.
 */
const fenetreDe = (plusGrand: number, modeles: Iterable<string>): number => {
  for (const m of modeles) if (m.includes('[1m]')) return 1_000_000
  return plusGrand > 200_000 ? 1_000_000 : 200_000
}

/** Le fichier d'une session, où qu'il soit rangé. */
export function fichier(session: string): string | null {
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

/**
 * La transcription d'une session existe-t-elle sur le disque ? C'est la seule
 * façon de savoir si `--resume` a quelque chose à reprendre : un identifiant
 * frappé puis jamais utilisé — session tuée avant son premier tour — ferait
 * échouer la reprise.
 */
export const transcriptExists = (session: string): boolean => fichier(session) !== null

/**
 * Ce qui remplit la fenêtre d'une session, en trois parts.
 *
 * Le chiffre brut « 269 084 jetons » ne dit pas quoi faire. Ces trois-là, si :
 *
 *   le socle         ce qu'on a chargé AVANT de parler — prompt système,
 *                    définitions d'outils, serveurs MCP, mémoire. On le mesure
 *                    sur le premier tour, où rien d'autre n'existe encore. Il
 *                    est payé à chaque session de la chaîne, et c'est le seul
 *                    poste qu'on peut faire baisser en changeant un réglage.
 *   la conversation  tout ce qui s'est dit et lu depuis.
 *   le libre         ce qui reste avant le compactage, donc avant l'oubli.
 *
 * Le socle se lit sur le PREMIER fichier de la chaîne : après un compactage, le
 * premier tour du fichier suivant porte déjà un résumé de ce qui précède.
 */
export function contexte(session: string): {
  fenetre: number
  socle: number
  conversation: number
  libre: number
  modele: string
  /** Ce que l'API aurait facturé. Nos sessions passent par l'abonnement : c'est
   *  une mesure de POIDS, pas une facture. */
  cout: number
} | null {
  const fichiers = chaine(session)
  if (fichiers.length === 0) return null

  const tour = (d: Record<string, unknown>): number | null => {
    const m = d.message as { usage?: Record<string, number> } | undefined
    if (d.type !== 'assistant' || !m?.usage) return null
    const u = m.usage
    return (
      (u.input_tokens ?? 0) +
      (u.cache_read_input_tokens ?? 0) +
      (u.cache_creation_input_tokens ?? 0)
    )
  }

  let socle = 0
  let plein = 0
  let plusGrand = 0
  let modele = ''
  /** Les noms COMPLETS des modèles, ceux qui portent « [1m] ». */
  const nommes = new Set<string>()
  let cout = 0
  for (const [i, p] of fichiers.entries()) {
    let brut = ''
    try {
      brut = readFileSync(p, 'utf8')
    } catch {
      continue
    }
    let dernierCout = 0
    for (const ligne of brut.split('\n')) {
      if (ligne.trim() === '') continue
      let d: Record<string, unknown>
      try {
        d = JSON.parse(ligne)
      } catch {
        continue
      }
      // Chaque relevé cumule ce qui précède DANS SON FICHIER : on garde le
      // dernier, et les fichiers s'additionnent entre eux.
      if (d.type === 'cost-state') {
        for (const nom of Object.keys((d.modelUsage ?? {}) as Record<string, unknown>)) {
          nommes.add(nom)
        }
        dernierCout = Number(d.totalCostUSD ?? 0)
        continue
      }
      const n = tour(d)
      if (n === null) continue
      if (i === 0 && socle === 0) socle = n
      plein = n
      if (n > plusGrand) plusGrand = n
      modele = String((d.message as { model?: string } | undefined)?.model ?? modele)
    }
    cout += dernierCout
  }
  if (plein === 0) return null

  const fenetre = fenetreDe(plusGrand, nommes)
  // Un socle plus gros que le remplissage courant n'a pas de sens — ça arrive
  // après un compactage, où la conversation repart plus légère que son socle.
  // On préfère alors tout mettre dans le socle plutôt que d'afficher un négatif.
  const assis = Math.min(socle, plein)
  return {
    fenetre,
    socle: assis,
    conversation: plein - assis,
    libre: Math.max(0, fenetre - plein),
    modele,
    cout,
  }
}

const VIDE: Usage = { entree: 0, cache: 0, relu: 0, sortie: 0 }

/**
 * La somme des usages d'une transcription JSONL.
 *
 * Un même message de l'assistant s'écrit sur plusieurs lignes — une par bloc
 * de contenu — avec le MÊME usage : on le compte une fois, par son identifiant.
 */
export function sommeUsages(brut: string): Usage {
  const parMessage = new Map<string, Record<string, number>>()
  let anonymes = 0
  for (const ligne of brut.split('\n')) {
    if (!ligne.includes('"usage"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(ligne)
    } catch {
      continue
    }
    const m = d.message as { id?: string; usage?: Record<string, number> } | undefined
    if (d.type !== 'assistant' || !m?.usage) continue
    parMessage.set(m.id ?? `anonyme-${anonymes++}`, m.usage)
  }
  const s = { ...VIDE }
  for (const u of parMessage.values()) {
    s.entree += u.input_tokens ?? 0
    s.cache += u.cache_creation_input_tokens ?? 0
    s.relu += u.cache_read_input_tokens ?? 0
    s.sortie += u.output_tokens ?? 0
  }
  return s
}

const ajouter = (a: Usage, b: Usage): Usage => ({
  entree: a.entree + b.entree,
  cache: a.cache + b.cache,
  relu: a.relu + b.relu,
  sortie: a.sortie + b.sortie,
})

/**
 * Ce qu'une session a CONSOMMÉ en tout, sous-agents compris — distinct de ce
 * que sa fenêtre contient en ce moment.
 *
 * Le total est l'entrée neuve, la mise en cache et la sortie : ce que le modèle
 * a lu ou écrit pour la première fois. Les relectures du cache sont à part :
 * chaque tour relit tout le contexte, les compter ferait d'une session d'une
 * heure un total de plusieurs millions qui ne dit plus rien.
 *
 * Les sous-agents écrivent dans `<session>/subagents/*.jsonl`, à côté du
 * fichier de la session.
 */
export function consommation(session: string): {
  total: number
  principal: Usage
  sousAgents: Usage
  nbSousAgents: number
} | null {
  const fichiers = chaine(session)
  if (fichiers.length === 0) return null
  let principal = { ...VIDE }
  let sousAgents = { ...VIDE }
  let nbSousAgents = 0
  for (const p of fichiers) {
    try {
      principal = ajouter(principal, sommeUsages(readFileSync(p, 'utf8')))
    } catch {
      continue
    }
    const dossier = join(p.replace(/\.jsonl$/, ''), 'subagents')
    let noms: string[] = []
    try {
      noms = readdirSync(dossier).filter((n) => n.endsWith('.jsonl'))
    } catch {
      /* pas de sous-agent */
    }
    for (const n of noms) {
      try {
        sousAgents = ajouter(sousAgents, sommeUsages(readFileSync(join(dossier, n), 'utf8')))
        nbSousAgents += 1
      } catch {
        /* fichier parti */
      }
    }
  }
  const t = ajouter(principal, sousAgents)
  return { total: t.entree + t.cache + t.sortie, principal, sousAgents, nbSousAgents }
}

/**
 * Le dernier message texte de la session principale, dans le brut d'une
 * transcription : son résumé final, quand elle s'arrête comme la fiche le lui
 * demande. Les sous-agents (`isSidechain`) et les blocs d'outil ne comptent
 * pas. Un message écrit en plusieurs blocs de texte se rend en entier.
 */
export function dernierTexte(brut: string): string | null {
  let dernier: { id: string; textes: string[] } | null = null
  for (const ligne of brut.split('\n')) {
    if (!ligne.includes('"assistant"') || !ligne.includes('"text"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(ligne)
    } catch {
      continue
    }
    if (d.type !== 'assistant' || d.isSidechain === true) continue
    const m = d.message as { id?: string; content?: unknown } | undefined
    if (!Array.isArray(m?.content)) continue
    const textes = (m.content as { type?: string; text?: string }[])
      .filter((b) => b.type === 'text' && typeof b.text === 'string' && b.text.trim() !== '')
      .map((b) => b.text!.trim())
    if (textes.length === 0) continue
    const id = m.id ?? `${Math.random()}`
    if (dernier && dernier.id === id) dernier.textes.push(...textes)
    else dernier = { id, textes }
  }
  return dernier ? dernier.textes.join('\n\n') : null
}

/** Le dernier message texte d'une session, à travers ses compactages. */
export function dernierMessage(session: string): string | null {
  let dernier: string | null = null
  for (const p of chaine(session)) {
    try {
      dernier = dernierTexte(readFileSync(p, 'utf8')) ?? dernier
    } catch {
      /* fichier parti */
    }
  }
  return dernier
}
