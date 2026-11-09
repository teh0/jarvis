import { useEffect, useRef, useState } from 'react'
import { onGitChange } from '@/lib/gitWatch'
import { ChevronRight, Folder } from '@/components/ui/icons'
import { fileKind, isBundle, isPlaceholder, KIND_ICON, KIND_TEXT } from './fileKind'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import StackLogo, { hasLogo } from './stackLogo'
import { parseDiff, type DiffLine } from '../../lib/diff'
import { DiffView } from '@/components/ui/diff-view'
import { openAtLine, useEditors } from '../../lib/editors'
import type { DiffRange } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { langOfFile, useTokens } from '@/components/content/code'
import { Tooltip } from '@/components/ui/tooltip'
import { useFoldedDirs } from './foldedDirs'

/**
 * A file of the explorer: its path, its git mark (U new, M modified, D deleted, I ignored by git, nothing), its time;
 * `dir`, a folder whose content is read when it is opened (an ignored `node_modules`).
 */
export type FolderFile = { path: string; mark: 'U' | 'M' | 'D' | 'I' | ''; changedAt: number; dir?: boolean; /** lines added and removed, in Modifs */ stat?: [number, number] }

/** A folder of the explorer: its own files and sub-folders, by name; `folded`, read only when opened, with its mark. */
type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[]; folded?: FolderFile['mark']; more?: number }

const MARK_TEXT = { U: 'text-success-text/70', M: 'text-accent-text/70', D: 'text-danger-text/70', I: 'text-ignored/70', '': '' } as const
/**
 * A changed file's name in its git colour, as an IDE shows it (Theo, 2026-10-19): new green, modified blue, deleted
 * struck through; ignored by git olive gone grey, as WebStorm (2026-11-09).
 */
const NAME_TEXT = { U: 'text-success-text', M: 'text-accent-text', D: 'text-muted line-through', I: 'text-ignored', '': 'text-default/75' } as const

/** A file's or a folder's git letter at the row's end; « Ignoré par git » under the pointer for an I. */
function GitMark({ mark }: { mark: FolderFile['mark'] }): React.JSX.Element | null {
  if (!mark) return null
  const letter = <span aria-label={mark === 'I' ? t('files.ignored') : undefined} className={cn('shrink-0 font-mono text-xs', MARK_TEXT[mark])}>{mark}</span>
  return mark === 'I' ? <Tooltip label={t('files.ignored')}>{letter}</Tooltip> : letter
}
/** One level of the tree, and where its guide line runs (under the chevron of the folder above). */
const STEP = 14
const INSET = 10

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
  // The light on a fresh file fades by itself: a render now and then.
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1500)
    return () => clearInterval(timer)
  }, [])

  // The placeholders that keep an empty folder in git are nobody's reading: the folder says « vide » instead.
  // What git ignores is never the file just written: a tool's log or cache moves all the time.
  const shown = files.filter((f) => !isPlaceholder(f.path) && !f.dir && f.mark !== 'I')
  const root: Dir = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of [...files, ...[...inside.read.values()].flatMap((x) => x.files)]) {
    const parts = f.path.split('/')
    let d = root
    for (const name of f.dir ? parts : parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name
      if (!d.dirs.has(name)) d.dirs.set(name, { name, path, dirs: new Map(), files: [] })
      d = d.dirs.get(name)!
    }
    if (f.dir) {
      d.folded = f.mark
      d.more = inside.read.get(d.path)?.more
    } else if (!isPlaceholder(f.path)) d.files.push(f)
  }
  const now = Date.now()
  // The file just written: its folders open by themselves, and it comes into view.
  const latest = shown.reduce<FolderFile | null>((a, f) => (f.changedAt > (a?.changedAt ?? 0) ? f : a), null)
  const fresh = latest && now - latest.changedAt < 6000 ? latest.path : ''
  const freshRow = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (fresh) freshRow.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [fresh])

  // A folder's own state: open down to the second level, a bundle (`Ritmo.xcodeproj`) folded, a whole project
  // folded; `folded` holds the folders turned from it, and the way to the file just written stays open.
  const openByDefault = (d: Dir, depth: number): boolean => !closed && (deep || depth < 2) && !isBundle(d.name) && d.folded === undefined
  const isOpen = (d: Dir, depth: number): boolean =>
    (fresh !== '' && fresh.startsWith(`${d.path}/`)) || (folded.has(d.path) ? !openByDefault(d, depth) : openByDefault(d, depth))

  /** The guide lines of the levels above a row: one thin line per level, as an editor draws them. */
  const guides = (depth: number): React.ReactNode =>
    Array.from({ length: depth }, (_, i) => (
      <span key={i} aria-hidden className="absolute inset-y-0 w-px bg-text-strong/8" style={{ left: INSET + 5 + i * STEP }} />
    ))

  const rows = (d: Dir, depth: number): React.ReactNode[] => [
    ...[...d.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((top) => {
        // A chain of folders that hold only one folder reads as one row ('apps/api/src'), as VS Code shows it.
        let sub = top
        let label = top.name
        while (sub.files.length === 0 && sub.dirs.size === 1 && sub.folded === undefined && !words?.get(sub.path)) {
          sub = [...sub.dirs.values()][0]
          label = `${label}/${sub.name}`
        }
        const open = isOpen(sub, depth)
        const w = words?.get(sub.path)
        // A folded folder not read yet is not empty: its chevron says it opens.
        const empty = sub.files.length === 0 && sub.dirs.size === 0 && (sub.folded === undefined || inside.read.has(sub.path))
        return [
          <Pressable
            key={`d:${sub.path}`}
            onClick={() => {
              if (sub.folded !== undefined && !open) inside.open(sub.path)
              setFolded((x) => (x.has(sub.path) ? new Set([...x].filter((p) => p !== sub.path)) : new Set([...x, sub.path])))
            }}
            className="anim-arrive relative flex h-8 w-full items-center gap-2 pr-3 text-left text-sm hover:bg-hover/50"
            style={{ paddingLeft: INSET + depth * STEP }}
          >
            {guides(depth)}
            <ChevronRight className={cn('size-3 shrink-0 text-muted transition-transform', open && 'rotate-90', empty && 'invisible')} />
            {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={14} /> : <Folder className="size-3.5 shrink-0 text-muted" />}
            <span className={cn('min-w-0 shrink truncate font-medium', sub.folded ? NAME_TEXT[sub.folded] : 'text-default')}>{label}</span>
            {empty && <span className="shrink-0 text-xs text-faint">{t('files.emptyFolder')}</span>}
            {w?.note && <span className="ml-auto min-w-0 truncate pl-2 text-right text-xs text-muted">{w.note}</span>}
            {sub.folded && <span className="ml-auto flex shrink-0"><GitMark mark={sub.folded} /></span>}
          </Pressable>,
          ...(open ? rows(sub, depth + 1) : []),
          ...(open && sub.more ? [<p key={`m:${sub.path}`} className="relative flex h-8 items-center text-xs text-faint" style={{ paddingLeft: INSET + (depth + 1) * STEP + 20 }}>{guides(depth + 1)}{t('files.more', { count: sub.more })}</p>] : []),
        ]
      }),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => {
        const name = f.path.split('/').pop() ?? f.path
        const kind = fileKind(name)
        const Icon = KIND_ICON[kind]
        const lit = f.path === fresh
        const row = (
          <Pressable
            key={`f:${f.path}`}
            ref={lit ? freshRow : undefined}
            onClick={() => onOpen?.(f.path)}
            className={cn(
              'anim-arrive relative flex h-8 w-full items-center gap-2 pr-3 text-left text-sm transition-colors duration-1000 hover:bg-hover/50',
              lit && 'bg-accent/15',
              opened === f.path && 'bg-hover',
            )}
            style={{ paddingLeft: INSET + depth * STEP + 20 }}
            title={cwd ? undefined : f.path}
          >
            {guides(depth)}
            <Icon className={cn('size-3.5 shrink-0', KIND_TEXT[kind])} />
            <span className={cn('min-w-0 flex-1 truncate', NAME_TEXT[f.mark])}>{name}</span>
            {f.stat && (
              <span className="shrink-0 font-mono text-xs tabular-nums">
                <span className="text-success-text">+{f.stat[0]}</span> <span className="text-danger-text">−{f.stat[1]}</span>
              </span>
            )}
            <GitMark mark={f.mark} />
          </Pressable>
        )
        // A secret is never shown, an image or a deleted file has no lines, the file open beside is already read.
        return cwd && f.mark !== 'D' && kind !== 'secret' && kind !== 'image' && opened !== f.path ? (
          <FilePeek key={`f:${f.path}`} cwd={cwd} path={f.path}>
            {row}
          </FilePeek>
        ) : (
          row
        )
      }),
  ]

  return (
    <div className="flex h-full min-h-0 flex-col">
      {head ?? (
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-xs">
          <span className="font-medium text-default">{title}</span>
          {summary}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {/* With a head of its own, the head already says it's empty. */}
        {files.length === 0 ? (head ? null : <p className="px-4 py-2 text-sm text-muted">{empty}</p>) : rows(root, 0)}
      </div>
    </div>
  )
}

/** How many lines of a file its peek shows. */
const PEEK_LINES = 40

/**
 * A file of the tree held under the pointer a moment (Theo, 2026-11-05): its first lines, coloured, beside the tree —
 * read once it opens, as the disk holds it now; a click still opens it whole.
 */
function FilePeek({ cwd, path, children }: { cwd: string; path: string; children: React.ReactElement }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const [lines, setLines] = useState<string[] | null>(null)
  const [none, setNone] = useState('')
  useEffect(() => {
    if (!on) return
    let live = true
    void window.atelier
      .repoFileDiff(cwd, path, 'worktree', undefined, true)
      .then((d) => {
        if (!live) return
        // The whole file as git reads it now: every line but the removed ones.
        if (d.text.startsWith('@@')) setLines(parseDiff(d.text).filter((l) => l.kind === ' ' || l.kind === '+').map((l) => l.text))
        else setNone(d.text || t('changes.noTextDiff'))
      })
      .catch(() => live && setNone(t('changes.noTextDiff')))
    return () => {
      live = false
    }
  }, [on, cwd, path])
  const shown = lines?.slice(0, PEEK_LINES) ?? []
  const tokens = useTokens(shown.join('\n'), langOfFile(path))
  return (
    <HoverCard openDelay={450} closeDelay={60} onOpenChange={setOn}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent side="left" align="start" sideOffset={8} className="w-media overflow-hidden p-0">
        <div className="flex h-7 items-center border-b border-subtle px-3 font-mono text-xs text-muted">
          <span className="min-w-0 truncate">{path}</span>
        </div>
        {lines ? (
          <div className="max-h-80 overflow-hidden py-1.5 font-mono text-xs leading-5">
            {shown.map((text, i) => (
              <div key={i} className="flex">
                <span className="w-9 shrink-0 pr-3 text-right text-muted/45 select-none">{i + 1}</span>
                <span className="pr-3 whitespace-pre">{tokens?.[i] ? tokens[i].map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : text || ' '}</span>
              </div>
            ))}
            {lines.length === 0 && <p className="px-3 text-muted">{t('files.emptyFile')}</p>}
          </div>
        ) : (
          <p className="px-3 py-2 text-xs text-muted">{none || t('setupView.reading')}</p>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

type Row = DiffLine & { at: number }

/**
 * A file of the project, read as an editor shows it (Theo, 2026-10-17: files should
 * read better): its code coloured, one line number, a bar in the margin where it changed — green added,
 * red removed, the removed lines kept faint in place —; long stretches unchanged fold into one line you
 * open. `against`: since its last commit (`worktree`), or since the branch left its base (`branch`).
 */
export function FileReader({
  cwd,
  path,
  against = 'worktree',
  mark,
  onBack,
  range,
  local,
  live = false,
}: {
  cwd: string
  path: string
  against?: 'branch' | 'worktree'
  /** two commits compared (a release) */
  range?: DiffRange
  /** the project's folder: only what isn't committed */
  local?: boolean
  /** its git mark, when known (the Files tool): an unchanged file reads as itself, not as 'new' */
  mark?: FolderFile['mark']
  /** back to the tree: an arrow before its name */
  onBack?: () => void
  /** being written now: read often, each line that just arrived lights up and comes into view (Theo, 2026-10-20: the wow effect) */
  live?: boolean
}): React.JSX.Element {
  const [d, setD] = useState<{ text: string; truncated: boolean } | null>(null)
  const { defaultEditor } = useEditors()
  useEffect(() => {
    const read = (): void =>
      void window.atelier.repoFileDiff(cwd, path, against, range, true, local).then(setD).catch(() => setD({ text: '', truncated: false }))
    read()
    // The session may still be writing it: read again each time the folder's git moves.
    return onGitChange(cwd, read)
  }, [cwd, path, against, range?.from, range?.to, local])

  const parsed = d && d.text.startsWith('@@') ? parseDiff(d.text) : []
  const rows: Row[] = parsed.filter((l) => l.kind !== '@').map((l, at) => ({ ...l, at }))
  // Live: the changed lines not seen at the last reading, and when they came — they glow a moment.
  const known = useRef<Set<string> | null>(null)
  const cameAt = useRef(new Map<string, number>())
  const body = useRef<HTMLDivElement>(null)
  const changeKey = (r: DiffLine): string => `${r.kind}${r.text}`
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
  const glowing = (r: DiffLine): boolean => live && Date.now() - (cameAt.current.get(changeKey(r)) ?? 0) < 3000
  if (!d) return <p className="p-4 text-sm text-muted">{t('setupView.reading')}</p>
  if (!d.text.startsWith('@@')) return <p className="p-4 text-sm text-muted">{d.text || t('changes.noTextDiff')}</p>
  const firstChange = rows.find((r) => r.kind !== ' ')?.newLine ?? 1
  return (
    <DiffView
      path={path}
      lines={parsed}
      truncated={d.truncated}
      mark={mark}
      onBack={onBack}
      glow={glowing}
      bodyRef={body}
      actions={
        defaultEditor && (
          <Button variant="link" size="inline" type="button" onClick={() => void openAtLine(`${cwd}/${path}`, firstChange)}>
            {t('changes.openIn', { editor: defaultEditor.name })}
          </Button>
        )
      }
    />
  )
}
