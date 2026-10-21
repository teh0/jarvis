import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, FileText, Folder } from '@/components/design/icons'
import { cn } from 'cn'
import { PanelHead } from '@/components/design/panel'
import { t } from '../../shared/i18n'
import StackLogo, { hasLogo } from './StackLogo'
import { parseDiff, type DiffLine } from './Changes'
import { langOfFile, useTokens, type Token } from '@/components/design/code'
import { openAtLine, useEditors } from './lib/editors'
import type { BranchDiff, ChangedFile, DiffRange } from '../../shared/types'
import { StateIcon } from '@/components/design/state'

/** A file of the explorer: its path, its git mark (U new, M modified, D deleted, nothing), its time. */
export type FolderFile = { path: string; mark: 'U' | 'M' | 'D' | ''; changedAt: number; /** lines added and removed, in Modifs */ stat?: [number, number] }

/** A folder of the explorer: its own files and sub-folders, by name. */
type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[] }

const MARK_TEXT = { U: 'text-etat-succes-texte/70', M: 'text-etat-actif-texte/70', D: 'text-etat-danger-texte/70', '': '' } as const
/** A changed file's name in its git colour, as an IDE shows it (Theo, 2026-10-19): new green, modified blue, deleted struck through. */
const NAME_TEXT = { U: 'text-diff-ajout-texte', M: 'text-etat-actif-texte', D: 'text-muted-foreground line-through', '': 'text-foreground/90' } as const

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
            className="anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui hover:bg-accent/50"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
            {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={14} /> : <Folder className="size-3.5 shrink-0 text-trait" />}
            <span className="min-w-0 shrink truncate text-foreground/80">{label}</span>
            {w?.note && <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{w.note}</span>}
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
              'anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui transition-colors duration-1000 hover:bg-accent/50',
              fresh && 'bg-etat-actif/15',
              opened === f.path && 'bg-accent',
            )}
            style={{ paddingLeft: 8 + depth * 14 + 15 }}
            title={f.path}
          >
            <FileText className="size-3.5 shrink-0 text-trait" />
            <span className={cn('min-w-0 flex-1 truncate', NAME_TEXT[f.mark])}>{name}</span>
            {f.stat && (
              <span className="shrink-0 font-mono text-note tabular-nums">
                <span className="text-diff-ajout-texte">+{f.stat[0]}</span> <span className="text-diff-retrait-texte">−{f.stat[1]}</span>
              </span>
            )}
            {f.mark && <span className={cn('shrink-0 font-mono text-note', MARK_TEXT[f.mark])}>{f.mark}</span>}
          </button>
        )
      }),
  ]

  return (
    <div className="flex h-full min-h-0 flex-col">
      {head ?? (
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-note">
          <span className="font-medium text-foreground">{title}</span>
          {summary}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {/* With a head of its own, the head already says it's empty. */}
        {files.length === 0 ? (head ? null : <p className="px-4 py-2 text-ui text-muted-foreground">{empty}</p>) : rows(root, 0)}
      </div>
    </div>
  )
}

/**
 * The Fichiers tool (Theo, 2026-10-19: « un aperçu des fichiers dans mon projet »): the folder the
 * screen in front works in, as an IDE's project view — folded at first, a file read in place, back to
 * the tree by the arrow.
 */
export function FilesTool({ cwd }: { cwd: string }): React.JSX.Element {
  const [files, setFiles] = useState<FolderFile[]>([])
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    setOpen(null)
    const read = (): void => void window.atelier.repoFiles(cwd).then(setFiles).catch(() => undefined)
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [cwd])
  if (open)
    return (
      <div className="flex h-full min-h-0 flex-col">
        <FileReader cwd={cwd} path={open} mark={files.find((f) => f.path === open)?.mark ?? ''} onBack={() => setOpen(null)} />
      </div>
    )
  const changed = files.filter((f) => f.mark).length
  return (
    <Explorer
      files={files}
      title={cwd.split('/').pop() ?? cwd}
      summary={
        <>
          <span className="font-mono text-muted-foreground tabular-nums">{t('setupView.filesCount', { count: files.length })}</span>
          {changed > 0 && <span className="font-mono text-etat-attention-texte/80">{t('files.changed', { count: changed })}</span>}
        </>
      }
      empty={t('setupView.emptyFolder')}
      closed
      open={open}
      onOpen={setOpen}
    />
  )
}

const MARK_OF = { A: 'U', '?': 'U', M: 'M', D: 'D' } as const

/**
 * The Modifs tool: what changed, as a tree of files with their +/−, a file read with its changes in
 * place — the same form as Fichiers. Counted from the screen's base (a ticket's branch from where it
 * left), or for the project's folder what isn't committed yet (an IDE's « Local Changes »).
 */
type Touch = { path: string; kind: 'U' | 'M' | 'D'; stat: [number, number]; at: number }

export function ChangesTool({
  cwd,
  range,
  local,
  live = false,
}: {
  cwd: string
  range?: DiffRange
  local?: boolean
  /** the session writes now: the files as they're created, changed, deleted, one after the other (Theo, 2026-10-19) */
  live?: boolean
}): React.JSX.Element {
  const [d, setD] = useState<BranchDiff | null | undefined>(undefined)
  const [open, setOpen] = useState<string | null>(null)
  const [commitsOpen, setCommitsOpen] = useState(false)
  // What moved since the last reading: when each file changed, and the latest moves, newest first.
  const seen = useRef<Map<string, string> | null>(null)
  const touchedAt = useRef(new Map<string, number>())
  const [touches, setTouches] = useState<Touch[]>([])
  useEffect(() => {
    setOpen(null)
    seen.current = null
    setTouches([])
    const read = (): void =>
      void window.atelier
        .repoBranchDiff(cwd, range, local)
        .then((x) => {
          setD(x)
          if (!x) return
          const now = new Map<string, string>()
          const all = new Map<string, ChangedFile>()
          for (const f of [...x.files, ...x.uncommitted]) all.set(f.path, f)
          for (const f of all.values()) now.set(f.path, `${f.status}:${f.additions}:${f.deletions}`)
          const before = seen.current
          seen.current = now
          if (!before) return
          const at = Date.now()
          const fresh: Touch[] = []
          for (const f of all.values())
            if (before.get(f.path) !== now.get(f.path)) {
              touchedAt.current.set(f.path, at)
              fresh.push({ path: f.path, kind: f.status === 'D' ? 'D' : before.has(f.path) ? 'M' : MARK_OF[f.status] === 'U' ? 'U' : 'M', stat: [f.additions, f.deletions], at })
            }
          if (fresh.length) setTouches((t) => [...fresh, ...t].slice(0, 6))
        })
        .catch(() => setD(null))
    read()
    const timer = setInterval(read, live ? 1500 : 4000)
    return () => clearInterval(timer)
  }, [cwd, range?.from, range?.to, local, live])
  if (d === undefined) return <p className="p-4 text-ui text-muted-foreground">{t('changes.reading')}</p>
  if (d === null) return <p className="p-4 text-ui text-muted-foreground">{t('changes.noRepo')}</p>
  // One row per file: what isn't committed wins over what the commits did to it.
  const byPath = new Map<string, FolderFile>()
  for (const f of [...d.files, ...d.uncommitted]) byPath.set(f.path, { path: f.path, mark: MARK_OF[f.status], changedAt: touchedAt.current.get(f.path) ?? 0, stat: [f.additions, f.deletions] })
  const files = [...byPath.values()]
  const loose = new Set(d.uncommitted.map((f) => f.path))
  if (open)
    return (
      <div className="flex h-full min-h-0 flex-col">
        <FileReader cwd={cwd} path={open} against={loose.has(open) ? 'travail' : 'branche'} range={range} local={local} onBack={() => setOpen(null)} />
      </div>
    )
  const base = d.base.replace(/^origin\//, 'origin/')
  return (
    <div className="flex h-full min-h-0 flex-col">
      {d.commits.length > 0 && (
        <div className="shrink-0 border-b">
          <button type="button" onClick={() => setCommitsOpen((v) => !v)} className="flex h-9 w-full items-center gap-1.5 px-2 text-left text-note hover:bg-accent/50">
            <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', commitsOpen && 'rotate-90')} />
            <span className="font-medium text-foreground">{t('changes.commits')}</span>
            <span className="font-mono text-muted-foreground">{d.commits.length}</span>
          </button>
          {commitsOpen && (
            <div className="max-h-48 overflow-y-auto pb-1.5">
              {d.commits.map((c) => (
                <div key={c.hash} className="flex h-7 items-center gap-2 px-4 text-ui" title={c.subject}>
                  <span className="shrink-0 font-mono text-note text-muted-foreground">{c.short}</span>
                  <span className="min-w-0 truncate">{c.subject}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Live: the files as the session touches them, one after the other, the newest on top. */}
      {live && touches.length > 0 && (
        <div className="shrink-0 border-b px-3 py-2">
          <div className="mb-1 flex items-center gap-1.5 text-note text-muted-foreground">
            <StateIcon state="active" size={10} />
            {t('changes.live')}
          </div>
          {touches.map((x) => (
            <button key={`${x.path}:${x.at}`} type="button" onClick={() => setOpen(x.path)} className="anim-arrive flex h-6 w-full items-center gap-2 text-left text-ui hover:bg-accent/50" title={x.path}>
              <span className={cn('w-16 shrink-0 text-note', x.kind === 'U' ? 'text-diff-ajout-texte' : x.kind === 'D' ? 'text-diff-retrait-texte' : 'text-etat-actif-texte')}>{t(`changes.touch.${x.kind}`)}</span>
              <span className={cn('min-w-0 flex-1 truncate', x.kind === 'D' && 'line-through text-muted-foreground')}>{x.path.split('/').pop()}</span>
              {x.kind !== 'D' && (
                <span className="shrink-0 font-mono text-note tabular-nums">
                  <span className="text-diff-ajout-texte">+{x.stat[0]}</span> <span className="text-diff-retrait-texte">−{x.stat[1]}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Explorer
          files={files}
          title={t('changes.changedFiles')}
          summary={<span className="truncate text-muted-foreground">{local ? t('changes.local') : t('changes.since', { base })}</span>}
          head={
            // The head every panel has (panel.tsx): how many files, since when, what it adds and removes.
            <PanelHead
              state={live && touches.length > 0 ? 'active' : 'done'}
              title={files.length === 0 ? (local ? t('changes.nothingLocal') : t('changes.nothingChanged', { base })) : t('changes.count', { count: files.length })}
              meta={
                files.length > 0 ? (
                  <>
                    <span>{local ? t('changes.local') : t('changes.since', { base })}</span>
                    <span className="font-mono tabular-nums">
                      · <span className="text-diff-ajout-texte">+{files.reduce((n, f) => n + (f.stat?.[0] ?? 0), 0)}</span>{' '}
                      <span className="text-diff-retrait-texte">−{files.reduce((n, f) => n + (f.stat?.[1] ?? 0), 0)}</span>
                    </span>
                  </>
                ) : undefined
              }
            />
          }
          empty={local ? t('changes.nothingLocal') : t('changes.nothingChanged', { base })}
          open={open}
          onOpen={setOpen}
        />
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
  if (!d) return <p className="p-4 text-ui text-muted-foreground">{t('setupView.reading')}</p>
  if (!d.text.startsWith('@@')) return <p className="p-4 text-ui text-muted-foreground">{d.text || t('changes.noTextDiff')}</p>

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
      <div className={cn('flex h-8 shrink-0 items-center gap-3 border-b border-white/[0.06] text-note', onBack ? 'pr-4 pl-2' : 'px-4')}>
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
          <span className="text-etat-succes-texte">{t('fileReader.new')}</span>
        ) : (
          <span className="font-mono tabular-nums">
            <span className="text-diff-ajout-texte">+{added}</span> <span className="text-diff-retrait-texte">−{removed}</span>
          </span>
        )}
        {defaultEditor && (
          <button type="button" onClick={() => void openAtLine(`${cwd}/${path}`, firstChange)} className="text-muted-foreground hover:text-foreground">
            {t('changes.openIn', { editor: defaultEditor.name })}
          </button>
        )}
      </div>
      <div ref={body} className="min-h-0 flex-1 overflow-auto py-2 font-mono text-note leading-[1.7]">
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
    <div data-at={row.at} className={cn('flex transition-colors duration-[2500ms]', added && 'bg-diff-ajout-fond', removed && 'bg-diff-retrait-fond', glow && 'anim-arrive bg-etat-actif/25 duration-0')}>
      <span className={cn('w-12 shrink-0 pr-3 text-right text-muted-foreground/45 select-none', (added || removed) && 'text-muted-foreground')}>
        {row.newLine ?? row.oldLine}
      </span>
      <span className={cn('mr-3 w-[3px] shrink-0', added && 'bg-diff-ajout-texte', removed && 'bg-diff-retrait-texte')} />
      <span className={cn('pr-6 whitespace-pre', removed && 'line-through decoration-diff-retrait-texte/50 opacity-60')}>
        {tokens ? tokens.map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : row.text || ' '}
      </span>
    </div>
  )
}
