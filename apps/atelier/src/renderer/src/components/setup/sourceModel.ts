// What the pages before a project exists decide without drawing: a card's state, the search, the arrows in a grid of
// cards, the trail of a path's pages. Pure, tested (sourceModel.test.ts).
import type { GithubListed } from '../../../../shared/githubRepos'
import type { Kind } from '@/components/setup/kindArt'

/** A repo on this Mac, as `tunnel.repos` lists it. */
export type LocalRepo = { path: string; name: string; touchedAt: number; inJarvis: string | null }

/**
 * A card's state: `free`, one click takes it; `chosen`, already taken for this project; `inJarvis`, a project of Jarvis
 * already — greyed, it can't be taken; `onMac` (GitHub), cloned here already — a click takes the folder, no clone.
 */
export type CardState = 'free' | 'chosen' | 'inJarvis' | 'onMac'

export function localState(r: LocalRepo, chosen: string[]): CardState {
  if (chosen.includes(r.path)) return 'chosen'
  return r.inJarvis ? 'inJarvis' : 'free'
}

export function githubState(r: GithubListed, chosen: string[]): CardState {
  if (r.local && chosen.includes(r.local)) return 'chosen'
  if (r.inJarvis) return 'inJarvis'
  return r.local ? 'onMac' : 'free'
}

/** A text as the search compares it: lower case, no accents. */
const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

/** Whether every word of `query` is in one of `fields` (an empty query matches all). */
export function matches(query: string, fields: string[]): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean)
  const hay = plain(fields.join(' '))
  return words.every((w) => hay.includes(w))
}

/**
 * Where an arrow goes in a grid of cards laid in `cols` columns, some of which can't be taken (`off`, greyed but still
 * in their cell): ← → one card, round; ↑ ↓ one row, staying in the grid — onto a card that can't be taken, the next
 * one that can, the same way; ↑ on the first row says -1: back to the field above. Null for any other key.
 */
export function gridStep(at: number, key: string, off: boolean[], cols: number): number | null {
  const count = off.length
  if (count === 0 || off.every(Boolean)) return null
  const c = Math.max(1, cols)
  const free = (from: number, dir: 1 | -1, round: boolean): number => {
    for (let n = 0, i = from; n < count; n++, i += dir) {
      if (!round && (i < 0 || i >= count)) break
      const k = ((i % count) + count) % count
      if (!off[k]) return k
    }
    return dir > 0 ? at : -1
  }
  if (key === 'ArrowRight') return free(at + 1, 1, true)
  if (key === 'ArrowLeft') return free(at - 1, -1, true)
  if (key === 'ArrowDown') return at + c >= count ? free(count - 1, -1, false) : free(at + c, 1, false)
  if (key === 'ArrowUp') return at - c < 0 ? -1 : free(at - c, -1, false)
  return null
}

/** A page of the paths before the project exists, and what comes after them (`reading`, `setup`, `discussion`). */
export type TrailStep = 'source' | 'clone' | 'others' | 'prepared' | 'reading' | 'apps' | 'name' | 'setup' | 'discussion'

/**
 * A path's pages as its trail draws them (● ● ○): importing, the repo — its clone when it comes from GitHub —, the
 * others, then the reading (or the page of a repo already prepared); creating, the folder then the interview;
 * remaking, the apps, the folder, then the discussion.
 */
export function trailOf(kind: Kind, o: { cloning?: boolean; prepared?: boolean } = {}): TrailStep[] {
  if (kind === 'create') return ['name', 'setup']
  if (kind === 'copycat') return ['apps', 'name', 'discussion']
  return ['source', ...(o.cloning ? (['clone'] as const) : []), 'others', o.prepared ? 'prepared' : 'reading']
}
