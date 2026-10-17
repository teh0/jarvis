import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Folder, GitCommitHorizontal, SquareArrowOutUpRight } from '@/components/design/icons'
import { cn } from 'cn'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Copyable, RelativeTime } from '@/components/design/misc'
import type { BranchDiff, ChangedFile, DiffRange } from '../../shared/types'
import { openAtLine, useEditors } from './lib/editors'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/**
 * The Modifs tab: the diff of the ticket's branch, like "Files changed" on a
 * GitHub PR. The totals (commits, `+N −M`) are in the ticket header; they're
 * repeated neither in the tab nor here. The commits since the base, then the
 * files with their `+N −M`, each expandable to its diff; uncommitted changes
 * come separately, and only if there are any. See docs/design/langage.md, "Diff".
 *
 * It's for VERIFYING: the plan says what it will touch, this screen says what
 * actually moved, read by `git` — the same truth the agent sees.
 */
/** Two commits to compare instead of the branch against its base (a release): read by every file below. */
const Range = createContext<DiffRange | undefined>(undefined)

export default function Changes({ cwd, range }: { cwd: string; range?: DiffRange }): React.JSX.Element {
  return (
    <Range.Provider value={range}>
      <BranchChanges cwd={cwd} />
    </Range.Provider>
  )
}

function BranchChanges({ cwd }: { cwd: string }): React.JSX.Element {
  const range = useContext(Range)
  const [d, setD] = useState<BranchDiff | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [picked, setPicked] = useState('')
  const list = useRef<HTMLDivElement>(null)
  // The commits start folded, leaving the diff the room; opened, they stay open for the next screens.
  const [commitsOpen, setCommitsOpen] = useState(() => {
    try {
      return localStorage.getItem('jarvis.changes.commits') === 'open'
    } catch {
      return false
    }
  })
  const toggleCommits = (): void =>
    setCommitsOpen((x) => {
      try {
        localStorage.setItem('jarvis.changes.commits', x ? 'closed' : 'open')
      } catch {
        /* not kept */
      }
      return !x
    })

  useEffect(() => {
    if (!cwd) return
    let alive = true
    const read = (): void => {
      void window.atelier.repoBranchDiff(cwd, range).then((r) => {
        if (!alive) return
        setD(r)
        setLoaded(true)
      })
    }
    read()
    const t = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [cwd, range?.from, range?.to])

  if (!loaded) return <Notice>{t('changes.reading')}</Notice>
  if (!d) return <Notice>{t('changes.noRepo')}</Notice>

  const empty = d.commits.length === 0 && d.files.length === 0 && d.uncommitted.length === 0
  if (empty) return <Notice>{t('changes.nothingChanged', { base: d.base })}</Notice>

  // A click in the tree brings its file to the top of the list, like GitHub's file tree.
  const pick = (key: string): void => {
    setPicked(key)
    list.current?.querySelector(`[data-file="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'start' })
  }
  // Past this many files, each starts folded: its diff is read when opened.
  const unfolded = d.files.length + d.uncommitted.length <= FOLD_PAST

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {d.commits.length > 0 && (
        <div className="max-h-[35%] shrink-0 overflow-y-auto border-b">
          <Section
            title={t('changes.commits')}
            n={d.commits.length}
            note={t('changes.since', { base: d.base })}
            open={commitsOpen}
            onToggle={toggleCommits}
          >
            {commitsOpen && d.commits.map((c) => (
              <div key={c.hash} className="flex h-8 items-center gap-2.5 px-4 hover:bg-accent/50">
                <GitCommitHorizontal className="size-3.5 shrink-0 text-trait" aria-hidden />
                <Copyable text={c.hash} title={t('changes.copyHash')} className="-mx-1 shrink-0">
                  {c.short}
                </Copyable>
                <span className="min-w-0 flex-1 truncate text-ui">{c.subject}</span>
                <RelativeTime date={c.date} />
              </div>
            ))}
          </Section>
        </div>
      )}

      {/* Every changed file with its diff, one under the other; the tree on the right to move through them. */}
      <div className="flex min-h-0 flex-1">
        <div ref={list} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          {d.files.length > 0 && (
            <Section
              title={t('changes.changedFiles')}
              n={d.files.length}
              note={d.commits.length === 0 ? t('changes.since', { base: d.base }) : undefined}
            >
              {d.files.map((f) => (
                <FileDiffPane key={f.path} cwd={cwd} f={f} source="branche" unfolded={unfolded} />
              ))}
            </Section>
          )}
          {d.uncommitted.length > 0 && (
            <Section title={t('changes.uncommitted')} n={d.uncommitted.length}>
              {d.uncommitted.map((f) => (
                <FileDiffPane key={f.path} cwd={cwd} f={f} source="travail" unfolded={unfolded} />
              ))}
            </Section>
          )}
        </div>
        <ScrollArea className="w-72 shrink-0 border-l bg-surface-panneau">
          {d.files.length > 0 && (
            <Section
              title={t('changes.changedFiles')}
              n={d.files.length}
              note={d.commits.length === 0 ? t('changes.since', { base: d.base }) : undefined}
            >
              <ChangedTree files={d.files} source="branche" picked={picked} onPick={pick} />
            </Section>
          )}
          {d.uncommitted.length > 0 && (
            <Section title={t('changes.uncommitted')} n={d.uncommitted.length}>
              <ChangedTree files={d.uncommitted} source="travail" picked={picked} onPick={pick} />
            </Section>
          )}
        </ScrollArea>
      </div>
    </div>
  )
}

/** An empty state or a message: one plain line. */
function Notice({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-4 py-3 text-ui text-muted-foreground">{children}</p>
}

function Section({
  title,
  n,
  note,
  open,
  onToggle,
  children,
}: {
  title: string
  n: number
  /** right of the header: the base being compared to */
  note?: string
  /** a section that folds: its state, and the click on its header */
  open?: boolean
  onToggle?: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const heading = (
    <>
      {onToggle && (
        <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', open && 'rotate-90')} aria-hidden />
      )}
      {title}
      <span className="font-mono font-normal tabular-nums text-muted-foreground">{n}</span>
      {note && <span className="ml-auto font-normal text-muted-foreground">{note}</span>}
    </>
  )
  const header = 'sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b bg-muted px-4 text-note font-medium'
  return (
    <section>
      {onToggle ? (
        <h3>
          <button type="button" onClick={onToggle} aria-expanded={open} className={cn(header, 'text-left hover:bg-accent')}>
            {heading}
          </button>
        </h3>
      ) : (
        <h3 className={header}>{heading}</h3>
      )}
      <div className="flex flex-col">{children}</div>
    </section>
  )
}

/** `+12 −3`, the diff green and red — their only use outside states. */
function DiffStat({ additions, deletions }: { additions: number; deletions: number }): React.JSX.Element {
  return (
    <span className="inline-flex shrink-0 gap-1.5 font-mono text-note tabular-nums">
      <span className="text-diff-ajout-texte">+{additions}</span>
      <span className="text-diff-retrait-texte">−{deletions}</span>
    </span>
  )
}

const STATUS_LABEL: Record<ChangedFile['status'], string> = {
  A: t('changes.status.added'),
  M: t('changes.status.modified'),
  D: t('changes.status.deleted'),
  '?': t('changes.status.untracked'),
}

/** A folder of the changed files' tree; a chain of folders holding one folder only reads as one row. */
type Node = { name: string; dirs: Node[]; files: ChangedFile[] }

function treeOf(files: ChangedFile[]): Node {
  const root: Node = { name: '', dirs: [], files: [] }
  for (const f of files) {
    let n = root
    for (const part of f.path.split('/').slice(0, -1)) {
      let next = n.dirs.find((x) => x.name === part)
      if (!next) n.dirs.push((next = { name: part, dirs: [], files: [] }))
      n = next
    }
    n.files.push(f)
  }
  const fold = (n: Node): Node => {
    let x = { ...n, dirs: n.dirs.map(fold) }
    while (x.name && x.files.length === 0 && x.dirs.length === 1)
      x = { ...x.dirs[0], name: `${x.name}/${x.dirs[0].name}` }
    return x
  }
  return fold(root)
}

/** The changed files by folder, like the Fichiers tab's tree: a row per file, its status and `+N −M`. */
function ChangedTree({
  files,
  source,
  picked,
  onPick,
}: {
  files: ChangedFile[]
  source: 'branche' | 'travail'
  picked: string | undefined
  onPick: (key: string) => void
}): React.JSX.Element {
  const [closed, setClosed] = useState<string[]>([])
  const folder = (n: Node, at: string, depth: number): React.ReactNode => (
    <>
      {n.dirs.map((x) => {
        const path = at ? `${at}/${x.name}` : x.name
        const open = !closed.includes(path)
        return (
          <Collapsible
            key={path}
            open={open}
            onOpenChange={(v) => setClosed((l) => (v ? l.filter((y) => y !== path) : [...l, path]))}
            className="flex flex-col"
          >
            <CollapsibleTrigger style={{ paddingLeft: 8 + depth * 12 }} className="flex h-8 items-center gap-1.5 pr-3 text-left hover:bg-accent/50">
              {open ? (
                <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
              )}
              <Folder className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate font-mono text-note text-muted-foreground">{x.name}</span>
            </CollapsibleTrigger>
            <CollapsibleContent>{folder(x, path, depth + 1)}</CollapsibleContent>
          </Collapsible>
        )
      })}
      {n.files.map((f) => {
        const key = `${source}:${f.path}`
        return (
          <button
            key={f.path}
            type="button"
            onClick={() => onPick(key)}
            aria-current={picked === key}
            title={`${f.path} · ${STATUS_LABEL[f.status]}`}
            style={{ paddingLeft: 8 + depth * 12 + 18 }}
            className={cn('flex h-8 items-center gap-2 pr-3 text-left hover:bg-accent/50', picked === key && 'bg-accent')}
          >
            <span
              className={cn(
                'min-w-0 flex-1 truncate font-mono text-note',
                f.status === 'D' && 'text-muted-foreground line-through',
              )}
            >
              {f.path.split('/').pop()}
            </span>
            <DiffStat additions={f.additions} deletions={f.deletions} />
            <span className="w-3 shrink-0 font-mono text-note text-muted-foreground" aria-label={STATUS_LABEL[f.status]}>
              {f.status === '?' ? 'U' : f.status}
            </span>
          </button>
        )
      })}
    </>
  )
  return <div className="flex flex-col py-1">{folder(treeOf(files), '', 0)}</div>
}

/** Past this many changed files, each starts folded. */
const FOLD_PAST = 30

/** A changed file in the list: a 32 px header (fold, status, path, `+N −M`), then its diff as before. */
function FileDiffPane({
  cwd,
  f,
  source,
  unfolded,
}: {
  cwd: string
  f: ChangedFile
  source: 'branche' | 'travail'
  unfolded: boolean
}): React.JSX.Element {
  const range = useContext(Range)
  const [open, setOpen] = useState(unfolded && f.status !== 'D')
  const dir = f.path.split('/').slice(0, -1).join('/')
  const name = f.path.split('/').pop()
  // The line of the first change, read on demand.
  const openAtFirstChange = async (): Promise<void> => {
    const r = await window.atelier.repoFileDiff(cwd, f.path, source, range)
    const firstLine = parseDiff(r.text).find((l) => l.target !== undefined)?.target ?? 1
    void openAtLine(`${cwd}/${f.path}`, firstLine)
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen} data-file={`${source}:${f.path}`} className="scroll-mt-8 border-b last:border-b-0">
      <div className="group/file flex h-8 items-center pr-2 hover:bg-accent/50">
        <CollapsibleTrigger
          title={f.path}
          className="flex h-8 min-w-0 flex-1 items-center gap-2 pl-4 pr-2 text-left outline-none focus-visible:bg-accent"
        >
          <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', open && 'rotate-90')} aria-hidden />
          <span className="w-3 shrink-0 font-mono text-note text-muted-foreground" title={STATUS_LABEL[f.status]}>
            {f.status === '?' ? 'U' : f.status}
          </span>
          <span className={cn('min-w-0 flex-1 truncate font-mono text-note', f.status === 'D' && 'text-muted-foreground line-through')}>
            {dir && <span className="text-muted-foreground">{dir}/</span>}
            {name}
          </span>
          <DiffStat additions={f.additions} deletions={f.deletions} />
        </CollapsibleTrigger>
        {f.status !== 'D' && <EditorButton line={null} onClick={() => void openAtFirstChange()} group="file" />}
      </div>
      <CollapsibleContent>
        <DiffBlock cwd={cwd} path={f.path} source={source} refreshKey={`${f.additions}:${f.deletions}`} />
      </CollapsibleContent>
    </Collapsible>
  )
}

export type DiffLine = {
  oldLine: number | null
  newLine: number | null
  kind: ' ' | '+' | '-' | '@'
  text: string
  /** on a hunk header: the line in the new file where the change starts */
  target?: number
}

/** The unified diff as numbered lines; each hunk header knows where its first change is. */
export function parseDiff(text: string): DiffLine[] {
  const lines: DiffLine[] = []
  if (!text.startsWith('@@')) return lines
  let a = 0
  let n = 0
  let hunk: DiffLine | null = null
  for (const l of text.split('\n')) {
    if (l.startsWith('@@')) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l)
      a = m ? Number(m[1]) : a
      n = m ? Number(m[2]) : n
      hunk = { oldLine: null, newLine: null, kind: '@', text: l, target: n }
      lines.push(hunk)
      continue
    }
    if (l.startsWith('\\')) continue
    // The hunk's first + or −: that's where we want to land, not on the
    // context before it.
    if (hunk && (l.startsWith('+') || l.startsWith('-'))) {
      hunk.target = Math.max(1, n)
      hunk = null
    }
    if (l.startsWith('+')) lines.push({ oldLine: null, newLine: n++, kind: '+', text: l.slice(1) })
    else if (l.startsWith('-')) lines.push({ oldLine: a++, newLine: null, kind: '-', text: l.slice(1) })
    else lines.push({ oldLine: a++, newLine: n++, kind: ' ', text: l.slice(1) })
  }
  return lines
}

/**
 * "Ouvrir dans l'éditeur": an icon button that only shows on hovering its row
 * (or by keyboard), opening the default editor at the right line when it
 * knows how (`code -g`, `zed f:l`, `webstorm --line`).
 */
function EditorButton({
  line,
  onClick,
  group,
}: {
  line: number | null
  onClick: () => void
  group: 'file' | 'hunk'
}): React.JSX.Element | null {
  const { defaultEditor } = useEditors()
  if (!defaultEditor) return null
  const editor = defaultEditor.name
  const title = !defaultEditor.opensAtLine
    ? t('changes.openIn', { editor })
    : line === null
      ? t('changes.openInAtFirstChange', { editor })
      : t('changes.openInAtLine', { editor, line })
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title={title}
      aria-label={title}
      className={cn(
        'font-sans text-muted-foreground opacity-0 focus-visible:opacity-100',
        group === 'file' ? 'group-hover/file:opacity-100' : 'size-5 group-hover/hunk:opacity-100',
      )}
    >
      <SquareArrowOutUpRight className="size-3.5" aria-hidden />
    </Button>
  )
}

/**
 * A file's unified diff, read when expanded: old / new line numbers, subtle
 * green or red background, the hunk header in gray.
 */
function DiffBlock({
  cwd,
  path,
  source,
  refreshKey,
}: {
  cwd: string
  path: string
  source: 'branche' | 'travail'
  /** changes when the file moves: we re-read */
  refreshKey: string
}): React.JSX.Element {
  const range = useContext(Range)
  const [r, setR] = useState<{ text: string; truncated: boolean } | null>(null)
  useEffect(() => {
    let alive = true
    void window.atelier.repoFileDiff(cwd, path, source, range).then((x) => alive && setR(x))
    return () => {
      alive = false
    }
  }, [cwd, path, source, refreshKey])

  if (!r) return <p className="px-4 pb-2 text-note text-muted-foreground">{t('changes.readingDiff')}</p>
  if (r.text === '') return <p className="px-4 pb-2 text-note text-muted-foreground">{t('changes.noTextDiff')}</p>
  if (!r.text.startsWith('@@'))
    return <p className="px-4 pb-2 text-note text-muted-foreground">{r.text}</p>

  const lines = parseDiff(r.text)
  const filePath = `${cwd}/${path}`

  return (
    <div className="overflow-x-auto border-t bg-background font-mono text-note">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((l, i) => (
            <tr
              key={i}
              className={cn(
                l.kind === '+' && 'bg-diff-ajout-fond',
                l.kind === '-' && 'bg-diff-retrait-fond',
                l.kind === '@' && 'bg-muted text-muted-foreground',
              )}
            >
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{l.oldLine ?? ''}</td>
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{l.newLine ?? ''}</td>
              <td
                className={cn(
                  'w-4 select-none text-center align-top',
                  l.kind === '+' && 'text-diff-ajout-texte',
                  l.kind === '-' && 'text-diff-retrait-texte',
                )}
              >
                {l.kind === '@' || l.kind === ' ' ? '' : l.kind === '-' ? '−' : '+'}
              </td>
              <td className="whitespace-pre pr-4 leading-5">
                {l.kind === '@' ? (
                  <span className="group/bloc flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate">{l.text}</span>
                    {l.target !== undefined && (
                      <EditorButton
                        line={l.target}
                        onClick={() => void openAtLine(filePath, l.target ?? 1)}
                        group="hunk"
                      />
                    )}
                  </span>
                ) : (
                  l.text
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.truncated && (
        <p className="border-t px-4 py-1.5 font-sans text-note text-muted-foreground">
          {t('changes.truncated')}
        </p>
      )}
    </div>
  )
}
