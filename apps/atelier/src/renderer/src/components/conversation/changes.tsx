// What a turn changed: the card that ends it with the files it touched, and the panel that opens them.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Code, FileIcon, X } from '@/components/ui/icons'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { DiffView, editsAsDiff } from '@/components/ui/diff-view'
import { FileRows } from '@/components/mission/liveFiles'
import { parseDiff, type DiffLine } from '@/lib/diff'
import { ThreadCard } from '@/components/conversation/threadCard'
import { DiffBar, DiffCount } from '@/components/ui/diff-stat'
import type { ChangedLines } from '@/components/conversation/blocks'
import { Chevron } from '@/components/conversation/rows'

/**
 * A run closes: the files I changed in it, as a card of the thread (GLOSSARY.md, 'Result card') — their count and the
 * bar of the whole change, how long I worked, 'according to git' when the main process counted them at the turn's end,
 * else read from my edits; each file with its kind's icon (the tree's, file-icons.tsx), its folder grey and its name,
 * its count. A run that changed nothing says only how long I worked, in one quiet line.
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
      <ThreadCard className="min-w-80 gap-2 pb-2">
        {/* Its head: how many files, the bar of the whole change; how long I worked, and where the count comes from. */}
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-3">
            <Pressable type="button" onClick={onOpen && (() => onOpen(files[0]))} disabled={!onOpen} className="min-w-0 truncate text-left text-sm font-medium text-strong hover:underline disabled:no-underline">
              {t('chatView.filesChanged', { count: files.length })}
            </Pressable>
            <span className="flex-1" />
            <DiffBar plus={plus} minus={minus} />
            <DiffCount plus={plus} minus={minus} />
          </span>
          <span className="truncate text-xs text-muted">{`${worked}${source === 'git' ? ` · ${t('chatView.fromGit')}` : ''}`}</span>
        </span>
        <div className={cn('-mx-2 flex flex-col', all && 'max-h-84 overflow-y-auto')}>
          {shown.map((f) => {
            const path = f.file.slice(common.length)
            const cut = path.lastIndexOf('/') + 1
            return (
              <Pressable key={f.path} onClick={onOpen && (() => onOpen(f))} disabled={!onOpen} title={f.path} className="group/file chat-glide flex h-7 min-w-0 shrink-0 items-center gap-2 rounded-control px-2 text-left hover:bg-hover disabled:hover:bg-transparent">
                <FileIcon name={path.slice(cut)} />
                <span className="min-w-0 flex-1 truncate font-mono text-xs">
                  <span className="text-muted">{path.slice(0, cut)}</span>
                  <span className="text-default">{path.slice(cut)}</span>
                </span>
                <DiffCount plus={f.plus} minus={f.minus} className="pl-3" />
              </Pressable>
            )
          })}
        </div>
        {many && (
          <Button variant="link" size="inline" type="button" onClick={() => setAll((x) => !x)} className="flex h-6 items-center gap-2 text-xs text-subtle">
            <Chevron className={cn(all && 'rotate-90')} />
            {all ? t('chatView.fewerFiles') : t('chatView.moreFiles', { count: files.length - FILES_SHOWN })}
          </Button>
        )}
      </ThreadCard>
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
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-region pr-2 pl-4 select-none">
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
      else setD({ lines: [], truncated: false, said: r.text || t('changes.goneSince') })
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
