import type { HomeData } from '../../../../shared/home'
import type { DiscussionState } from '../../../../shared/discussion'

/** A discussion as the shell lists it: one that never became a mission, with its project's name. */
export type Talk = { session: string; project: string; projectName: string; title: string; updated_at: string; state: DiscussionState }

/** A channel on Accueil's column: a mission or a discussion of any project. */
export type HomeChannel = { key: string; kind: 'mission' | 'discussion'; project: string; projectName: string; session: string; title: string; waiting: number; working: boolean }

/** How many things wait on you in one session: its mission's waits, or the discussion's question. */
export const waitingOn = (home: HomeData | null, talks: Talk[], session: string): number =>
  (home?.waiting ?? []).filter((w) => w.session === session).length + (talks.some((d) => d.session === session && d.state === 'asks') ? 1 : 0)

/** How many things wait on you in a project: the red count on its square. */
export const waitingIn = (home: HomeData | null, talks: Talk[], project: string): number =>
  (home?.waiting ?? []).filter((w) => w.project === project).length + talks.filter((d) => d.project === project && d.state === 'asks').length

/**
 * Accueil's column, every project at once, by state (GLOSSARY.md, « L'écran »): what waits on you, what I am doing,
 * and the rest — missions not done, then discussions by their last move —, a dozen at most.
 */
export function homeGroups(home: HomeData | null, talks: Talk[]): { waiting: HomeChannel[]; running: HomeChannel[]; recent: HomeChannel[] } {
  const missions: HomeChannel[] = (home?.missions ?? [])
    .filter((m) => m.status !== 'done')
    .map((m) => ({ key: m.id, kind: 'mission', project: m.project, projectName: m.projectName, session: m.session, title: m.title, waiting: waitingOn(home, talks, m.session) + (m.state === 'asks' && !(home?.waiting ?? []).some((w) => w.session === m.session) ? 1 : 0), working: m.state === 'working' || m.status === 'running' }))
  const discussions: HomeChannel[] = [...talks]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((d) => ({ key: d.session, kind: 'discussion', project: d.project, projectName: d.projectName, session: d.session, title: d.title, waiting: d.state === 'asks' ? 1 : 0, working: d.state === 'working' }))
  const all = [...missions, ...discussions]
  return {
    waiting: all.filter((s) => s.waiting > 0),
    running: all.filter((s) => s.waiting === 0 && s.working),
    recent: all.filter((s) => s.waiting === 0 && !s.working).slice(0, 12),
  }
}
