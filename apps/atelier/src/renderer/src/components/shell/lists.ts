import type { HomeData } from '../../../../shared/home'
import type { DiscussionState } from '../../../../shared/discussion'
import { twinSuffixes } from '../../../../shared/discussionTwins'
import { titleKey } from '../../../../shared/discussionTitle.mjs'

/** A discussion as the shell lists it: one that never became a mission, with its project's name; `twin` what tells it
 *  apart from another of its project showing the same title (« 3 nov. »), '' when its title is its own. */
export type Talk = { session: string; project: string; projectName: string; title: string; created_at: string; updated_at: string; state: DiscussionState; twin: string; /** its last words (shared/lastSaid.ts), '' before any */ excerpt: string }

/** The discussions as main lists them, those of a known project that never became missions, each with its twin mark. */
export function listedTalks(discussions: Omit<Talk, 'projectName' | 'twin'>[], projects: { path: string; name: string }[], missionSessions: Set<string>): Talk[] {
  const kept = discussions.flatMap((d) => {
    const p = projects.find((x) => x.path === d.project)
    return p && !missionSessions.has(d.session) ? [{ ...d, projectName: p.name }] : []
  })
  const twins = twinSuffixes(kept)
  return kept.map((d) => ({ ...d, twin: twins.get(d.session) ?? '' }))
}

/** A channel on Home's column: a mission or a discussion of any project. */
export type HomeChannel = { key: string; kind: 'mission' | 'discussion'; project: string; projectName: string; session: string; title: string; twin?: string; waiting: number; working: boolean }

/** How many things wait on you in one session: its mission's waits, or the discussion's question. */
export const waitingOn = (home: HomeData | null, talks: Talk[], session: string): number =>
  (home?.waiting ?? []).filter((w) => w.session === session).length + (talks.some((d) => d.session === session && d.state === 'asks') ? 1 : 0)

/** Whether a session waits on you or works — its mission's brain or agents, or the discussion's turn: what keeps its tab at a launch. */
export const busyIn = (home: HomeData | null, talks: Talk[], session: string): boolean =>
  waitingOn(home, talks, session) > 0 ||
  talks.some((d) => d.session === session && d.state === 'working') ||
  !!home?.missions.some((m) => m.session === session && (m.state === 'working' || m.state === 'asks' || m.status === 'running'))

/** How many things wait on you in a project: the red count on its square. */
export const waitingIn = (home: HomeData | null, talks: Talk[], project: string): number =>
  (home?.waiting ?? []).filter((w) => w.project === project).length + talks.filter((d) => d.project === project && d.state === 'asks').length

/**
 * Home's column, every project at once, by state (GLOSSARY.md, 'The screen'): what waits on you, what I am doing,
 * and the rest — missions not done, then discussions by their last move —, a dozen at most.
 */
export function homeGroups(home: HomeData | null, talks: Talk[]): { waiting: HomeChannel[]; running: HomeChannel[]; recent: HomeChannel[] } {
  const missions = missionChannels(home, talks, (m) => m.status !== 'done')
  const discussions: HomeChannel[] = [...talks]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map(talkChannel)
  const all = [...missions, ...discussions]
  return {
    waiting: all.filter((s) => s.waiting > 0),
    running: all.filter((s) => s.waiting === 0 && s.working),
    recent: all.filter((s) => s.waiting === 0 && !s.working).slice(0, 12),
  }
}

/**
 * The sidebar's « Favoris » (2026-12-09): the conversations marked, in the order they were — a done mission among them —;
 * one no longer listed (deleted, its project gone) left out.
 */
export function favoriteChannels(home: HomeData | null, talks: Talk[], favorites: readonly string[]): HomeChannel[] {
  const all = [...missionChannels(home, talks, () => true), ...talks.map(talkChannel)]
  return favorites.flatMap((session) => all.filter((c) => c.session === session).slice(0, 1))
}

const talkChannel = (d: Talk): HomeChannel => ({ key: d.session, kind: 'discussion', project: d.project, projectName: d.projectName, session: d.session, title: d.title, twin: d.twin, waiting: d.state === 'asks' ? 1 : 0, working: d.state === 'working' })

function missionChannels(home: HomeData | null, talks: Talk[], keep: (m: HomeData['missions'][number]) => boolean): HomeChannel[] {
  return (home?.missions ?? [])
    .filter(keep)
    .map((m) => ({ key: m.id, kind: 'mission', project: m.project, projectName: m.projectName, session: m.session, title: m.title, waiting: waitingOn(home, talks, m.session) + (m.state === 'asks' && !(home?.waiting ?? []).some((w) => w.session === m.session) ? 1 : 0), working: m.state === 'working' || m.status === 'running' }))
}

/** When a conversation last moved, as a list groups it (Linear's « Today », « This week »): from the start of each day. */
export type Period = 'today' | 'yesterday' | 'week' | 'older'
export const PERIODS: Period[] = ['today', 'yesterday', 'week', 'older']

const DAY = 86_400_000

/** A date's period, counted in local days: today, yesterday, the five days before, then older. */
export function periodOf(date: string, now = new Date()): Period {
  const at = new Date(date).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (!(at >= today - 6 * DAY)) return 'older'
  return at >= today ? 'today' : at >= today - DAY ? 'yesterday' : 'week'
}

/** A list cut into its periods, in their order, each in the list's own order; an empty period is left out. */
export function byPeriod<T>(items: readonly T[], dateOf: (x: T) => string, now = new Date()): { period: Period; items: T[] }[] {
  return PERIODS.map((period) => ({ period, items: items.filter((x) => periodOf(dateOf(x), now) === period) })).filter((g) => g.items.length > 0)
}

/** Whether what is typed in a list's filter is found in one of its texts, its case, accents and punctuation aside. */
export function matchesFilter(query: string, ...texts: (string | undefined)[]): boolean {
  const q = titleKey(query)
  return !q || texts.some((x) => titleKey(x).includes(q))
}
