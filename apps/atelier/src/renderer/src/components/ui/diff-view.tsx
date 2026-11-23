// A file's change read as an editor shows it: its head (the path, its count), then its lines coloured and numbered.
import { useState, type Ref } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { DiffLine } from '@/lib/diff'
import { langOfFile, useTokens, type Token } from '@/components/content/code'
import { ArrowLeft } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'

/** Unchanged lines kept around a change; a longer run of unchanged lines folds. */
const AROUND = 4

type Row = DiffLine & { at: number }
type Piece = { kind: 'row'; row: Row } | { kind: 'fold'; at: number; rows: Row[] } | { kind: 'gap'; text: string }

/**
 * A file's diff (Theo, 2026-10-17: files should read better; 2026-10-28: a turn's file opens on its diff): a head —
 * the folder giving way before the file's name, in mono, its `+n −m` —, then its code coloured, one muted line number,
 * a bar in the margin where it changed, added lines on green, removed ones on red and kept faint in place; a quiet
 * « ⋯ » between two hunks; long stretches unchanged fold into one line you open. A new file reads as itself, untinted.
 * The body scrolls inside. `changed`: the file as it is instead (Theo, 2026-11-23: « je ne peux pas consulter un
 * fichier librement »), its lines from `contentLines` — all of them, none folded, none tinted, no count; only a quiet
 * bar in the margin where it changed since its last commit, green a line added, amber a line changed (the tree's dots).
 */
export function DiffView({
  path,
  lines,
  truncated = false,
  mark,
  onBack,
  actions,
  glow,
  bodyRef,
  changed,
  className,
}: {
  path: string
  /** the unified diff, parsed (lib/diff.ts): `@` lines are hunk heads */
  lines: DiffLine[]
  /** cut by the reader: '…' at the end */
  truncated?: boolean
  /** its git mark, when known: an unchanged file that is all lines reads as itself, not as 'new' */
  mark?: 'U' | 'M' | 'D' | 'I' | ''
  /** back to a list: an arrow before its name */
  onBack?: () => void
  /** at the head's right: open in an editor */
  actions?: React.ReactNode
  /** a line that just arrived: it lights up a moment */
  glow?: (line: DiffLine) => boolean
  bodyRef?: Ref<HTMLDivElement>
  /** the file as it is, not its diff: the lines it added and changed since its last commit, by number */
  changed?: { added: number[]; modified: number[] }
  className?: string
}): React.JSX.Element {
  const [opened, setOpened] = useState<Set<number>>(new Set())
  const rows: Row[] = lines.filter((l) => l.kind !== '@').map((l, at) => ({ ...l, at }))
  const content = changed !== undefined
  const bars = new Map<number, Bar>([...(changed?.added ?? []).map((n) => [n, 'added'] as const), ...(changed?.modified ?? []).map((n) => [n, 'modified'] as const)])
  // A new file: every line added; it reads as the file itself, no tint. The file as it is, too.
  const fresh = content || (rows.length > 0 && rows.every((r) => r.kind === '+'))
  const tokens = useTokens(rows.map((r) => r.text).join('\n'), langOfFile(path))

  // The pieces: each line, a fold for a long unchanged stretch, a gap where the diff left lines out.
  const pieces: Piece[] = []
  let k = 0
  for (const l of lines) {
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
  return (
    <div data-slot="diff-view" className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <FileHead path={path} onBack={onBack} actions={actions}>
        {content || (fresh && mark !== undefined && mark !== 'U') ? null : fresh ? (
          // Narrow, the name keeps the room: « new » gives way first.
          <span className="hidden shrink-0 whitespace-nowrap text-success-text @sm:inline">{t('fileReader.new')}</span>
        ) : (
          <span className="shrink-0 font-mono tabular-nums">
            <span className="text-success-text">+{added}</span> <span className="text-danger-text">−{removed}</span>
          </span>
        )}
      </FileHead>
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-auto py-2 font-mono text-xs leading-[1.7]">
        <div className="min-w-max">
          {folded.map((p, i) =>
            p.kind === 'fold' ? (
              <Pressable
                key={`fold:${p.at}`}
                onClick={() => setOpened((x) => new Set([...x, p.at]))}
                className="flex w-full items-center gap-3 bg-text-strong/2 py-0.5 pl-16.5 text-left text-muted hover:bg-hover/50 hover:text-default"
              >
                ⋯ {t('fileReader.unchanged', { count: p.rows.length })}
              </Pressable>
            ) : p.kind === 'gap' ? (
              <div key={`gap:${i}`} data-slot="diff-gap" className="py-0.5 pl-16.5 text-muted/60">
                ⋯ {p.text}
              </div>
            ) : (
              <Line key={p.row.at} row={p.row} tokens={tokens?.[p.row.at]} plain={fresh} bar={bars.get(p.row.newLine ?? -1)} glow={glow?.(p.row) ?? false} />
            ),
          )}
        </div>
        {truncated && <p className="px-4 py-2 font-sans text-muted">{content ? t('fileReader.cut', { count: rows.length }) : '…'}</p>}
      </div>
    </div>
  )
}

/**
 * A file's head, the same over its diff, its content or its picture: ← back to a list, the folder giving way before the
 * file's name in mono, then what the reader puts there (its count, a switch) and its actions.
 */
export function FileHead({ path, onBack, actions, children }: { path: string; onBack?: () => void; actions?: React.ReactNode; children?: React.ReactNode }): React.JSX.Element {
  const dir = path.split('/').slice(0, -1).join('/')
  return (
    <div className={cn('@container flex h-10 shrink-0 items-center gap-3 border-b border-subtle text-sm', onBack ? 'pr-4 pl-2' : 'px-4')}>
      {onBack && (
        <Button variant="quiet" size="icon-xs" type="button" onClick={onBack} className="-mr-1" title={t('files.back')} aria-label={t('files.back')}>
          <ArrowLeft className="size-3.5" />
        </Button>
      )}
      {/* The folder gives way, never the file's name. */}
      <span className="flex min-w-0 flex-1 overflow-hidden font-mono" title={path}>
        {dir && <span className="min-w-0 truncate text-muted">{dir}/</span>}
        <span className="shrink-0 text-default">{path.split('/').pop()}</span>
      </span>
      {children}
      {actions}
    </div>
  )
}

/** A line changed since the last commit, in a file read as it is. */
type Bar = 'added' | 'modified'

/** One line of the file: its number, the bar where it changed, its code. */
function Line({ row, tokens, plain, bar, glow }: { row: Row; tokens?: Token[]; plain: boolean; bar?: Bar; glow: boolean }): React.JSX.Element {
  const added = !plain && row.kind === '+'
  const removed = !plain && row.kind === '-'
  return (
    <div data-at={row.at} data-kind={row.kind} className={cn('flex transition-colors duration-[2500ms]', added && 'bg-success/12', removed && 'bg-danger/12', glow && 'anim-arrive bg-accent/25 duration-0')}>
      <span className={cn('w-12 shrink-0 pr-3 text-right text-muted/45 select-none', (added || removed) && 'text-muted')}>
        {row.newLine ?? row.oldLine}
      </span>
      <span
        data-bar={bar}
        className={cn('mr-3 w-0.75 shrink-0', added && 'bg-success-text', removed && 'bg-danger-text', bar === 'added' && 'bg-success-text/60', bar === 'modified' && 'bg-warning-text/60')}
      />
      <span className={cn('pr-6 whitespace-pre', removed && 'line-through decoration-danger-text/50 opacity-60')}>
        {tokens ? tokens.map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : row.text || ' '}
      </span>
    </div>
  )
}

/** A file's text as the lines `DiffView` reads it as it is: numbered, unchanged; its last newline ends a line, opens none. */
export function contentLines(text: string): DiffLine[] {
  if (text === '') return []
  const lines = text.split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines.map((l, i) => ({ oldLine: i + 1, newLine: i + 1, kind: ' ' as const, text: l }))
}

/** A change told by its edits rather than by git: each edit a hunk, its lines unnumbered. */
export function editsAsDiff(edits: { sign: ' ' | '-' | '+'; text: string }[][]): DiffLine[] {
  return edits.flatMap((lines) => [
    { oldLine: null, newLine: null, kind: '@' as const, text: '@@ @@' },
    ...lines.map((l) => ({ oldLine: null, newLine: null, kind: l.sign, text: l.text })),
  ])
}
