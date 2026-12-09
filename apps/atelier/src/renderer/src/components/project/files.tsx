import { useEffect, useRef, useState } from 'react'
import { isBundle, isPlaceholder } from './fileKind'
import { SelectionPlate } from '@/components/ui/selection-plate'
import { useFoldedDirs } from './foldedDirs'
import { branch, type Dir, type TreeCtx } from './fileTree'

/**
 * A file of the explorer: its path, its git mark (U new, M modified, D deleted, I ignored by git, nothing), its time;
 * `dir`, a folder whose content is read when it is opened (an ignored `node_modules`).
 */
export type FolderFile = { path: string; mark: 'U' | 'M' | 'D' | 'I' | ''; changedAt: number; dir?: boolean; /** lines added and removed, in Modifs */ stat?: [number, number] }

/** How long the file just written stays lit, its folders open. */
const FRESH_MS = 6000
/** How long after your last scroll, click or key in the tree it still counts as browsing: a file written then doesn't move it. */
const BROWSING_MS = 60_000

/**
 * A project's files as an IDE shows them (Theo, 2026-10-16), in the setup as in a ticket: folders that fold, each file
 * with its coloured icon and its git dot, the last touched lit a moment, the one open on the selection's plate. Beside a
 * folder, the session's words when it gave some (its note, its stack's logo). The rows: fileTree.tsx.
 */
export function Explorer({
  files,
  title,
  summary,
  head,
  empty,
  words,
  closed = false,
  deep = false,
  open: opened,
  onOpen,
  cwd,
}: {
  files: FolderFile[]
  title: string
  /** beside the title: a count, what is left to commit */
  summary?: React.ReactNode
  /** the panel's own head in place of the title line (PanelHead) */
  head?: React.ReactNode
  /** said when there is no file */
  empty: string
  /** the session's words, by a folder's full path */
  words?: Map<string, { note: string; stack: string }>
  /** folders start folded (a whole project), rather than open (a setup's few files) */
  closed?: boolean
  /** every folder open, however deep (the changes of a folder: few files, their place read at a glance) */
  deep?: boolean
  /** the file open beside */
  open?: string | null
  onOpen?: (path: string) => void
  /** the folder the files are read from: a file held under the pointer shows its first lines */
  cwd?: string
}): React.JSX.Element {
  const [folded, setFolded] = useState<Set<string>>(new Set())
  // What a folded folder (an ignored `node_modules`) holds, read each time it is opened.
  const inside = useFoldedDirs(cwd)
  // Its motion only from its second image: what is open when it comes does not unfold.
  const [live, setLive] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLive(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // The placeholders that keep an empty folder in git are nobody's reading: the folder says « vide » instead.
  // What git ignores is never the file just written: a tool's log or cache moves all the time.
  const shown = files.filter((f) => !isPlaceholder(f.path) && !f.dir && f.mark !== 'I')
  const root: Dir = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of [...files, ...[...inside.read.values()].flatMap((x) => x.files)]) {
    const parts = f.path.split('/')
    // A folder holding a change says so by a quiet dot.
    const changed = f.mark === 'U' || f.mark === 'M' || f.mark === 'D'
    let d = root
    for (const name of f.dir ? parts : parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name
      if (!d.dirs.has(name)) d.dirs.set(name, { name, path, dirs: new Map(), files: [] })
      d = d.dirs.get(name)!
      if (changed && !(f.dir && d.path === f.path)) d.changed = true
    }
    if (f.dir) {
      d.folded = f.mark
      d.more = inside.read.get(d.path)?.more
    } else if (!isPlaceholder(f.path)) d.files.push(f)
  }
  // The file just written: its folders open by themselves, and it comes into view; let go once its light is out.
  // Not while you browse (Theo, 2026-12-07: « dès qu'un fichier bouge, ça m'enlève de l'endroit où je suis »): a
  // scroll, a click or a key in the tree in the last minute, and the tree stays where you are — the file is lit only.
  const latest = shown.reduce<FolderFile | null>((a, f) => (f.changedAt > (a?.changedAt ?? 0) ? f : a), null)
  const fresh = latest && Date.now() - latest.changedAt < FRESH_MS ? latest.path : ''
  const touched = useRef(0)
  const browsing = (): boolean => Date.now() - touched.current < BROWSING_MS
  const touch = (): void => void (touched.current = Date.now())
  const [follow, setFollow] = useState('')
  const freshRow = useRef<HTMLButtonElement | null>(null)
  const [, letGo] = useState(0)
  useEffect(() => {
    if (!fresh || !latest) return
    // Decided once per file written: the way to it opens and stays open while it's lit, or not at all.
    const followed = !browsing()
    setFollow(followed ? fresh : '')
    if (followed) requestAnimationFrame(() => freshRow.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    const timer = setTimeout(() => letGo((n) => n + 1), latest.changedAt + FRESH_MS - Date.now())
    return () => clearTimeout(timer)
  }, [fresh, latest?.changedAt])

  // A folder's own state: open down to the second level, a bundle (`Ritmo.xcodeproj`) folded, a whole project
  // folded; `folded` holds the folders turned from it, and the way to the file just written stays open.
  const openByDefault = (d: Dir, depth: number): boolean => !closed && (deep || depth < 2) && !isBundle(d.name) && d.folded === undefined
  const ctx: TreeCtx = {
    isOpen: (d, depth) => (fresh !== '' && follow === fresh && fresh.startsWith(`${d.path}/`)) || (folded.has(d.path) ? !openByDefault(d, depth) : openByDefault(d, depth)),
    toggle: (d, open) => {
      if (d.folded !== undefined && !open) inside.open(d.path)
      setFolded((x) => (x.has(d.path) ? new Set([...x].filter((p) => p !== d.path)) : new Set([...x, d.path])))
    },
    read: inside.read,
    words,
    fresh,
    freshRow,
    opened,
    onOpen,
    cwd,
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {head ?? (
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-xs">
          <span className="font-medium text-default">{title}</span>
          {summary}
        </div>
      )}
      <div onWheel={touch} onPointerDown={touch} onKeyDown={touch} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto py-1.5">
        {/* With a head of its own, the head already says it's empty. */}
        {files.length === 0 ? (
          head ? null : <p className="px-4 py-2 text-sm text-muted">{empty}</p>
        ) : (
          <div className="tree relative isolate min-w-0" data-live={live || undefined}>
            <SelectionPlate selector="[aria-current='true']" />
            {branch(root, 0, ctx)}
          </div>
        )}
      </div>
    </div>
  )
}
