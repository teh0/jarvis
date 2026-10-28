// What a change did: a file's diff card, and the card that ends a turn with the files it touched.
import { useEffect, useState } from 'react'
import { langOfFile, useTokens } from '@/components/content/code'
import { FileMenu } from '@/components/ui/open-with'
import { cn } from 'cn'
import { Code, FileJson, FileText, ImageIcon, X, type LucideIcon } from '@/components/ui/icons'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { DiffView, editsAsDiff } from '@/components/ui/diff-view'
import { FileRows } from '@/components/mission/liveFiles'
import { parseDiff, type DiffLine } from '@/lib/diff'
import { StateDot } from '@/components/ui/state-dot'
import { Embed } from '@/components/conversation/cards'
import type { ChangedLines } from '@/components/conversation/blocks'
import { ROW, Chevron } from '@/components/conversation/rows'
import { WELL, FAILED } from '@/components/conversation/burst'

/**
 * A change to a file, as a mission's files show one (langage.md, 'Diff'): a mono row — its dot when it runs or
 * failed, the path, its `+n −m` in the diff's two colours —, then its first lines coloured, all on a click. No icon.
 */
export function ChangeCard({
  file,
  path = '',
  lines,
  state = 'done',
  error = '',
}: {
  /** as shown: relative to the project, or absolute outside it */
  file: string
  /** the real path, for its menu */
  path?: string
  lines: { sign: '+' | '-' | ' '; text: string }[]
  state?: 'running' | 'error' | 'done'
  error?: string
}): React.JSX.Element {
  const [all, setAll] = useState(false)
  const plus = lines.filter((l) => l.sign === '+').length
  const minus = lines.filter((l) => l.sign === '-').length
  // The change with a line of what's around it, not the whole unchanged block it sits in.
  const near = lines.filter((l, k) => l.sign !== ' ' || lines[k - 1]?.sign !== ' ' || lines[k + 1]?.sign !== ' ')
  const SHOWN = 8
  const shown = all ? near : near.slice(0, SHOWN)
  // Coloured as in an editor (Theo, 2026-10-20: code needs colour to read as code): the lines shown,
  // read together as one piece of their file's language.
  const tokens = useTokens(shown.map((l) => l.text).join('\n'), langOfFile(file))
  const label = file.startsWith('/') ? `…/${file.split('/').slice(-3).join('/')}` : file
  return (
    <div className="flex min-w-0 flex-col">
      <div className={cn(ROW, 'px-0')}>
        {state !== 'done' && <StateDot state={state === 'running' ? 'active' : 'danger'} />}
        <FileMenu path={path || file} label={label} className="min-w-0 truncate text-default outline-none hover:underline">
          {label}
        </FileMenu>
        <span className="shrink-0 tabular-nums">
          <span className="text-success-text">+{plus}</span> <span className="text-danger-text">−{minus}</span>
        </span>
      </div>
      {shown.length > 0 && (
        <div className={cn(WELL, 'my-0.5 px-0 py-1 whitespace-pre')}>
          {shown.map((l, n) => (
            <div
              key={n}
              className={cn('px-3', l.sign === '-' ? 'bg-danger/12' : l.sign === '+' ? 'bg-success/12' : 'opacity-60')}
            >
              <span className={cn('mr-2 inline-block w-2 select-none', l.sign === '-' ? 'text-danger-text' : 'text-success-text')}>{l.sign === ' ' ? ' ' : l.sign}</span>
              {tokens?.[n]
                ? tokens[n].map((x, k) => (
                    <span key={k} className="tok" style={x.style}>
                      {x.content}
                    </span>
                  ))
                : l.text || ' '}
            </div>
          ))}
          {near.length > SHOWN && (
            <Button variant="link" size="inline" type="button" onClick={() => setAll((x) => !x)} className="px-3 font-sans text-xs">
              {all ? t('chatView.lessLines') : t('chatView.moreLines', { count: near.length - SHOWN })}
            </Button>
          )}
        </div>
      )}
      {state === 'error' && <div className={cn(WELL, FAILED)}>{error}</div>}
    </div>
  )
}

/**
 * A run closes: the files I changed in it, as a result card (GLOSSARY.md, 'Result card') — their count and
 * their lines, how long I worked, 'according to git' when the main process counted them at the turn's end, else read
 * from my edits. A run that changed nothing says only how long I worked, in one quiet line.
 */
export function RunEnd({
  durationMs,
  files,
  source = 'edits',
  fresh = false,
  onOpen,
}: {
  durationMs: number
  files: ChangedLines[]
  source?: 'git' | 'edits'
  /** just closed: the card slides open */
  fresh?: boolean
  /** a file clicked, or the card's head (the first file): its diff in the right panel */
  onOpen?: (file: ChangedLines) => void
}): React.JSX.Element {
  const [all, setAll] = useState(false)
  // A turn that merged a branch changes hundreds of files (Theo, 2026-10-26, 449 rows on screen: a diff list needs a limit) —
  // its card shows the total and the ones that changed most; the rest opens on demand, in a list that scrolls inside.
  const many = files.length > FILES_SHOWN
  const shown = many && !all ? [...files].sort((a, b) => b.plus + b.minus - (a.plus + a.minus)).slice(0, FILES_SHOWN) : files
  const plus = files.reduce((n, f) => n + f.plus, 0)
  const minus = files.reduce((n, f) => n + f.minus, 0)
  const worked = t('chatView.worked', { duration: formatDuration(durationMs) })
  // Files outside the conversation's folder (a mission's worktree) read from their common folder, not from the disk's root.
  const common = files.length > 1 && files.every((f) => f.file.startsWith('/')) ? commonFolder(files.map((f) => f.file)) : ''
  if (files.length === 0) return <p className={cn('py-0.5 text-xs text-muted', fresh && 'stream-fade')}>{worked}</p>
  return (
    <div className={cn('my-1', fresh && 'stream-unfold')}>
      <Embed
        color="var(--text-default)"
        icon={Code}
        title={
          <Pressable type="button" onClick={onOpen && (() => onOpen(files[0]))} disabled={!onOpen} className="text-left hover:underline disabled:no-underline">
            {t('chatView.filesChanged', { count: files.length })}{' '}
            <span className="font-mono text-xs font-normal tabular-nums">
              <span className="text-success-text">+{plus}</span> <span className="text-danger-text">−{minus}</span>
            </span>
          </Pressable>
        }
        meta={`${worked}${source === 'git' ? ` · ${t('chatView.fromGit')}` : ''}`}
        className="min-w-[320px]"
      >
        <div className={cn('mt-1 flex flex-col font-mono text-xs', all && 'max-h-[336px] overflow-y-auto')}>
          {shown.map((f) => {
            const Icon = fileKindIcon(f.file)
            return (
              <Pressable key={f.path} onClick={onOpen && (() => onOpen(f))} disabled={!onOpen} className="group/file -mx-1.5 flex h-7 min-w-0 shrink-0 items-center gap-2.5 rounded-sm px-1.5 text-left hover:bg-hover disabled:hover:bg-transparent">
                <Icon className="size-4 shrink-0 text-subtle" aria-hidden />
                <span className="min-w-0 truncate text-default" title={f.path}>{f.file.slice(common.length)}</span>
                <span className="ml-auto shrink-0 pl-3 tabular-nums">
                  <span className="text-success-text">+{f.plus}</span> <span className="text-danger-text">−{f.minus}</span>
                </span>
              </Pressable>
            )
          })}
        </div>
        {many && (
          <Button variant="link" size="inline" type="button" onClick={() => setAll((x) => !x)} className="flex h-7 items-center gap-2 text-xs text-subtle">
            <Chevron className={cn(all && 'rotate-90')} />
            {all ? t('chatView.fewerFiles') : t('chatView.moreFiles', { count: files.length - FILES_SHOWN })}
          </Button>
        )}
      </Embed>
    </div>
  )
}

/** The folder some paths share, with its last slash: '/a/b/' for '/a/b/c.js' and '/a/b/d/e.js'. */
function commonFolder(paths: string[]): string {
  let folder = paths[0].slice(0, paths[0].lastIndexOf('/') + 1)
  for (const p of paths) while (!p.startsWith(folder)) folder = folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1)
  return folder
}

/** A turn's card shows this many files at most, the ones that changed most, before 'See the n others'. */
const FILES_SHOWN = 8

/** The icon of a file's kind, by its extension: an image, JSON, code, else a document. */
function fileKindIcon(file: string): LucideIcon {
  const ext = file.toLowerCase().split('.').pop() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico'].includes(ext)) return ImageIcon
  if (['json', 'jsonc', 'yaml', 'yml', 'toml'].includes(ext)) return FileJson
  if (['ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'css', 'html', 'py', 'rs', 'go', 'sh', 'sql', 'swift', 'kt', 'java', 'rb', 'php'].includes(ext)) return Code
  return FileText
}

/**
 * What a turn changed, in the right panel (Theo, 2026-10-28: « quand on clique dessus, ouvrir le bloc de fichier qui
 * affiche le fichier modifié »): its head — the count, the ×; its files in a short list when there are several, the one
 * open marked; under it that file's diff. Read from git since the HEAD the turn began on; a turn git didn't count (no
 * repo, not closed yet) reads from my own edits.
 */
export function ChangesPanel({ cwd, head, files, file, onFile, onClose }: { cwd: string; head: string; files: ChangedLines[]; /** the open one, by its `file` */ file: string; onFile: (file: string) => void; onClose: () => void }): React.JSX.Element {
  const open = files.find((f) => f.file === file) ?? files[0]
  const plus = files.reduce((n, f) => n + f.plus, 0)
  const minus = files.reduce((n, f) => n + f.minus, 0)
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-subtle pr-2 pl-4 select-none">
        <Code className="size-4 shrink-0 text-muted" aria-hidden />
        <span className="min-w-0 truncate heading-sm text-default">{t('chatView.filesChanged', { count: files.length })}</span>
        <span className="flex-1 font-mono text-xs tabular-nums">
          <span className="text-success-text">+{plus}</span> <span className="text-danger-text">−{minus}</span>
        </span>
        <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={t('shell.panel.close')} aria-label={t('shell.panel.close')}>
          <X className="size-4" />
        </Button>
      </header>
      {files.length > 1 && (
        <div className="max-h-40 shrink-0 overflow-y-auto border-b border-subtle">
          <FileRows files={files.map((f) => ({ path: f.file, title: f.path, plus: f.plus, minus: f.minus, at: 0 }))} current={open?.file} onOpen={onFile} />
        </div>
      )}
      {open && <TurnFileDiff key={open.path} cwd={cwd} head={head} file={open} />}
    </>
  )
}

/** One file of a turn, on its diff: git since the turn's HEAD, else my edits, else what lies uncommitted. */
function TurnFileDiff({ cwd, head, file }: { cwd: string; head: string; file: ChangedLines }): React.JSX.Element {
  const [d, setD] = useState<{ lines: DiffLine[]; truncated: boolean; said: string } | null>(null)
  useEffect(() => {
    let alive = true
    // A file outside the conversation's folder (another repository) is read where it lies.
    const inside = cwd && file.path.startsWith(`${cwd}/`)
    const where = inside ? cwd : file.path.slice(0, file.path.lastIndexOf('/'))
    const name = inside ? file.path.slice(cwd.length + 1) : file.path.slice(file.path.lastIndexOf('/') + 1)
    const fromEdits = { lines: editsAsDiff(file.edits ?? []), truncated: false, said: '' }
    const read = async (): Promise<void> => {
      if (!head && file.edits?.length) return setD(fromEdits)
      const r = await window.atelier.repoFileDiff(where, name, head ? { since: head } : 'worktree').catch(() => ({ text: '', truncated: false }))
      if (!alive) return
      if (r.text.startsWith('@@')) setD({ lines: parseDiff(r.text), truncated: r.truncated, said: '' })
      else if (file.edits?.length) setD(fromEdits)
      else setD({ lines: [], truncated: false, said: r.text || t('changes.noTextDiff') })
    }
    void read()
    return () => {
      alive = false
    }
  }, [cwd, head, file.path])
  if (!d) return <p className="p-4 text-sm text-muted">{t('setupView.reading')}</p>
  if (d.lines.length === 0) return <p className="p-4 text-sm text-muted">{d.said}</p>
  return <DiffView path={file.file} lines={d.lines} truncated={d.truncated} />
}
