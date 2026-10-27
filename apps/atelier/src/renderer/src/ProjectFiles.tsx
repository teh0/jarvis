import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, FileText, Folder } from '@/components/design/icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import StackLogo, { hasLogo } from './StackLogo'
import { parseDiff, type DiffLine } from './lib/diff'
import { langOfFile, useTokens, type Token } from '@/components/design/code'
import { openAtLine, useEditors } from './lib/editors'
import type { DiffRange } from '../../shared/types'

/** A file of the explorer: its path, its git mark (U new, M modified, D deleted, nothing), its time. */
export type FolderFile = { path: string; mark: 'U' | 'M' | 'D' | ''; changedAt: number; /** lines added and removed, in Modifs */ stat?: [number, number] }

/** A folder of the explorer: its own files and sub-folders, by name. */
type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[] }

const MARK_TEXT = { U: 'text-state-success-text/70', M: 'text-state-active-text/70', D: 'text-state-danger-text/70', '': '' } as const
/** A changed file's name in its git colour, as an IDE shows it (Theo, 2026-10-19): new green, modified blue, deleted struck through. */
const NAME_TEXT = { U: 'text-diff-add-text', M: 'text-state-active-text', D: 'text-muted-foreground line-through', '': 'text-foreground/90' } as const

/**
 * A project's files as an IDE shows them (Theo, 2026-10-16), in the setup as in a ticket: folders that
 * fold, each file with its git mark, the last touched lit a moment, the one open marked. Beside a
 * folder, the session's words when it gave some (its note, its stack's logo).
 */
export function Explorer({
  files,
  title,
  summary,
  head,
  empty,
  words,
  closed = false,
  open: opened,
  onOpen,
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
  /** the file open beside */
  open?: string | null
  onOpen?: (path: string) => void
}): React.JSX.Element {
  const [folded, setFolded] = useState<Set<string>>(new Set())
  // The light on a fresh file fades by itself: a render now and then.
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1500)
    return () => clearInterval(timer)
  }, [])

  const root: Dir = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of files) {
    const parts = f.path.split('/')
    let d = root
    for (const name of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name
      if (!d.dirs.has(name)) d.dirs.set(name, { name, path, dirs: new Map(), files: [] })
      d = d.dirs.get(name)!
    }
    d.files.push(f)
  }
  const now = Date.now()

  const rows = (d: Dir, depth: number): React.ReactNode[] => [
    ...[...d.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((top) => {
        // A chain of folders that hold only one folder reads as one row (« apps/api/src »), as VS Code shows it.
        let sub = top
        let label = top.name
        while (sub.files.length === 0 && sub.dirs.size === 1 && !words?.get(sub.path)) {
          sub = [...sub.dirs.values()][0]
          label = `${label}/${sub.name}`
        }
        // `folded` holds the folders turned from their default: open, or folded for a whole project.
        const open = closed ? folded.has(sub.path) : !folded.has(sub.path)
        const w = words?.get(sub.path)
        return [
          <button
            key={`d:${sub.path}`}
            type="button"
            onClick={() => setFolded((x) => (x.has(sub.path) ? new Set([...x].filter((p) => p !== sub.path)) : new Set([...x, sub.path])))}
            className="anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-body hover:bg-accent/50"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
            {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={14} /> : <Folder className="size-3.5 shrink-0 text-stroke" />}
            <span className="min-w-0 shrink truncate text-foreground/80">{label}</span>
            {w?.note && <span className="min-w-0 flex-1 truncate text-small text-muted-foreground">{w.note}</span>}
          </button>,
          ...(open ? rows(sub, depth + 1) : []),
        ]
      }),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => {
        const name = f.path.split('/').pop() ?? f.path
        const fresh = now - f.changedAt < 6000
        return (
          <button
            type="button"
            key={`f:${f.path}`}
            onClick={() => onOpen?.(f.path)}
            className={cn(
              'anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-body transition-colors duration-1000 hover:bg-accent/50',
              fresh && 'bg-state-active/15',
              opened === f.path && 'bg-accent',
            )}
            style={{ paddingLeft: 8 + depth * 14 + 15 }}
            title={f.path}
          >
            <FileText className="size-3.5 shrink-0 text-stroke" />
            <span className={cn('min-w-0 flex-1 truncate', NAME_TEXT[f.mark])}>{name}</span>
            {f.stat && (
              <span className="shrink-0 font-mono text-small tabular-nums">
                <span className="text-diff-add-text">+{f.stat[0]}</span> <span className="text-diff-remove-text">−{f.stat[1]}</span>
              </span>
            )}
            {f.mark && <span className={cn('shrink-0 font-mono text-small', MARK_TEXT[f.mark])}>{f.mark}</span>}
          </button>
        )
      }),
  ]

  return (
    <div className="flex h-full min-h-0 flex-col">
      {head ?? (
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-small">
          <span className="font-medium text-foreground">{title}</span>
          {summary}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {/* With a head of its own, the head already says it's empty. */}
        {files.length === 0 ? (head ? null : <p className="px-4 py-2 text-body text-muted-foreground">{empty}</p>) : rows(root, 0)}
      </div>
    </div>
  )
}

/** Unchanged lines kept around a change; a longer run of unchanged lines folds. */
const AROUND = 4

type Row = DiffLine & { at: number }
type Piece = { kind: 'row'; row: Row } | { kind: 'fold'; at: number; rows: Row[] } | { kind: 'gap'; text: string }

/**
 * A file of the project, read as an editor shows it (Theo, 2026-10-17: « mieux afficher les
 * fichiers »): its code coloured, one line number, a bar in the margin where it changed — green added,
 * red removed, the removed lines kept faint in place —; long stretches unchanged fold into one line you
 * open. `against`: since its last commit (`travail`), or since the branch left its base (`branche`).
 */
export function FileReader({
  cwd,
  path,
  against = 'travail',
  mark,
  onBack,
  range,
  local,
  live = false,
}: {
  cwd: string
  path: string
  against?: 'branche' | 'travail'
  /** two commits compared (a release) */
  range?: DiffRange
  /** the project's folder: only what isn't committed */
  local?: boolean
  /** its git mark, when known (the Fichiers tool): an unchanged file reads as itself, not as « new » */
  mark?: FolderFile['mark']
  /** back to the tree: an arrow before its name */
  onBack?: () => void
  /** being written now: read often, each line that just arrived lights up and comes into view (Theo, 2026-10-20: « l'effet waouh ») */
  live?: boolean
}): React.JSX.Element {
  const [d, setD] = useState<{ text: string; truncated: boolean } | null>(null)
  const [opened, setOpened] = useState<Set<number>>(new Set())
  const { defaultEditor } = useEditors()
  useEffect(() => {
    const read = (): void =>
      void window.atelier.repoFileDiff(cwd, path, against, range, true, local).then(setD).catch(() => setD({ text: '', truncated: false }))
    read()
    // The session may still be writing it.
    const timer = setInterval(read, live ? 1200 : 3000)
    return () => clearInterval(timer)
  }, [cwd, path, against, range?.from, range?.to, local, live])

  const parsed = d && d.text.startsWith('@@') ? parseDiff(d.text) : []
  const rows: Row[] = parsed.filter((l) => l.kind !== '@').map((l, at) => ({ ...l, at }))
  // Live: the changed lines not seen at the last reading, and when they came — they glow a moment.
  const known = useRef<Set<string> | null>(null)
  const cameAt = useRef(new Map<string, number>())
  const body = useRef<HTMLDivElement>(null)
  const changeKey = (r: Row): string => `${r.kind}${r.text}`
  useEffect(() => {
    if (!live || !d) return
    const now = new Set(rows.filter((r) => r.kind !== ' ').map(changeKey))
    if (known.current) {
      const t0 = Date.now()
      let first: number | null = null
      for (const r of rows)
        if (r.kind !== ' ' && !known.current.has(changeKey(r))) {
          cameAt.current.set(changeKey(r), t0)
          if (first === null) first = r.at
        }
      if (first !== null) body.current?.querySelector(`[data-at="${first}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    known.current = now
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d?.text])
  useEffect(() => {
    known.current = null
    cameAt.current.clear()
  }, [path])
  const glowing = (r: Row): boolean => live && Date.now() - (cameAt.current.get(changeKey(r)) ?? 0) < 3000
  // A new file: every line added; it reads as the file itself, no tint.
  const fresh = rows.length > 0 && rows.every((r) => r.kind === '+')
  const tokens = useTokens(rows.map((r) => r.text).join('\n'), langOfFile(path))
  if (!d) return <p className="p-4 text-body text-muted-foreground">{t('setupView.reading')}</p>
  if (!d.text.startsWith('@@')) return <p className="p-4 text-body text-muted-foreground">{d.text || t('changes.noTextDiff')}</p>

  // The pieces: each line, a fold for a long unchanged stretch, a gap where git left lines out.
  const pieces: Piece[] = []
  let k = 0
  for (const l of parsed) {
    if (l.kind === '@') {
      if (pieces.length > 0) pieces.push({ kind: 'gap', text: l.text.replace(/^@@[^@]*@@\s*/, '') })
      continue
    }
    pieces.push({ kind: 'row', row: rows[k++] })
  }
  const folded: Piece[] = []
  for (let i = 0; i < pieces.length; ) {
    const p = pieces[i]
    if (p.kind !== 'row' || p.row.kind !== ' ' || fresh) {
      folded.push(p)
      i += 1
      continue
    }
    let j = i
    while (j < pieces.length && pieces[j].kind === 'row' && (pieces[j] as { row: Row }).row.kind === ' ') j += 1
    const run = pieces.slice(i, j).map((x) => (x as { row: Row }).row)
    const keepBefore = i === 0 ? 0 : AROUND
    const keepAfter = j === pieces.length ? 0 : AROUND
    if (run.length > keepBefore + keepAfter + 3 && !opened.has(run[0].at)) {
      run.slice(0, keepBefore).forEach((row) => folded.push({ kind: 'row', row }))
      folded.push({ kind: 'fold', at: run[0].at, rows: run.slice(keepBefore, run.length - keepAfter) })
      run.slice(run.length - keepAfter).forEach((row) => folded.push({ kind: 'row', row }))
    } else run.forEach((row) => folded.push({ kind: 'row', row }))
    i = j
  }

  const added = rows.filter((r) => r.kind === '+').length
  const removed = rows.filter((r) => r.kind === '-').length
  const firstChange = rows.find((r) => r.kind !== ' ')?.newLine ?? 1
  const dir = path.split('/').slice(0, -1).join('/')
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn('flex h-8 shrink-0 items-center gap-3 border-b border-white/[0.06] text-small', onBack ? 'pr-4 pl-2' : 'px-4')}>
        {onBack && (
          <button type="button" onClick={onBack} className="-mr-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground" title={t('files.back')} aria-label={t('files.back')}>
            <ArrowLeft className="size-3.5" />
          </button>
        )}
        {/* The folder gives way, never the file's name. */}
        <span className="flex min-w-0 flex-1 font-mono" title={path}>
          {dir && <span className="min-w-0 truncate text-muted-foreground">{dir}/</span>}
          <span className="shrink-0">{path.split('/').pop()}</span>
        </span>
        {fresh && mark !== undefined && mark !== 'U' ? null : fresh ? (
          <span className="text-state-success-text">{t('fileReader.new')}</span>
        ) : (
          <span className="font-mono tabular-nums">
            <span className="text-diff-add-text">+{added}</span> <span className="text-diff-remove-text">−{removed}</span>
          </span>
        )}
        {defaultEditor && (
          <button type="button" onClick={() => void openAtLine(`${cwd}/${path}`, firstChange)} className="text-muted-foreground hover:text-foreground">
            {t('changes.openIn', { editor: defaultEditor.name })}
          </button>
        )}
      </div>
      <div ref={body} className="min-h-0 flex-1 overflow-auto py-2 font-mono text-small leading-[1.7]">
        <div className="min-w-max">
          {folded.map((p, i) =>
            p.kind === 'fold' ? (
              <button
                key={`fold:${p.at}`}
                type="button"
                onClick={() => setOpened((x) => new Set([...x, p.at]))}
                className="flex w-full items-center gap-3 bg-white/[0.02] py-0.5 pl-[66px] text-left text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              >
                ⋯ {t('fileReader.unchanged', { count: p.rows.length })}
              </button>
            ) : p.kind === 'gap' ? (
              <div key={`gap:${i}`} className="py-0.5 pl-[66px] text-muted-foreground/60">
                ⋯ {p.text}
              </div>
            ) : (
              <Line key={p.row.at} row={p.row} tokens={tokens?.[p.row.at]} plain={fresh} glow={glowing(p.row)} />
            ),
          )}
        </div>
        {d.truncated && <p className="px-4 py-2 text-muted-foreground">…</p>}
      </div>
    </div>
  )
}

/** One line of the file: its number, the bar where it changed, its code. */
function Line({ row, tokens, plain, glow = false }: { row: Row; tokens?: Token[]; plain: boolean; /** just written: it lights up a moment */ glow?: boolean }): React.JSX.Element {
  const added = !plain && row.kind === '+'
  const removed = !plain && row.kind === '-'
  return (
    <div data-at={row.at} className={cn('flex transition-colors duration-[2500ms]', added && 'bg-diff-add-bg', removed && 'bg-diff-remove-bg', glow && 'anim-arrive bg-state-active/25 duration-0')}>
      <span className={cn('w-12 shrink-0 pr-3 text-right text-muted-foreground/45 select-none', (added || removed) && 'text-muted-foreground')}>
        {row.newLine ?? row.oldLine}
      </span>
      <span className={cn('mr-3 w-[3px] shrink-0', added && 'bg-diff-add-text', removed && 'bg-diff-remove-text')} />
      <span className={cn('pr-6 whitespace-pre', removed && 'line-through decoration-diff-remove-text/50 opacity-60')}>
        {tokens ? tokens.map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : row.text || ' '}
      </span>
    </div>
  )
}
