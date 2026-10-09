import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export type { Analyse } from '../shared/entities.js'
import type { Analyse } from '../shared/entities.js'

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
 * De QUOI parle un appel d'outil, en quelques mots.
 *
 * Un nom d'outil seul ne dit rien : « a lu » cent fois de suite se regarde sans
 * rien apprendre. C'est le premier argument qui porte le sens.
 */
function sujet(entree: Record<string, unknown>): string {
  const court = (v: unknown): string => {
    const t = String(v ?? '').replace(/\s+/g, ' ').trim()
    return t.length > 70 ? `${t.slice(0, 67)}…` : t
  }
  for (const cle of ['file_path', 'path', 'pattern', 'command', 'url', 'description', 'skill']) {
    if (entree[cle] === undefined) continue
    const v = court(entree[cle])
    // Un chemin se lit par sa fin : c'est le fichier qui compte, pas l'arbre.
    return cle === 'file_path' || cle === 'path' ? (v.split('/').pop() ?? v) : v
  }
  return ''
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
    derniers: [],
    contexte: { jetons: 0, fenetre: 0 },
  }

  const parModele = new Map<string, Analyse['modeles'][number]>()
  const parOutil = new Map<string, { nom: string; serveur: string; appels: number; echecs: number }>()
  const parSkill = new Map<string, number>()
  const recents: Analyse['derniers'] = []
  const rates = new Set<string>()
  const sidechains = new Set<string>()
  /** Le plus gros tour vu : c'est lui qui révèle la taille de la fenêtre. */
  let plusGrand = 0

  for (const p of fichiers) {
    let brut = ''
    try {
      brut = readFileSync(p, 'utf8')
    } catch {
      continue
    }
    /** Le dernier relevé de CE fichier : lui seul fait foi. */
    let releve = { cout: 0, duree: 0, dureeOutils: 0, ajoutees: 0, retirees: 0 }
    for (const ligne of brut.split('\n')) {
      if (ligne.trim() === '') continue
      let d: Record<string, unknown>
      try {
        d = JSON.parse(ligne)
      } catch {
        continue
      }

      /* Le compte, tenu par Claude Code lui-même. Chaque ligne `cost-state`
         CUMULE tout ce qui précède dans son fichier : on garde donc la
         dernière, et on n'additionne qu'entre fichiers. On les additionnait
         toutes — cinq relevés d'une même session donnaient 22,75 $ là où elle
         en avait coûté 4,59. */
      if (d.type === 'cost-state') {
        releve = {
          cout: Number(d.totalCostUSD ?? 0),
          duree: Number(d.totalDuration ?? 0),
          dureeOutils: Number(d.totalToolDuration ?? 0),
          ajoutees: Number(d.totalLinesAdded ?? 0),
          retirees: Number(d.totalLinesRemoved ?? 0),
        }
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
        const n =
          (u.input_tokens ?? 0) +
          (u.cache_read_input_tokens ?? 0) +
          (u.cache_creation_input_tokens ?? 0)
        if (n > plusGrand) plusGrand = n
        vide.contexte = { jetons: n, fenetre: fenetreDe(plusGrand, parModele.keys()) }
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
        recents.push({
          nom: cle,
          serveur,
          quoi: sujet((b.input ?? {}) as Record<string, unknown>),
          quand: String(d.timestamp ?? ''),
        })
        if (nom === 'Skill') {
          const s = String((b.input as Record<string, unknown> | undefined)?.skill ?? '')
          if (s) parSkill.set(s, (parSkill.get(s) ?? 0) + 1)
        }
      }
    }
    // Les fichiers, eux, s'additionnent : un compactage repart de zéro.
    vide.cout += releve.cout
    vide.duree += releve.duree
    vide.dureeOutils += releve.dureeOutils
    vide.lignesAjoutees += releve.ajoutees
    vide.lignesRetirees += releve.retirees
  }

  // Les cumuls se recomptent par fichier : une session compactée en a plusieurs,
  // et chacun repart de zéro. Sauf le détail par modèle, qui est remplacé à
  // chaque relevé — on garde donc le dernier vu, pas la somme.
  vide.modeles = [...parModele.values()].sort((a, b) => b.cout - a.cout)
  /* Les sous-agents se comptent sur les APPELS, pas sur les lignes marquées
     `isSidechain`. Claude Code ne les écrit plus dans la transcription du
     parent : chaque sous-agent a son propre fichier, dans
     `<session>/subagents/`. Le compte restait donc à zéro quelle que soit la
     délégation — mesuré sur la 2.1.273. On garde le repli pour les
     transcriptions d'avant, qui les portaient bien. */
  vide.sousAgents = Math.max(sidechains.size, parOutil.get('Agent')?.appels ?? 0)
  vide.outils = [...parOutil.values()].sort((a, b) => b.appels - a.appels)
  // Du plus récent au plus ancien : on regarde ce panneau pour savoir où il en
  // est MAINTENANT, pas pour relire son histoire.
  vide.derniers = recents.slice(-12).reverse()
  vide.skills = [...parSkill.entries()]
    .map(([nom, appels]) => ({ nom, appels }))
    .sort((a, b) => b.appels - a.appels)
  return vide
}

/**
 * Plusieurs relevés n'en font qu'un.
 *
 * Un ticket traverse quatre phases, donc quatre sessions : ce qu'il a coûté est
 * leur somme, pas le chiffre de celle qu'on regarde. Presque tout s'additionne,
 * sauf deux choses.
 *
 * Les jetons par modèle s'additionnent POSTE par poste, et pas le coût de la
 * ligne : deux sessions sur le même modèle sont deux usages du même modèle.
 *
 * La fenêtre de contexte, elle, ne s'additionne pas — c'est un remplissage, pas
 * une quantité. On garde donc la session la plus pleine : c'est elle qui dira si
 * un compactage menace, et additionner les remplissages aurait fabriqué des
 * fenêtres à 180 %.
 */
export function cumule(releves: Analyse[]): Analyse | null {
  const vifs = releves.filter((r) => r !== null)
  if (vifs.length === 0) return null
  if (vifs.length === 1) return vifs[0]

  const parModele = new Map<string, Analyse['modeles'][number]>()
  const parOutil = new Map<string, Analyse['outils'][number]>()
  const parSkill = new Map<string, number>()

  const t: Analyse = {
    cout: 0,
    duree: 0,
    dureeOutils: 0,
    lignesAjoutees: 0,
    lignesRetirees: 0,
    modeles: [],
    compactages: 0,
    sousAgents: 0,
    outils: [],
    skills: [],
    derniers: [],
    contexte: { jetons: 0, fenetre: 0 },
  }

  for (const r of vifs) {
    t.cout += r.cout
    t.duree += r.duree
    t.dureeOutils += r.dureeOutils
    t.lignesAjoutees += r.lignesAjoutees
    t.lignesRetirees += r.lignesRetirees
    t.compactages += r.compactages
    t.sousAgents += r.sousAgents
    for (const m of r.modeles) {
      const v = parModele.get(m.nom) ?? {
        nom: m.nom,
        entree: 0,
        sortie: 0,
        reflexion: 0,
        cacheLu: 0,
        cacheEcrit: 0,
        cout: 0,
      }
      v.entree += m.entree
      v.sortie += m.sortie
      v.reflexion += m.reflexion
      v.cacheLu += m.cacheLu
      v.cacheEcrit += m.cacheEcrit
      v.cout += m.cout
      parModele.set(m.nom, v)
    }
    for (const o of r.outils) {
      const cle = `${o.serveur}__${o.nom}`
      const v = parOutil.get(cle) ?? { nom: o.nom, serveur: o.serveur, appels: 0, echecs: 0 }
      v.appels += o.appels
      v.echecs += o.echecs
      parOutil.set(cle, v)
    }
    for (const s of r.skills) parSkill.set(s.nom, (parSkill.get(s.nom) ?? 0) + s.appels)
    if (r.contexte.jetons > t.contexte.jetons) t.contexte = r.contexte
  }

  t.modeles = [...parModele.values()].sort((a, b) => b.cout - a.cout)
  t.outils = [...parOutil.values()].sort((a, b) => b.appels - a.appels)
  t.skills = [...parSkill.entries()]
    .map(([nom, appels]) => ({ nom, appels }))
    .sort((a, b) => b.appels - a.appels)
  // Les gestes de toutes les sessions sur une seule frise, du plus récent au
  // plus ancien : on veut savoir où le TICKET en est, et c'est la dernière
  // session qui le dit, quelle qu'elle soit.
  t.derniers = vifs
    .flatMap((r) => r.derniers)
    .sort((a, b) => (a.quand < b.quand ? 1 : -1))
    .slice(0, 12)
  return t
}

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
