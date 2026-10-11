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
function sessionChain(session: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  let id: string | null = session
  // Une borne, parce qu'un fichier abîmé ne doit pas tourner en rond.
  while (id && !seen.has(id) && out.length < 50) {
    seen.add(id)
    const p: string | null = transcriptPath(id)
    if (!p) break
    out.push(p)
    id = continuedIn(p)
  }
  return out
}

/** L'identifiant de la session où celle-ci a continué, s'il y en a une. */
function continuedIn(p: string): string | null {
  try {
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line.includes('continued-in')) continue
      const d = JSON.parse(line) as Record<string, unknown>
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
const windowSizeOf = (largest: number, models: Iterable<string>): number => {
  for (const m of models) if (m.includes('[1m]')) return 1_000_000
  return largest > 200_000 ? 1_000_000 : 200_000
}

/** Le fichier d'une session, où qu'il soit rangé. */
export function transcriptPath(session: string): string | null {
  const root = join(homedir(), '.claude', 'projects')
  try {
    for (const d of readdirSync(root)) {
      const p = join(root, d, `${session}.jsonl`)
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
export const transcriptExists = (session: string): boolean => transcriptPath(session) !== null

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
export function contextUsage(session: string): {
  windowSize: number
  baseline: number
  conversation: number
  free: number
  model: string
  /** Ce que l'API aurait facturé. Nos sessions passent par l'abonnement : c'est
   *  une mesure de POIDS, pas une facture. */
  cost: number
} | null {
  const files = sessionChain(session)
  if (files.length === 0) return null

  const turnTokens = (d: Record<string, unknown>): number | null => {
    const m = d.message as { usage?: Record<string, number> } | undefined
    if (d.type !== 'assistant' || !m?.usage) return null
    const u = m.usage
    return (
      (u.input_tokens ?? 0) +
      (u.cache_read_input_tokens ?? 0) +
      (u.cache_creation_input_tokens ?? 0)
    )
  }

  let baseline = 0
  let filled = 0
  let largest = 0
  let model = ''
  /** Les noms COMPLETS des modèles, ceux qui portent « [1m] ». */
  const fullModelNames = new Set<string>()
  let cost = 0
  for (const [i, p] of files.entries()) {
    let raw = ''
    try {
      raw = readFileSync(p, 'utf8')
    } catch {
      continue
    }
    let lastCost = 0
    for (const line of raw.split('\n')) {
      if (line.trim() === '') continue
      let d: Record<string, unknown>
      try {
        d = JSON.parse(line)
      } catch {
        continue
      }
      // Chaque relevé cumule ce qui précède DANS SON FICHIER : on garde le
      // dernier, et les fichiers s'additionnent entre eux.
      if (d.type === 'cost-state') {
        for (const name of Object.keys((d.modelUsage ?? {}) as Record<string, unknown>)) {
          fullModelNames.add(name)
        }
        lastCost = Number(d.totalCostUSD ?? 0)
        continue
      }
      const n = turnTokens(d)
      if (n === null) continue
      if (i === 0 && baseline === 0) baseline = n
      filled = n
      if (n > largest) largest = n
      model = String((d.message as { model?: string } | undefined)?.model ?? model)
    }
    cost += lastCost
  }
  if (filled === 0) return null

  const windowSize = windowSizeOf(largest, fullModelNames)
  // Un socle plus gros que le remplissage courant n'a pas de sens — ça arrive
  // après un compactage, où la conversation repart plus légère que son socle.
  // On préfère alors tout mettre dans le socle plutôt que d'afficher un négatif.
  const cappedBaseline = Math.min(baseline, filled)
  return {
    windowSize: windowSize,
    baseline: cappedBaseline,
    conversation: filled - cappedBaseline,
    free: Math.max(0, windowSize - filled),
    model: model,
    cost: cost,
  }
}

const EMPTY_USAGE: Usage = { input: 0, cache: 0, cacheRead: 0, output: 0 }

/**
 * La somme des usages d'une transcription JSONL.
 *
 * Un même message de l'assistant s'écrit sur plusieurs lignes — une par bloc
 * de contenu — avec le MÊME usage : on le compte une fois, par son identifiant.
 */
export function sumUsage(raw: string): Usage {
  const byMessage = new Map<string, Record<string, number>>()
  let anonymous = 0
  for (const line of raw.split('\n')) {
    if (!line.includes('"usage"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    const m = d.message as { id?: string; usage?: Record<string, number> } | undefined
    if (d.type !== 'assistant' || !m?.usage) continue
    byMessage.set(m.id ?? `anonyme-${anonymous++}`, m.usage)
  }
  const s = { ...EMPTY_USAGE }
  for (const u of byMessage.values()) {
    s.input += u.input_tokens ?? 0
    s.cache += u.cache_creation_input_tokens ?? 0
    s.cacheRead += u.cache_read_input_tokens ?? 0
    s.output += u.output_tokens ?? 0
  }
  return s
}

const addUsage = (a: Usage, b: Usage): Usage => ({
  input: a.input + b.input,
  cache: a.cache + b.cache,
  cacheRead: a.cacheRead + b.cacheRead,
  output: a.output + b.output,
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
export function consumption(session: string): {
  total: number
  main: Usage
  subagents: Usage
  subagentCount: number
} | null {
  const files = sessionChain(session)
  if (files.length === 0) return null
  let main = { ...EMPTY_USAGE }
  let subagents = { ...EMPTY_USAGE }
  let subagentCount = 0
  for (const p of files) {
    try {
      main = addUsage(main, sumUsage(readFileSync(p, 'utf8')))
    } catch {
      continue
    }
    const dir = join(p.replace(/\.jsonl$/, ''), 'subagents')
    let names: string[] = []
    try {
      names = readdirSync(dir).filter((n) => n.endsWith('.jsonl'))
    } catch {
      /* pas de sous-agent */
    }
    for (const n of names) {
      try {
        subagents = addUsage(subagents, sumUsage(readFileSync(join(dir, n), 'utf8')))
        subagentCount += 1
      } catch {
        /* fichier parti */
      }
    }
  }
  const t = addUsage(main, subagents)
  return { total: t.input + t.cache + t.output, main: main, subagents: subagents, subagentCount: subagentCount }
}

/**
 * Le dernier message texte de la session principale, dans le brut d'une
 * transcription : son résumé final, quand elle s'arrête comme la fiche le lui
 * demande. Les sous-agents (`isSidechain`) et les blocs d'outil ne comptent
 * pas. Un message écrit en plusieurs blocs de texte se rend en entier.
 */
export function lastText(raw: string): string | null {
  let lastCommitAt: { id: string; texts: string[] } | null = null
  for (const line of raw.split('\n')) {
    if (!line.includes('"assistant"') || !line.includes('"text"')) continue
    let d: Record<string, unknown>
    try {
      d = JSON.parse(line)
    } catch {
      continue
    }
    if (d.type !== 'assistant' || d.isSidechain === true) continue
    const m = d.message as { id?: string; content?: unknown } | undefined
    if (!Array.isArray(m?.content)) continue
    const texts = (m.content as { type?: string; text?: string }[])
      .filter((b) => b.type === 'text' && typeof b.text === 'string' && b.text.trim() !== '')
      .map((b) => b.text!.trim())
    if (texts.length === 0) continue
    const id = m.id ?? `${Math.random()}`
    if (lastCommitAt && lastCommitAt.id === id) lastCommitAt.texts.push(...texts)
    else lastCommitAt = { id, texts: texts }
  }
  return lastCommitAt ? lastCommitAt.texts.join('\n\n') : null
}

/** Le dernier message texte d'une session, à travers ses compactages. */
export function lastMessage(session: string): string | null {
  let lastCommitAt: string | null = null
  for (const p of sessionChain(session)) {
    try {
      lastCommitAt = lastText(readFileSync(p, 'utf8')) ?? lastCommitAt
    } catch {
      /* fichier parti */
    }
  }
  return lastCommitAt
}
