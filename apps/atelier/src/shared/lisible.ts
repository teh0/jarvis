import type { ThreadEvent } from './fil.js'

/**
 * La vue lisible d'une session : son fil (`evenements`) rangé en trois niveaux.
 *
 * 1. Les **chapitres** : une skill invoquée par la session principale ouvre un
 *    chapitre ; ce qui précède la première va dans « Préparation ».
 * 2. Les **cartes** : un sous-agent, dans le chapitre où il a été lancé.
 * 3. Le **détail** : commandes, lectures, fichiers, replié sous son chapitre ou
 *    sous sa carte.
 *
 * Ce qui compte remonte sans déplier : questions, décisions, commits, documents
 * du workflow. Rien ici ne connaît un workflow : skills et sous-agents, Claude
 * Code les connaît pour tous. La fiche n'apporte que des libellés (`etapes`) et
 * des repères, tous deux facultatifs (décisions 011 et 014).
 */

export type Role = 'implementation' | 'relecture' | 'autre'

/** Un sous-agent, tel que sa carte le montre. */
export type SubagentCard = {
  name: string
  role: Role
  agentType: string
  model: string
  description: string
  startedAt: string
  /** l'heure de sa fin, nulle tant qu'il travaille */
  endedAt: string | null
  /** son issue quand il n'a pas fini normalement (« arrêté avec la session ») */
  status: string
  duration: number | null
  tokens: number | null
  /** les fichiers qu'il a écrits, sans doublon */
  files: string[]
  /** ses tests : `ok` si la dernière commande de test n'a pas d'échec visible, `neutre` sinon */
  tests: 'ok' | 'neutre' | null
  /** les hash courts de ses commits */
  commits: string[]
  /** tout ce qu'il a fait, pour le détail */
  actions: ThreadEvent[]
}

/** Ce qui remonte dans un chapitre sans déplier, dans l'ordre du temps. */
export type Highlight =
  | { kind: 'carte'; at: string; card: SubagentCard }
  | { kind: 'question'; at: string; text: string; answer: string | null }
  | { kind: 'commit'; at: string; hash: string; text: string }
  | { kind: 'document'; at: string; label: string; path: string; taskCount: number | null }
  /** la démo : le plan (`n` = 0, `etapes`), puis chaque étape rapportée avec son issue */
  | { kind: 'verification'; at: string; n: number; status: string; text: string; stepCount: number }

export type Chapter = {
  /** stable d'un rafraîchissement à l'autre : le rang et la skill */
  key: string
  /** « Entretien », ou le nom de la skill sans préfixe, ou « Préparation » */
  label: string
  /** le nom technique de la skill ; nul pour la préparation */
  skill: string | null
  startedAt: string
  endedAt: string
  inProgress: boolean
  highlights: Highlight[]
  /** les repères de la fiche (« Ruling: … ») */
  decisions: ThreadEvent[]
  /** le détail de la session principale : commandes, lectures, fichiers, textes */
  actions: ThreadEvent[]
  /** la dernière phrase de la session principale dans ce chapitre */
  lastText: string | null
}

/** Le rôle d'un sous-agent, d'après sa sorte ou sa description. */
export function role(agentType: string, description: string): Role {
  const t = `${agentType} ${description}`.toLowerCase()
  if (/review|relec|relis|verif|vérif|audit|check|critique/.test(t)) return 'relecture'
  if (/implement|impl[ée]ment|code|coder|fix|corrig|build|écri|write|refactor|task|tâche/.test(t))
    return 'implementation'
  return 'autre'
}

/** « superpowers:writing-plans » → « Plan » d'après la table de la fiche, sinon « writing-plans ». */
export function stageLabel(skill: string, stageLabels: Record<string, string> = {}): string {
  const short = skill.split(':').pop() ?? skill
  return stageLabels[short] ?? stageLabels[skill] ?? short
}

/**
 * Range un fil en chapitres. `travaille` : la session principale est en plein
 * tour (le dernier chapitre est alors en cours même sans sous-agent actif).
 */
export function structureChapters(
  events: ThreadEvent[],
  o: { stageLabels?: Record<string, string>; busy?: boolean } = {},
): Chapter[] {
  // Les sous-agents se lisent après la session : on remet l'ordre du temps.
  const thread = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.at.localeCompare(b.e.at) || a.i - b.i)
    .map((x) => x.e)

  const chapters: Chapter[] = []
  const cards = new Map<string, SubagentCard>()
  const questions = new Map<string, Extract<Highlight, { kind: 'question' }>>()

  const openChapter = (at: string, skill: string | null): Chapter => {
    const c: Chapter = {
      key: `${chapters.length}:${skill ?? ''}`,
      label: skill ? stageLabel(skill, o.stageLabels) : 'Préparation',
      skill,
      startedAt: at,
      endedAt: at,
      inProgress: false,
      highlights: [],
      decisions: [],
      actions: [],
      lastText: null,
    }
    chapters.push(c)
    return c
  }
  const currentChapter = (at: string): Chapter => chapters.at(-1) ?? openChapter(at, null)

  for (const e of thread) {
    const card = e.agent === 'main' ? undefined : cards.get(e.agent)

    if (e.kind === 'skill' && e.agent === 'main') {
      openChapter(e.at, e.text)
      continue
    }
    if (e.kind === 'lance') {
      const c: SubagentCard = {
        name: e.agent,
        role: role(e.agentType ?? '', e.description ?? ''),
        agentType: e.agentType ?? '',
        model: e.model ?? '',
        description: e.description ?? '',
        startedAt: e.at,
        endedAt: null,
        status: '',
        duration: null,
        tokens: null,
        files: [],
        tests: null,
        commits: [],
        actions: [],
      }
      cards.set(e.agent, c)
      currentChapter(e.at).highlights.push({ kind: 'carte', at: e.at, card: c })
      continue
    }
    if (e.kind === 'fini' && card) {
      card.endedAt = e.at
      card.status = e.status ?? ''
      const elapsed = Date.parse(e.at) - Date.parse(card.startedAt)
      card.duration = e.duration ?? (Number.isFinite(elapsed) ? Math.max(0, elapsed) : null)
      card.tokens = e.tokens ?? null
      continue
    }
    // Les décisions remontent, d'où qu'elles viennent.
    if (e.kind === 'repere') {
      currentChapter(e.at).decisions.push(e)
      continue
    }
    if (e.kind === 'reponse') {
      const q = e.callId ? questions.get(e.callId) : undefined
      if (q) q.answer = e.text
      continue
    }
    if (e.kind === 'question') {
      const q = { kind: 'question' as const, at: e.at, text: e.text, answer: null }
      if (e.callId) questions.set(e.callId, q)
      currentChapter(e.at).highlights.push(q)
      continue
    }

    if (card) {
      // Ce que fait un sous-agent reste sous sa carte, résumé.
      if (e.kind === 'test') card.tests = e.ok ? 'ok' : 'neutre'
      else if (e.kind === 'ecrit' || e.kind === 'document') {
        const f = e.path ?? e.text
        if (!card.files.includes(f)) card.files.push(f)
        if (e.kind === 'ecrit') card.actions.push(e)
      } else {
        if (e.kind === 'commit' && e.hash) card.commits.push(e.hash)
        card.actions.push(e)
      }
      continue
    }

    const ch = currentChapter(e.at)
    if (e.kind === 'commit') {
      ch.highlights.push({ kind: 'commit', at: e.at, hash: e.hash ?? e.text.split(' ')[0], text: e.text })
    } else if (e.kind === 'verification') {
      ch.highlights.push({
        kind: 'verification',
        at: e.at,
        n: e.n ?? 0,
        status: e.status ?? '',
        text: e.text,
        stepCount: e.stepCount ?? 0,
      })
    } else if (e.kind === 'document') {
      // Un document réécrit dans le même chapitre : sa dernière version seulement.
      const path = e.path ?? e.text
      ch.highlights = ch.highlights.filter((f) => !(f.kind === 'document' && f.path === path))
      ch.highlights.push({ kind: 'document', at: e.at, label: e.label ?? '', path: path, taskCount: e.taskCount ?? null })
    } else if (e.kind !== 'test') {
      ch.actions.push(e)
      if (e.kind === 'texte' && e.agent === 'main') ch.lastText = e.text
    }
  }

  // Les heures et l'état de chaque chapitre.
  chapters.forEach((c, i) => {
    const next = chapters[i + 1]
    const times = [
      c.startedAt,
      ...c.actions.map((a) => a.at),
      ...c.decisions.map((a) => a.at),
      ...c.highlights.flatMap((f) => (f.kind === 'carte' ? [f.at, f.card.endedAt ?? f.at] : [f.at])),
    ].filter(Boolean)
    const lastCommitAt = times.reduce((a, b) => (b > a ? b : a), c.startedAt)
    c.endedAt = next ? next.startedAt : lastCommitAt
    const hasActiveCard = c.highlights.some((f) => f.kind === 'carte' && f.card.endedAt === null)
    c.inProgress = hasActiveCard || (!next && o.busy === true)
  })
  return chapters
}
