import type { RefObject } from 'react'
import { ChevronRight, FileIcon, FolderIcon } from '@/components/ui/icons'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import StackLogo, { hasLogo } from './stackLogo'
import { Pressable } from '@/components/ui/pressable'
import { StateDot } from '@/components/ui/state-dot'
import { Tooltip } from '@/components/ui/tooltip'
import { fileKind } from './fileKind'
import { FilePeek } from './filePeek'
import type { FolderFile } from './files'
import './fileTree.css'

/** A folder of the tree: its own files and sub-folders, by name; `folded`, read only when opened, with its mark; `changed`, a file below it moved. */
export type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[]; folded?: FolderFile['mark']; more?: number; changed?: boolean }

/** What the rows need from their tree: which folder is open, the session's words, the file just written, the one open beside. */
export type TreeCtx = {
  isOpen: (d: Dir, depth: number) => boolean
  toggle: (d: Dir, open: boolean) => void
  /** what a folded folder holds, once read */
  read: Map<string, unknown>
  words?: Map<string, { note: string; stack: string }>
  fresh: string
  freshRow: RefObject<HTMLButtonElement | null>
  opened?: string | null
  onOpen?: (path: string) => void
  cwd?: string
}

/**
 * A changed file's name in its git colour, as an IDE shows it, the same as its dot (Theo, 2026-10-19 and 2026-11-18): new
 * green, modified amber, deleted struck through; ignored by git olive gone grey, as WebStorm (2026-11-09).
 */
const NAME_TEXT = { U: 'text-success-text', M: 'text-warning-text', D: 'text-muted line-through', I: 'text-ignored', '': 'text-default/75' } as const
const DOT = { U: 'success', M: 'attention', D: 'danger' } as const
const WORD = { U: 'files.new', M: 'files.modified', D: 'files.deleted' } as const

/** One level of the tree; where a row starts; a folder's icon after its chevron (12 px and a gap of 6). */
const STEP = 16
const INSET = 10
const TWISTIE = 18
/** A folder past this many rows opens at once: its height grown from nothing would lay thousands of rows out each frame. */
const BIG = 120

/**
 * A file's git state at its row's end, as a clean dot (Theo, 2026-11-18, in place of the « U »): green new, amber
 * modified, red deleted, its word under the pointer and for a screen reader. Ignored by git, no dot: the name's ink says
 * it, its word for a screen reader.
 */
function GitDot({ mark }: { mark: FolderFile['mark'] }): React.JSX.Element | null {
  if (mark === 'I') return <span className="sr-only">{t('files.ignored')}</span>
  if (!mark) return null
  return (
    <Tooltip label={t(WORD[mark])}>
      <span role="img" aria-label={t(WORD[mark])} className="grid size-4 shrink-0 place-items-center">
        <StateDot state={DOT[mark]} />
      </span>
    </Tooltip>
  )
}

/** The rows of a folder's content, folders first, each folder followed by its own content when open. */
export function branch(d: Dir, depth: number, ctx: TreeCtx): React.ReactNode[] {
  return [
    ...[...d.dirs.values()].sort((a, b) => a.name.localeCompare(b.name)).map((top) => folder(top, depth, ctx)),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => file(f, depth, ctx)),
  ]
}

function folder(top: Dir, depth: number, ctx: TreeCtx): React.ReactNode {
  // A chain of folders that hold only one folder reads as one row ('apps/api/src'), as VS Code shows it.
  let sub = top
  let label = top.name
  while (sub.files.length === 0 && sub.dirs.size === 1 && sub.folded === undefined && !ctx.words?.get(sub.path)) {
    sub = [...sub.dirs.values()][0]
    label = `${label}/${sub.name}`
  }
  const open = ctx.isOpen(sub, depth)
  const w = ctx.words?.get(sub.path)
  // A folded folder not read yet is not empty: its chevron says it opens.
  const empty = sub.files.length === 0 && sub.dirs.size === 0 && (sub.folded === undefined || ctx.read.has(sub.path))
  return (
    <div key={`d:${sub.path}`} className="tree-folder">
      <Pressable
        aria-expanded={empty ? undefined : open}
        onClick={() => ctx.toggle(sub, open)}
        className="tree-row flex h-8 w-full items-center gap-1.5 pr-3 text-left text-sm"
        style={{ paddingLeft: INSET + depth * STEP }}
      >
        <ChevronRight className={cn('size-3 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-90', empty && 'invisible')} />
        {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={16} /> : <FolderIcon name={label} open={open && !empty} />}
        <span className={cn('min-w-0 shrink truncate font-medium', sub.folded ? NAME_TEXT[sub.folded] : 'text-default')}>{label}</span>
        {empty && <span className="shrink-0 text-xs text-faint">{t('files.emptyFolder')}</span>}
        <span className="ml-auto flex min-w-0 items-center gap-2 pl-2">
          {w?.note && <span className="min-w-0 truncate text-right text-xs text-faint">{w.note}</span>}
          {sub.folded ? (
            <GitDot mark={sub.folded} />
          ) : (
            sub.changed && <span role="img" aria-label={t('files.changedInside')} className="grid size-4 shrink-0 place-items-center"><i className="block size-1 rounded-full bg-text-muted" /></span>
          )}
        </span>
      </Pressable>
      {open && (
        <div className="tree-unfold" data-big={sub.files.length + sub.dirs.size > BIG || undefined}>
          <div className="tree-children" style={{ '--guide': `${INSET + depth * STEP + 6}px` } as React.CSSProperties}>
            {branch(sub, depth + 1, ctx)}
            {sub.more ? (
              <p className="flex h-8 items-center text-xs text-faint" style={{ paddingLeft: INSET + (depth + 1) * STEP + TWISTIE }}>
                {t('files.more', { count: sub.more })}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

function file(f: FolderFile, depth: number, ctx: TreeCtx): React.ReactNode {
  const name = f.path.split('/').pop() ?? f.path
  const kind = fileKind(name)
  const lit = f.path === ctx.fresh
  const chosen = ctx.opened === f.path
  const row = (
    <Pressable
      key={`f:${f.path}`}
      ref={lit ? ctx.freshRow : undefined}
      onClick={() => ctx.onOpen?.(f.path)}
      aria-current={chosen ? 'true' : undefined}
      data-fresh={lit || undefined}
      className="tree-row relative flex h-8 w-full items-center gap-1.5 pr-3 text-left text-sm"
      style={{ paddingLeft: INSET + depth * STEP + TWISTIE }}
      title={ctx.cwd ? undefined : f.path}
    >
      <FileIcon name={name} />
      <span className={cn('min-w-0 flex-1 truncate', NAME_TEXT[f.mark], chosen && !f.mark && 'text-strong')}>{name}</span>
      {f.stat && (
        <span className="shrink-0 font-mono text-xs tabular-nums">
          <span className="text-success-text">+{f.stat[0]}</span> <span className="text-danger-text">−{f.stat[1]}</span>
        </span>
      )}
      <GitDot mark={f.mark} />
    </Pressable>
  )
  // A secret is never shown, an image or a deleted file has no lines, the file open beside is already read.
  return ctx.cwd && f.mark !== 'D' && kind !== 'secret' && kind !== 'image' && !chosen ? (
    <FilePeek key={`f:${f.path}`} cwd={ctx.cwd} path={f.path}>
      {row}
    </FilePeek>
  ) : (
    row
  )
}
