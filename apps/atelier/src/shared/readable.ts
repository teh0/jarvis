import { t } from './i18n/index.js'
import type { ThreadEvent } from './thread.js'
import { leadsPhase, stepOfSkill } from './phases.js'

/**
 * A session's thread (`events`) laid out in chapters: a skill invoked by the
 * main session opens a chapter; whatever comes before the first one goes into
 * "Préparation". Each chapter keeps the subagents launched in it. A ticket's
 * screen draws its phases from them (the graph on top, the tokens gauge).
 *
 * Nothing here knows a workflow: Claude Code knows skills and subagents for
 * all of them. One rule for a ticket's phases: a phase is a skill. The session
 * loads one: that's its phase. It sends fresh eyes (a subagent loading review,
 * foundation-update or demo): their phase opens. Any other subagent helps the
 * phase at work — drawn on its own line when its skill is another phase's
 * (passages.ts), plain when it has none. Nothing reads words.
 */

/** A subagent, as a phase's hover shows it. */
export type SubagentCard = {
  name: string
  /** the `Agent` call that launched it: its own transcript is read by it (the chat's card, the ticket's Progression) */
  callId: string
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
  /** the first skill it loaded (`jarvis:implement`…): what kind of work it does; '' if none */
  skill: string
}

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
  /** the subagents launched in it, in launch order */
  cards: SubagentCard[]
}

/** "jarvis:plan" → "Plan" per the stage table, else "plan". */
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
    /** a ticket's phases (phases.ts): a subagent whose skill belongs to a later phase opens it */
    phases?: boolean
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

  // Each subagent's skill, known once it loads it: what phase its work is for.
  const skillOf = new Map<string, string>()
  for (const e of thread) if (e.kind === 'skill' && e.agent !== 'main' && !skillOf.has(e.agent)) skillOf.set(e.agent, e.text)

  const chapters: Chapter[] = []
  // The last moment the main session worked in each chapter, by key.
  const lastAt = new Map<string, string>()
  const cards = new Map<string, SubagentCard>()

  const openChapter = (at: string, skill: string | null, label?: string): Chapter => {
    const c: Chapter = {
      key: `${chapters.length}:${skill ?? label ?? ''}`,
      label: label ?? (skill ? stageLabel(skill, o.stageLabels) : t('readable.preparation')),
      skill,
      startedAt: at,
      endedAt: at,
      inProgress: false,
      cards: [],
    }
    chapters.push(c)
    return c
  }
  const currentChapter = (at: string): Chapter => chapters.at(-1) ?? openChapter(at, null)

  for (const e of thread) {
    if (e.kind === 'skill' && e.agent === 'main' && o.orchestrators?.includes(e.text)) continue
    if (e.kind === 'skill' && e.agent === 'main') {
      const c = chapters.at(-1)
      // An orchestrator's opening work, gathered under « Préparation »: the first real skill takes it over.
      if (o.orchestrators?.length && c && chapters.length === 1 && c.skill === null && c.label === t('readable.preparation')) {
        c.skill = e.text
        c.label = stageLabel(e.text, o.stageLabels)
        const last = lastAt.get(c.key)
        lastAt.delete(c.key)
        c.key = `0:${e.text}`
        if (last) lastAt.set(c.key, last)
        continue
      }
      openChapter(e.at, e.text)
      continue
    }
    if (e.kind === 'launched') {
      const card: SubagentCard = {
        name: e.agent,
        callId: e.callId ?? '',
        agentType: e.agentType ?? '',
        model: e.model ?? '',
        description: e.description ?? '',
        startedAt: e.at,
        endedAt: null,
        status: '',
        result: '',
        duration: null,
        tokens: null,
        skill: '',
      }
      cards.set(e.agent, card)
      // Fresh eyes lead their phase: the review during Code, or again after the person's test.
      const skill = skillOf.get(e.agent) ?? ''
      if (o.phases && leadsPhase(skill) && stepOfSkill(skill) !== stepOfSkill(chapters.at(-1)?.skill ?? '')) openChapter(e.at, skill)
      currentChapter(e.at).cards.push(card)
      continue
    }
    const card = e.agent === 'main' ? undefined : cards.get(e.agent)
    // The first skill a subagent loads says what work it does (an implementer sent by the review).
    if (e.kind === 'skill' && card && !card.skill) card.skill = e.text
    if (e.kind === 'finished' && card) {
      card.endedAt = e.at
      card.status = e.status ?? ''
      const elapsed = Date.parse(e.at) - Date.parse(card.startedAt)
      card.duration = e.duration ?? (Number.isFinite(elapsed) ? Math.max(0, elapsed) : null)
      card.tokens = e.tokens ?? null
      card.result = e.result ?? ''
      continue
    }
    // What a subagent does stays its own; a read never opens a chapter.
    if (card || e.kind === 'activity') continue
    lastAt.set(currentChapter(e.at).key, e.at)
  }

  // Each chapter's times and state.
  chapters.forEach((c, i) => {
    const next = chapters[i + 1]
    const times = [lastAt.get(c.key) ?? c.startedAt, ...c.cards.map((x) => x.endedAt ?? x.startedAt)]
    c.endedAt = next ? next.startedAt : times.reduce((a, b) => (b > a ? b : a), c.startedAt)
    c.inProgress = c.cards.some((x) => x.endedAt === null) || (!next && o.busy === true)
  })
  return chapters
}
