import { existsSync, readFileSync, statSync, watch, type FSWatcher } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

/**
 * Git's state told when it changes, never asked for on a timer (Theo, 2026-11-06: « comment fait WebStorm pour afficher
 * l'état git en temps réel ? », « faisons ça bien une bonne fois pour toutes »): as an IDE does, the system's own file
 * events (FSEvents on the Mac, through `fs.watch`) on the folder and on git's own files — HEAD, the index, the refs —,
 * whoever made the change: a session, the person in their editor, a terminal. One watcher per folder however many
 * screens show it; a burst of writes is told once, when it settles. A worktree's HEAD and index live in the main
 * repo's `.git/worktrees/<name>/`, its refs in the main repo's: both are watched too.
 *
 * Git's own reads must not write: the commands Jarvis runs while reading (status) are given `GIT_OPTIONAL_LOCKS=0`
 * (repo.ts), or each read would touch the index and wake the watcher again.
 */

/** Folders whose writes say nothing of the repo's state: dependencies, builds, caches, an editor's own. */
const NOISE = new Set(['node_modules', '.next', '.nuxt', '.turbo', '.cache', '.parcel-cache', '.vite', 'dist', 'build', 'out', 'coverage', '.expo', 'Pods', 'DerivedData', '.gradle', 'target', '.venv', '__pycache__', '.idea', '.vscode'])

/** Git's own files that say its state moved: the branch, the index, the commits, a merge or a rebase under way. */
const telling = (rel: string): boolean => /^(HEAD|ORIG_HEAD|MERGE_HEAD|CHERRY_PICK_HEAD|REBASE_HEAD|index|packed-refs)$/.test(rel) || rel.startsWith(`refs${sep}`) || rel.startsWith('refs/')

/** A change in the folder, by its path from it: is it one the repo's state can move with? */
export function meaningful(rel: string): boolean {
  if (!rel) return true
  const parts = rel.split(/[\\/]/)
  if (parts[0] === '.git') return telling(parts.slice(1).join('/'))
  if (parts.some((p) => NOISE.has(p))) return false
  return !parts.at(-1)?.endsWith('.DS_Store')
}

/** Where a folder's git keeps its HEAD and index, and its refs: the same `.git` for a repo, two places for a worktree. */
export function gitDirsOf(root: string): { own: string; common: string } | null {
  const dot = join(root, '.git')
  if (!existsSync(dot)) return null
  if (statSync(dot).isDirectory()) return { own: dot, common: dot }
  const line = /^gitdir:\s*(.+)$/m.exec(readFileSync(dot, 'utf8'))?.[1]?.trim()
  if (!line) return null
  const own = isAbsolute(line) ? line : resolve(root, line)
  const commondir = join(own, 'commondir')
  const common = existsSync(commondir) ? resolve(own, readFileSync(commondir, 'utf8').trim()) : own
  return { own, common }
}

type Folder = { listeners: Set<() => void>; watchers: FSWatcher[]; timer?: ReturnType<typeof setTimeout>; first: number }

export type GitWatch = {
  /** Told each time the folder's git state may have moved; the returned function lets go. */
  subscribe: (root: string, listener: () => void) => () => void
  /** Every watcher closed (Jarvis quitting). */
  close: () => void
}

/** `settle`: how long writes must pause before it is told; `most`: how long a burst of writes may delay it at most. */
export function gitWatch({ settle = 300, most = 2000 }: { settle?: number; most?: number } = {}): GitWatch {
  const folders = new Map<string, Folder>()

  const tell = (f: Folder): void => {
    f.timer = undefined
    f.first = 0
    for (const l of f.listeners) l()
  }
  const changed = (f: Folder): void => {
    const now = Date.now()
    if (!f.first) f.first = now
    clearTimeout(f.timer)
    f.timer = setTimeout(() => tell(f), now - f.first >= most ? 0 : settle)
  }

  const open = (root: string, f: Folder): void => {
    const on = (filter: (rel: string) => boolean) => (_: string, name: string | Buffer | null) => {
      const rel = name ? String(name) : ''
      if (filter(rel)) changed(f)
    }
    const add = (path: string, recursive: boolean, filter: (rel: string) => boolean): void => {
      try {
        const w = watch(path, { recursive, persistent: false }, on(filter))
        w.on('error', () => undefined)
        f.watchers.push(w)
      } catch {
        // gone, or not a folder: nothing to watch there
      }
    }
    add(root, true, meaningful)
    const dirs = gitDirsOf(root)
    // A worktree: its git lives outside the folder — its HEAD and index in its own, the refs in the main repo's.
    if (dirs && relative(root, dirs.own).startsWith('..')) {
      add(dirs.own, false, (rel) => !rel || /^(HEAD|ORIG_HEAD|MERGE_HEAD|index)$/.test(rel))
      add(dirs.common, true, (rel) => !rel || rel === 'packed-refs' || rel.startsWith('refs'))
    }
  }

  return {
    subscribe: (root, listener) => {
      const key = resolve(root)
      let f = folders.get(key)
      if (!f) {
        f = { listeners: new Set(), watchers: [], first: 0 }
        folders.set(key, f)
        open(key, f)
      }
      f.listeners.add(listener)
      const mine = f
      return () => {
        mine.listeners.delete(listener)
        if (mine.listeners.size > 0 || folders.get(key) !== mine) return
        clearTimeout(mine.timer)
        for (const w of mine.watchers) w.close()
        folders.delete(key)
      }
    },
    close: () => {
      for (const f of folders.values()) {
        clearTimeout(f.timer)
        for (const w of f.watchers) w.close()
      }
      folders.clear()
    },
  }
}
