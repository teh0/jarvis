import { t } from './i18n/index.js'
import type { ThreadEvent } from './thread.js'

/**
 * A session's readable view: its thread (`events`) laid out on three levels.
 *
 * 1. **Chapters**: a skill invoked by the main session opens a chapter;
 *    whatever comes before the first one goes into "Préparation".
 * 2. **Cards**: a subagent, in the chapter where it was launched.
 * 3. **Detail**: commands, reads, files, collapsed under its chapter or
 *    under its card.
 *
 * What matters surfaces without expanding: questions, decisions, commits,
 * workflow documents. Nothing here knows a workflow: Claude Code knows skills
 * and subagents for all of them. The workflow sheet only brings labels
 * (`stageLabels`) and markers, both optional (decisions 011 and 014).
 */

export type Role = 'implementation' | 'review' | 'other'

/** A subagent, as its card shows it. */
export type SubagentCard = {
  name: string
  role: Role
  agentType: string
  model: string
  description: string
  startedAt: string
  /** when it ended, null while it works */
  endedAt: string | null
  /** its outcome when it didn't finish normally ("arrêté avec la session") */
  status: string
  /** the first line of its answer: a review's verdict, a demo's outcome */
  result: string
  duration: number | null
  tokens: number | null
  /** the files it wrote, without duplicates */
  files: string[]
  /** its tests: `ok` if the last test command shows no visible failure, `neutre` otherwise */
  tests: 'ok' | 'neutre' | null
  /** its commits' short hashes */
  commits: string[]
  /** everything it did, for the detail */
  actions: ThreadEvent[]
  /** what it did last, newest last (reads included): the live view's feed */
  recent: ThreadEvent[]
}

/** What surfaces in a chapter without expanding, in time order. */
export type Highlight =
  | { kind: 'card'; at: string; card: SubagentCard }
  | { kind: 'question'; at: string; text: string; answer: string | null }
  | { kind: 'commit'; at: string; hash: string; text: string }
  | { kind: 'document'; at: string; label: string; path: string; taskCount: number | null }
  /** the demo: the plan (`n` = 0, `stepCount`), then each reported step with its outcome */
  | { kind: 'verification'; at: string; n: number; status: string; text: string; stepCount: number }

export type Chapter = {
  /** stable across refreshes: the rank and the skill */
  key: string
  /** "Entretien", or the skill name without prefix, or "Préparation" */
  label: string
  /** the skill's technical name; null for the preparation */
  skill: string | null
  startedAt: string
  endedAt: string
  inProgress: boolean
  highlights: Highlight[]
  /** the workflow sheet's markers ("Ruling: …") */
  decisions: ThreadEvent[]
  /** the main session's detail: commands, reads, files, texts */
  actions: ThreadEvent[]
  /** the main session's last sentence in this chapter */
  lastText: string | null
  /** what the main session did last in this chapter, newest last: the live view's feed */
  recent: ThreadEvent[]
}

/** What the live view keeps of an agent's last moves. */
const RECENT = 4
const LIVE_KINDS = new Set(['activity', 'bash', 'wrote', 'commit', 'test', 'verification', 'document'])
const keepRecent = (l: ThreadEvent[], e: ThreadEvent): void => {
  if (!LIVE_KINDS.has(e.kind)) return
  // A test is the command just run, read again: it takes its place, not a second line.
  if (e.kind === 'test' && l.at(-1)?.kind === 'bash' && l.at(-1)?.text === e.text) l.pop()
  l.push(e)
  if (l.length > RECENT) l.shift()
}

/** A subagent's role, from its type or description. */
export function role(agentType: string, description: string): Role {
  const t = `${agentType} ${description}`.toLowerCase()
  if (/review|relec|relis|verif|vérif|audit|check|critique/.test(t)) return 'review'
  if (/implement|impl[ée]ment|code|coder|fix|corrig|build|écri|write|refactor|task|tâche/.test(t))
    return 'implementation'
  return 'other'
}

/** "superpowers:writing-plans" → "Plan" per the workflow sheet's table, else "writing-plans". */
export function stageLabel(skill: string, stageLabels: Record<string, string> = {}): string {
  const short = skill.split(':').pop() ?? skill
  return stageLabels[short] ?? stageLabels[skill] ?? short
}

/**
 * Lays a thread out in chapters. `busy`: the main session is mid-turn (the
 * last chapter is then in progress even without an active subagent).
 */
export function structureChapters(
  events: ThreadEvent[],
  o: {
    stageLabels?: Record<string, string>
    /** a subagent launched under one of these descriptions opens that phase (a ticket carried by jarvis:ticket) */
    subagentStages?: Record<string, string>
    /** skills that drive the others (jarvis:ticket): they open no chapter, and what they do first goes to the next one */
    orchestrators?: string[]
    busy?: boolean
  } = {},
): Chapter[] {
  // Subagents are read after the session: restore time order.
  const thread = events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.at.localeCompare(b.e.at) || a.i - b.i)
    .map((x) => x.e)

  const chapters: Chapter[] = []
  const cards = new Map<string, SubagentCard>()
  const questions = new Map<string, Extract<Highlight, { kind: 'question' }>>()

  const openChapter = (at: string, skill: string | null, label?: string): Chapter => {
    const c: Chapter = {
      key: `${chapters.length}:${skill ?? label ?? ''}`,
      label: label ?? (skill ? stageLabel(skill, o.stageLabels) : t('readable.preparation')),
      skill,
      startedAt: at,
      endedAt: at,
      inProgress: false,
      highlights: [],
      decisions: [],
      actions: [],
      lastText: null,
      recent: [],
    }
    chapters.push(c)
    return c
  }
  const currentChapter = (at: string): Chapter => chapters.at(-1) ?? openChapter(at, null)

  for (const e of thread) {
    const card = e.agent === 'main' ? undefined : cards.get(e.agent)

    // A step handed by Jarvis (decision 021) opens its stage; the skill it
    // loads then names the stage rather than opening another.
    if (e.kind === 'stage' && e.agent === 'main') {
      openChapter(e.at, null, e.text)
      continue
    }
    if (e.kind === 'skill' && e.agent === 'main' && o.orchestrators?.includes(e.text)) continue
    if (e.kind === 'skill' && e.agent === 'main') {
      const c = chapters.at(-1)
      // An orchestrator's opening work, gathered under « Préparation »: the first real skill takes it over.
      if (o.orchestrators?.length && c && chapters.length === 1 && c.skill === null && c.label === t('readable.preparation')) {
        c.skill = e.text
        c.label = stageLabel(e.text, o.stageLabels)
        c.key = `0:${e.text}`
        continue
      }
      if (c && c.skill === null && c.key.endsWith(`:${c.label}`) && c.label !== t('readable.preparation')) c.skill = e.text
      else openChapter(e.at, e.text)
      continue
    }
    if (e.kind === 'launched') {
      const c: SubagentCard = {
        name: e.agent,
        role: role(e.agentType ?? '', e.description ?? ''),
        agentType: e.agentType ?? '',
        model: e.model ?? '',
        description: e.description ?? '',
        startedAt: e.at,
        endedAt: null,
        status: '',
        result: '',
        duration: null,
        tokens: null,
        files: [],
        tests: null,
        commits: [],
        actions: [],
        recent: [],
      }
      cards.set(e.agent, c)
      const stage = o.subagentStages?.[(e.description ?? '').trim()]
      if (stage) openChapter(e.at, null, stage)
      currentChapter(e.at).highlights.push({ kind: 'card', at: e.at, card: c })
      continue
    }
    if (e.kind === 'finished' && card) {
      card.endedAt = e.at
      card.status = e.status ?? ''
      const elapsed = Date.parse(e.at) - Date.parse(card.startedAt)
      card.duration = e.duration ?? (Number.isFinite(elapsed) ? Math.max(0, elapsed) : null)
      card.tokens = e.tokens ?? null
      card.result = e.result ?? ''
      continue
    }
    // Decisions surface, wherever they come from.
    if (e.kind === 'marker') {
      currentChapter(e.at).decisions.push(e)
      continue
    }
    if (e.kind === 'answer') {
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
      keepRecent(card.recent, e)
      if (e.kind === 'activity') continue
      // What a subagent does stays under its card, summarized.
      if (e.kind === 'test') card.tests = e.ok ? 'ok' : 'neutre'
      else if (e.kind === 'wrote' || e.kind === 'document') {
        const f = e.path ?? e.text
        if (!card.files.includes(f)) card.files.push(f)
        if (e.kind === 'wrote') card.actions.push(e)
      } else {
        if (e.kind === 'commit' && e.hash) card.commits.push(e.hash)
        card.actions.push(e)
      }
      continue
    }

    // A read says what the session is doing; it never opens a chapter of its own.
    if (e.kind === 'activity') {
      const last = chapters.at(-1)
      if (last) keepRecent(last.recent, e)
      continue
    }
    const ch = currentChapter(e.at)
    keepRecent(ch.recent, e)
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
      // A document rewritten in the same chapter: its latest version only.
      const path = e.path ?? e.text
      ch.highlights = ch.highlights.filter((f) => !(f.kind === 'document' && f.path === path))
      ch.highlights.push({ kind: 'document', at: e.at, label: e.label ?? '', path, taskCount: e.taskCount ?? null })
    } else if (e.kind !== 'test') {
      ch.actions.push(e)
      if (e.kind === 'text' && e.agent === 'main') ch.lastText = e.text
    }
  }

  // Each chapter's times and state.
  chapters.forEach((c, i) => {
    const next = chapters[i + 1]
    const times = [
      c.startedAt,
      ...c.actions.map((a) => a.at),
      ...c.decisions.map((a) => a.at),
      ...c.highlights.flatMap((f) => (f.kind === 'card' ? [f.at, f.card.endedAt ?? f.at] : [f.at])),
    ].filter(Boolean)
    const lastAt = times.reduce((a, b) => (b > a ? b : a), c.startedAt)
    c.endedAt = next ? next.startedAt : lastAt
    const hasActiveCard = c.highlights.some((f) => f.kind === 'card' && f.card.endedAt === null)
    c.inProgress = hasActiveCard || (!next && o.busy === true)
  })
  return chapters
}
