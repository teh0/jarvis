// The one sign a conversation wears where it is listed — its tab in the bar at the window's foot, its row in the
// sidebar (Theo, 2026-11-23: « on a du mal à voir les conversations en cours de réflexion ou qui viennent de rendre une
// réponse pas encore vue » ; « dans l'onglet d'une mission, ce serait cool de voir l'état de la mission »).
import { t } from '../../../../shared/i18n'
import type { HomeData, HomeMission } from '../../../../shared/home'
import type { Talk } from '@/components/shell/lists'
import { groupOf, shippedOf, type Group, type Mission } from '@/lib/missions'

/** A mission as its sign reads it: its group (lib/missions.ts) and its tickets shipped out of all. */
export type MissionFacts = { group: Group; shipped: number; total: number }

/**
 * What a conversation's place shows: it waits on you (the red dot), it works (a thin ring turning), it answered while
 * you were elsewhere (an accent dot), a mission's state (its ring at work, frozen at rest, a check once done), or
 * nothing — its icon then.
 */
export type Sign =
  | { kind: 'waiting' }
  | { kind: 'working' }
  | { kind: 'unseen' }
  | { kind: 'mission'; group: 'working' | 'paused' | 'done'; shipped: number; total: number }
  | { kind: 'none' }

/** The sign, in this order: what waits on you, the work, the answer not seen, the mission's state. */
export function signOf({ waiting, working, unseen, mission }: { waiting: boolean; working: boolean; unseen: boolean; mission?: MissionFacts }): Sign {
  if (waiting || mission?.group === 'waiting') return { kind: 'waiting' }
  // A mission at work is its ring, turning: the discussion's spinner never stands for it.
  if (mission?.group === 'working') return { kind: 'mission', group: 'working', shipped: mission.shipped, total: mission.total }
  if (working && !mission) return { kind: 'working' }
  if (unseen) return { kind: 'unseen' }
  if (mission && (mission.group === 'paused' || mission.group === 'done')) return { kind: 'mission', group: mission.group, shipped: mission.shipped, total: mission.total }
  return { kind: 'none' }
}

/** The sign in words, for the place's tooltip; '' when it shows nothing. */
export function signWords(sign: Sign): string {
  switch (sign.kind) {
    case 'waiting':
      return t('shell.tabs.waiting')
    case 'working':
      return t('shell.sign.working')
    case 'unseen':
      return t('shell.sign.unseen')
    case 'mission':
      if (sign.group === 'paused') return t('shell.sign.paused')
      if (sign.group === 'done') return t('shell.sign.done')
      return sign.total > 0 ? `${t('shell.sign.mission')} · ${t('shell.sign.shipped', { count: sign.shipped, total: sign.total })}` : t('shell.sign.mission')
    default:
      return ''
  }
}

/** A mission's facts, from its own page's reading. */
export const missionFacts = (m: Mission): MissionFacts => ({ group: groupOf(m), ...shippedOf(m) })

/** A mission's facts as Home lists it, every project's, when its project's missions are not read (folded in the sidebar). */
export function homeMissionFacts(m: HomeMission): MissionFacts {
  const group: Group = m.status === 'paused' ? 'paused' : m.state === 'asks' ? 'waiting' : m.status === 'done' ? 'done' : m.state === 'working' || m.status === 'running' ? 'working' : 'discussion'
  return { group, shipped: m.shipped, total: m.total }
}

/** A conversation's turn, as read each time the lists come: whether it works, its last words (a discussion's). */
export type Turn = { kind: 'discussion' | 'mission'; working: boolean; said: string }

/** Every conversation's turn: a discussion by its state and last words, a mission by its brain. */
export function turnsOf(home: HomeData | null, talks: Talk[]): Record<string, Turn> {
  const turns: Record<string, Turn> = {}
  for (const d of talks) turns[d.session] = { kind: 'discussion', working: d.state === 'working', said: d.excerpt }
  for (const m of home?.missions ?? []) turns[m.session] = { kind: 'mission', working: m.state === 'working', said: '' }
  return turns
}

/**
 * The conversations whose turn ended between two readings: the work stopped, or new last words came while it rests.
 * Only one read both times, as the same kind — never at the first reading, nor as a discussion turns into a mission.
 */
export function endedTurns(before: Record<string, Turn> | null, now: Record<string, Turn>): string[] {
  if (!before) return []
  return Object.entries(now)
    .filter(([session, x]) => {
      const was = before[session]
      return !!was && was.kind === x.kind && !x.working && (was.working || was.said !== x.said)
    })
    .map(([session]) => session)
}
