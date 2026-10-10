/**
 * Ce qui se passe dans une session, lu dans sa transcription : qui travaille,
 * et sur quoi. C'est ce que range la vue lisible d'une session, et c'est aussi ce qui dit
 * combien de sous-agents travaillent encore (l'état de gestion en dépend).
 *
 * Claude Code écrit un événement par ligne (JSONL). On n'en dépend pas : on le
 * LIT, et tout ce qu'on ne reconnaît pas est ignoré. Rien ici ne connaît un
 * workflow — c'est Claude Code qui lance les sous-agents, quel que soit le
 * workflow qui le lui demande (décisions 010 et 011). La fiche peut seulement
 * ENRICHIR le fil, par des repères facultatifs.
 *
 * Lu sur Claude Code 2.1.287 (transcriptions réelles, 2026-10-10) :
 * - un sous-agent part par un appel d'outil `Agent` (anciennement `Task`) ;
 * - lancé en fond, son résultat arrive tout de suite (`toolUseResult.isAsync`,
 *   avec son `agentId`), et sa fin arrive plus tard en `<task-notification>`,
 *   d'abord en `queue-operation` puis en message de l'utilisateur ; elle porte
 *   sa durée et ses jetons ;
 * - lancé au premier plan, sa fin est le résultat de l'outil lui-même ;
 * - sa transcription est à part : `<session>/subagents/agent-<agentId>.jsonl`,
 *   avec un `.meta.json` qui nomme l'appel qui l'a lancé (`toolUseId`). Ses
 *   lignes portent `isSidechain` et `agentId` ;
 * - au redémarrage d'une session (hook `SessionStart`), les sous-agents d'avant
 *   sont morts avec l'ancien processus, sans notification.
 */

import { compter, horsCode } from './progression.js'

/** Un repère de la fiche : une ligne qui correspond à `motif` devient un événement. */
export type Repere = { motif: string; libelle: string }

/**
 * Un document du workflow, d'après la fiche (le plan, la spec…) : un chemin
 * écrit qui correspond à `motif` (un `*` par segment) devient un événement
 * `document`. `compter`, facultatif, compte ses tâches dans ce qui est écrit
 * (le groupe 1, valeurs distinctes, hors blocs de code).
 */
export type DocumentFiche = { motif: string; libelle: string; compter?: string }

export type GenreEvenement =
  | 'skill'
  | 'lance'
  | 'fini'
  | 'bash'
  | 'ecrit'
  | 'commit'
  | 'question'
  | 'texte'
  | 'repere'
  /** la réponse à une question, quand la transcription la porte */
  | 'reponse'
  /** le résultat d'une commande de test (`ok` : aucun échec visible) */
  | 'test'
  /** un document de la fiche écrit (spec, plan…) */
  | 'document'
  /** la démo : son plan de vérification (`n` = 0, `etapes`), puis chaque étape rapportée */
  | 'verification'

/** Une ligne du fil. */
export type Evenement = {
  /** horodatage ISO, celui de la transcription */
  quand: string
  /** `main` pour la session, `implement·1` pour un sous-agent */
  agent: string
  genre: GenreEvenement
  texte: string
  /** le libellé du repère ou du document */
  libelle?: string
  /** l'appel d'outil : celui qui lance un sous-agent, ou qui pose une question */
  appel?: string
  /** un sous-agent lancé : sa sorte, son modèle, sa tâche */
  sorte?: string
  modele?: string
  description?: string
  /** un sous-agent fini : sa durée (ms), ses jetons, et son issue s'il n'a pas fini normalement */
  duree?: number | null
  jetons?: number | null
  statut?: string
  /** un commit : son hash court */
  hash?: string
  /** une commande de test : aucun échec visible dans sa sortie */
  ok?: boolean
  /** une étape de démo : son numéro (0 pour le plan) ; son issue est dans `statut` */
  n?: number
  /** le plan de vérification : son nombre d'étapes */
  etapes?: number
  /** un document : son chemin, et ses tâches quand la fiche sait les compter */
  chemin?: string
  taches?: number
}

/** Un sous-agent lancé, repéré par l'identifiant de l'appel qui l'a lancé. */
export type Lance = {
  /** l'identifiant de l'appel d'outil `Agent` */
  appel: string
  /** l'identifiant que Claude Code lui donne (`agentId`), connu au lancement en fond */
  agent: string | null
  /** son nom dans le fil */
  nom: string
  fini: boolean
}

/** L'état de lecture d'une session, qui avance ligne après ligne. */
export type EtatFil = {
  lances: Map<string, Lance>
  /** le nom d'un sous-agent, par `agentId` */
  noms: Map<string, string>
  /** combien de sous-agents de chaque sorte, pour les numéroter */
  comptes: Map<string, number>
  /** les commandes Bash en cours, par appel, pour lire leur sortie */
  bash: Map<string, string>
  /** les repères déjà montrés : une ligne réécrite ne revient pas */
  vus: Set<string>
  /** la racine des chemins écrits (le dossier de travail) */
  racine: string
  /** la session où celle-ci continue après un compactage (`continued-in`) */
  suite: string | null
  /** les questions posées, par appel, pour reconnaître leur réponse */
  questions: Set<string>
  /** les documents de la fiche à reconnaître dans ce qui s'écrit */
  documents: DocumentFiche[]
}

export const nouvelEtat = (racine = ''): EtatFil => ({
  lances: new Map(),
  noms: new Map(),
  comptes: new Map(),
  bash: new Map(),
  vus: new Set(),
  racine,
  suite: null,
  questions: new Set(),
  documents: [],
})

/** Les outils par lesquels une session lance un sous-agent. */
const OUTILS_AGENT = new Set(['Agent', 'Task'])
const OUTILS_ECRITURE = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
/** Des sortes de sous-agent qui ne disent rien de ce qu'il fait. */
const GENERIQUES = new Set(['', 'general-purpose', 'claude', 'agent', 'task'])

type Ligne = Record<string, unknown>

const court = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const premiereLigne = (s: string): string => s.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** Le texte d'un contenu de message : une chaîne, ou des parts `text`. */
function texteDe(contenu: unknown): string {
  if (typeof contenu === 'string') return contenu
  if (!Array.isArray(contenu)) return ''
  return contenu
    .map((c) => (c && typeof c === 'object' && (c as Ligne).type === 'text' ? String((c as Ligne).text ?? '') : ''))
    .join('\n')
}

/** Une balise d'une notification de tâche : `<status>completed</status>`. */
const balise = (texte: string, nom: string): string | null =>
  new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`).exec(texte)?.[1]?.trim() ?? null

type Notification = { appel: string; statut: string; duree: number | null; jetons: number | null }

/** Les notifications de fin de tâche que porte un texte. */
export function notifications(texte: string): Notification[] {
  if (!texte.includes('<task-notification>')) return []
  return [...texte.matchAll(/<task-notification>([\s\S]*?)<\/task-notification>/g)].map((m) => {
    const n = (nom: string): number | null => {
      const v = Number(balise(m[1], nom))
      return Number.isFinite(v) && balise(m[1], nom) !== null ? v : null
    }
    return {
      appel: balise(m[1], 'tool-use-id') ?? '',
      statut: balise(m[1], 'status') ?? '',
      duree: n('duration_ms'),
      jetons: n('subagent_tokens') ?? n('total_tokens'),
    }
  })
}

/** « 53 s · 42 k jetons » */
function bilan(duree: number | null, jetons: number | null): string {
  const bouts: string[] = []
  if (duree !== null)
    bouts.push(duree >= 60_000 ? `${Math.round(duree / 60_000)} min` : `${Math.max(1, Math.round(duree / 1000))} s`)
  if (jetons !== null) bouts.push(jetons >= 1000 ? `${Math.round(jetons / 1000)} k jetons` : `${jetons} jetons`)
  return bouts.join(' · ')
}

/**
 * Le nom d'un sous-agent : sa sorte et un numéro (`reviewer·1`), ou le premier
 * mot de sa description quand la sorte ne dit rien (`general-purpose` →
 * « Implement Task 1 » → `implement·1`).
 */
export function nommer(etat: EtatFil, sorte: string, description: string): string {
  const propre = (s: string): string =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9-]+/g, '')
      .slice(0, 16)
  const base = GENERIQUES.has(sorte.toLowerCase())
    ? propre(description.split(/\s+/)[0] ?? '') || 'agent'
    : propre(sorte.split(':').pop() ?? sorte) || 'agent'
  const n = (etat.comptes.get(base) ?? 0) + 1
  etat.comptes.set(base, n)
  return `${base}·${n}`
}

/**
 * Relie un sous-agent à l'appel qui l'a lancé, d'après son `.meta.json`. Utile
 * quand sa transcription arrive avant le résultat de l'appel (un sous-agent au
 * premier plan ne rend son `agentId` qu'à la fin).
 */
export function lier(etat: EtatFil, agentId: string, appel: string): void {
  const l = etat.lances.get(appel)
  if (!l) return
  l.agent = agentId
  etat.noms.set(agentId, l.nom)
}

/** Un chemin, relatif au dossier de travail quand il est dedans. */
function relatif(chemin: string, racines: string[]): string {
  for (const r of racines) if (r && chemin.startsWith(`${r.replace(/\/$/, '')}/`)) return chemin.slice(r.replace(/\/$/, '').length + 1)
  return chemin
}

/** Le hash d'un commit dans la sortie d'une commande qui en fait un. */
export function commitDe(commande: string, sortie: string): { hash: string; sujet: string } | null {
  if (!/\bgit\b[^\n]*\bcommit\b/.test(commande)) return null
  // « [ma-branche a6e2b4d] le sujet » : la sortie habituelle de git commit.
  const m = /^\[[^\]\n]*?\s([0-9a-f]{7,40})\]\s*(.*)$/m.exec(sortie)
  if (m) return { hash: m[1].slice(0, 8), sujet: m[2].trim() }
  // `git commit -q … && git rev-parse --short HEAD` : un hash seul sur sa ligne.
  const seul = /^([0-9a-f]{7,40})$/m.exec(sortie)
  return seul ? { hash: seul[1].slice(0, 8), sujet: '' } : null
}

/** Les repères que portent des lignes, chacun une seule fois. */
function reperer(etat: EtatFil, texte: string, reperes: Repere[], ev: Omit<Evenement, 'genre' | 'texte'>): Evenement[] {
  if (reperes.length === 0 || !texte) return []
  const out: Evenement[] = []
  const motifs = reperes.flatMap((r) => {
    try {
      return [{ re: new RegExp(r.motif), libelle: r.libelle }]
    } catch {
      return []
    }
  })
  for (const brute of texte.split('\n')) {
    const ligne = brute.trim()
    if (!ligne || etat.vus.has(ligne)) continue
    const r = motifs.find((m) => m.re.test(ligne))
    if (!r) continue
    etat.vus.add(ligne)
    out.push({ ...ev, genre: 'repere', texte: court(ligne, 200), libelle: r.libelle })
  }
  return out
}

/** La fin d'un sous-agent, une seule fois. `statut` vide : fini normalement. */
function finir(
  etat: EtatFil,
  appel: string,
  quand: string,
  statut: string,
  duree: number | null = null,
  jetons: number | null = null,
): Evenement[] {
  const l = etat.lances.get(appel)
  if (!l || l.fini) return []
  l.fini = true
  const detail = [statut, bilan(duree, jetons)].filter(Boolean).join(' · ')
  return [
    {
      quand,
      agent: l.nom,
      genre: 'fini',
      texte: detail ? `fini — ${detail}` : 'fini',
      appel,
      duree,
      jetons,
      ...(statut ? { statut } : {}),
    },
  ]
}

/** Un motif de la fiche (`docs/specs/*.md`) en expression régulière, ancrée sur la fin du chemin. */
function motifChemin(motif: string): RegExp {
  const corps = motif
    .replace(/^\.\//, '')
    .split('/')
    .map((seg) => seg.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))
    .join('/')
  return new RegExp(`(^|/)${corps}$`)
}

/** Le document de la fiche qu'est un chemin écrit, s'il en est un. */
function documentDe(etat: EtatFil, chemin: string, ecrit: string, ev: Omit<Evenement, 'genre' | 'texte'>): Evenement[] {
  const propre = chemin.replace(/^(\.\.?\/)+/, '')
  const d = etat.documents.find((x) => motifChemin(x.motif).test(propre))
  if (!d) return []
  let taches: number | undefined
  if (d.compter && ecrit)
    try {
      taches = compter(horsCode(ecrit), d.compter) || undefined
    } catch {
      /* un motif faux ne coûte que le compte */
    }
  return [{ ...ev, genre: 'document', texte: propre, libelle: d.libelle, chemin: propre, ...(taches ? { taches } : {}) }]
}

/**
 * Les fichiers qu'une commande écrit par redirection (`cat > docs/plan.md <<EOF`).
 * Un chemin qui passe par une variable ou vers `/dev` ne se lit pas : ignoré.
 */
export function redirections(commande: string): string[] {
  const out: string[] = []
  for (const m of commande.matchAll(/(?:^|[\s;&|(])(?:\d?>>?|&>)\s*(['"]?)([^\s'";&|<>()]+)\1/g)) {
    const c = m[2]
    if (c.includes('$') || c.startsWith('/dev/') || c.startsWith('&')) continue
    out.push(c)
  }
  return out
}

/** Une sortie de test sans échec visible. Un « 0 failed » n'en est pas un. */
export function testOk(sortie: string, erreur: boolean): boolean {
  if (erreur) return false
  const t = sortie.replace(/\b0\s+(failed|failures?|errors?|failing)\b/gi, '')
  return !/\bfail(s|ed|ing|ures?)?\b|\berrors?\b|✗|✘|\s-[1-9]\d*:/i.test(t)
}

/** La réponse que porte le résultat d'une question : ses lignes « Réponse : … », ou les réponses d'AskUserQuestion. */
function reponseDe(r: unknown, contenu: unknown): string {
  const o = (r ?? {}) as Ligne
  if (o.answers && typeof o.answers === 'object' && !Array.isArray(o.answers))
    return Object.values(o.answers as Record<string, unknown>).map(String).join(' · ')
  const t = texteDe(contenu) || texteDe(r)
  const lignes = [...t.matchAll(/^\s*R[ée]ponse\s*:\s*(.+)$/gim)].map((m) => m[1].trim())
  return lignes.length > 0 ? lignes.join(' · ') : premiereLigne(t)
}

/**
 * Fait avancer l'état d'une ligne de transcription, et rend les événements
 * qu'elle porte. Une ligne illisible est ignorée : une vue incomplète vaut
 * mieux qu'un écran vide.
 */
export function avaler(etat: EtatFil, brut: string, reperes: Repere[] = []): Evenement[] {
  if (brut.trim() === '') return []
  let d: Ligne
  try {
    d = JSON.parse(brut) as Ligne
  } catch {
    return []
  }
  const quand = String(d.timestamp ?? '')
  const message = d.message as { content?: unknown } | undefined
  const sousAgent = d.isSidechain === true && typeof d.agentId === 'string'
  const agent = sousAgent
    ? (etat.noms.get(d.agentId as string) ?? `agent·${String(d.agentId).slice(0, 4)}`)
    : 'main'
  const racines = [etat.racine, String(d.cwd ?? '')]

  if (d.type === 'continued-in' && typeof d.continuedInSessionId === 'string') {
    etat.suite = d.continuedInSessionId
    return []
  }

  // Un redémarrage : les sous-agents de l'ancien processus sont morts avec lui.
  // Pas un compactage, qui continue dans le même processus.
  const pj = d.attachment as Ligne | undefined
  if (
    d.type === 'attachment' &&
    pj?.hookEvent === 'SessionStart' &&
    !String(pj.hookName ?? '').endsWith(':compact') &&
    !sousAgent
  ) {
    return [...etat.lances.keys()].flatMap((appel) => finir(etat, appel, quand, 'arrêté avec la session'))
  }

  const out: Evenement[] = []

  if (d.type === 'assistant' && Array.isArray(message?.content)) {
    for (const c of message.content as Ligne[]) {
      if (c?.type === 'text') {
        const t = String(c.text ?? '')
        const r = reperer(etat, t, reperes, { quand, agent })
        out.push(...r)
        // Les textes de la session principale seulement : ceux des sous-agents
        // sont leur rapport, qui arrive déjà par la fin du sous-agent.
        const l = premiereLigne(t)
        if (!sousAgent && l && r.length === 0) out.push({ quand, agent, genre: 'texte', texte: court(l, 140) })
        continue
      }
      if (c?.type !== 'tool_use') continue
      const nom = String(c.name ?? '')
      const appel = String(c.id ?? '')
      const e = (c.input ?? {}) as Ligne
      if (OUTILS_AGENT.has(nom)) {
        if (!appel || etat.lances.has(appel)) continue
        const description = String(e.description ?? '')
        const l: Lance = { appel, agent: null, nom: nommer(etat, String(e.subagent_type ?? ''), description), fini: false }
        etat.lances.set(appel, l)
        const modele = typeof e.model === 'string' ? e.model : ''
        out.push({
          quand,
          agent: l.nom,
          genre: 'lance',
          texte: `lancé${modele ? ` (${modele})` : ''}${description ? ` — ${court(description, 100)}` : ''}`,
          appel,
          sorte: String(e.subagent_type ?? ''),
          modele,
          description,
        })
      } else if (nom === 'Skill') {
        out.push({ quand, agent, genre: 'skill', texte: String(e.skill ?? '') })
      } else if (nom === 'Bash') {
        const commande = String(e.command ?? '')
        etat.bash.set(appel, commande)
        // Un `cd <dossier> &&` (ou `;`) en tête ne dit rien de ce que fait la commande.
        const vue = premiereLigne(commande).replace(/^cd\s+("[^"]*"|[^\s;&]+)\s*(&&|;)\s*/, '')
        out.push({ quand, agent, genre: 'bash', texte: court(vue, 100) })
        out.push(...reperer(etat, commande, reperes, { quand, agent }))
        // Un document écrit par redirection : `cat > docs/…/plan.md <<'EOF'`.
        for (const c of redirections(commande)) out.push(...documentDe(etat, relatif(c, racines), commande, { quand, agent }))
      } else if (OUTILS_ECRITURE.has(nom)) {
        const chemin = String(e.file_path ?? e.notebook_path ?? '')
        const ecrit = [
          e.content,
          e.new_string,
          e.new_source,
          ...(Array.isArray(e.edits) ? (e.edits as Ligne[]).map((x) => x?.new_string) : []),
        ]
          .filter((x) => typeof x === 'string')
          .join('\n')
        if (chemin) {
          out.push({ quand, agent, genre: 'ecrit', texte: relatif(chemin, racines) })
          // Le compte des tâches ne vaut que pour un fichier écrit en entier.
          out.push(...documentDe(etat, relatif(chemin, racines), nom === 'Write' ? ecrit : '', { quand, agent }))
        }
        out.push(...reperer(etat, ecrit, reperes, { quand, agent }))
      } else if (nom.endsWith('__demo_plan')) {
        const n = Array.isArray(e.etapes) ? e.etapes.length : 0
        out.push({ quand, agent, genre: 'verification', texte: 'Plan de vérification', n: 0, etapes: n })
      } else if (nom.endsWith('__demo_etape')) {
        out.push({
          quand,
          agent,
          genre: 'verification',
          texte: court(premiereLigne(String(e.note ?? '')), 140),
          n: Number(e.n) || 0,
          statut: String(e.statut ?? ''),
        })
      } else if (nom === 'AskUserQuestion' || nom.endsWith('__demander')) {
        const qs = Array.isArray(e.questions) ? (e.questions as Ligne[]) : []
        const titres = qs.map((q) => String(q?.header || q?.question || '').trim()).filter(Boolean)
        if (appel) etat.questions.add(appel)
        out.push({ quand, agent, genre: 'question', texte: court(titres.join(' · ') || 'question', 140), appel })
      }
    }
    return out
  }

  if (d.type === 'queue-operation' && d.operation === 'enqueue')
    for (const n of notifications(String(d.content ?? '')))
      out.push(...finir(etat, n.appel, quand, n.statut !== 'completed' ? n.statut : '', n.duree, n.jetons))

  if (d.type === 'user') {
    for (const n of notifications(texteDe(message?.content)))
      out.push(...finir(etat, n.appel, quand, n.statut !== 'completed' ? n.statut : '', n.duree, n.jetons))
    if (Array.isArray(message?.content))
      for (const c of message.content as Ligne[]) {
        if (c?.type !== 'tool_result') continue
        const appel = String(c.tool_use_id ?? '')
        const r = (d.toolUseResult ?? {}) as Ligne
        const l = etat.lances.get(appel)
        if (l) {
          // Lancé en fond : le résultat dit seulement qu'il est parti.
          if (r.isAsync === true || r.status === 'async_launched') {
            if (typeof r.agentId === 'string') lier(etat, r.agentId, appel)
          } else {
            const duree = typeof r.totalDurationMs === 'number' ? r.totalDurationMs : null
            const jetons = typeof r.totalTokens === 'number' ? r.totalTokens : null
            out.push(...finir(etat, appel, quand, c.is_error ? 'en erreur' : '', duree, jetons))
          }
          continue
        }
        if (etat.questions.has(appel)) {
          etat.questions.delete(appel)
          const rep = reponseDe(d.toolUseResult, c.content)
          if (rep) out.push({ quand, agent, genre: 'reponse', texte: court(rep, 140), appel })
          continue
        }
        const commande = etat.bash.get(appel)
        if (commande !== undefined) {
          etat.bash.delete(appel)
          const sortie = typeof r.stdout === 'string' ? `${r.stdout}\n${String(r.stderr ?? '')}` : texteDe(c.content)
          const k = commitDe(commande, sortie)
          if (k)
            out.push({ quand, agent, genre: 'commit', texte: k.sujet ? `${k.hash} ${court(k.sujet, 100)}` : k.hash, hash: k.hash })
          // « Une commande dont le texte contient test » : assez pour un résumé.
          if (/test/i.test(commande))
            out.push({ quand, agent, genre: 'test', texte: court(premiereLigne(commande), 100), ok: testOk(sortie, c.is_error === true) })
        }
      }
  }
  return out
}

/** Les événements de lignes de transcription, dans l'ordre. */
export function evenements(lignes: string[], reperes: Repere[] = [], etat: EtatFil = nouvelEtat()): Evenement[] {
  return lignes.flatMap((l) => avaler(etat, l, reperes))
}

/** Le nombre de sous-agents encore au travail. */
export const sousAgentsActifs = (etat: EtatFil): number =>
  [...etat.lances.values()].filter((l) => !l.fini).length
