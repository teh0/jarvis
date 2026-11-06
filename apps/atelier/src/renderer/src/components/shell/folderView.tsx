// A working folder seen from Jarvis: what moved in it, and all its files, its code read in place.
import { useState } from 'react'
import type { BranchDiff } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Tabs } from '@/components/ui/tabs'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import { rowStates } from '@/components/ui/row'
import { Explorer, FileReader, type FolderFile } from '@/components/project/files'
import { GitChip, folderWord } from '@/components/shell/gitChip'
import { useGitWatch, useRepoState } from '@/lib/gitWatch'

type Open = { path: string; against: 'worktree' | 'branch'; mark?: FolderFile['mark'] }
type Row = { path: string; plus: number; minus: number }

/**
 * One folder — a project's, or a mission's worktree — wherever it is asked for (Theo, 2026-11-06: « je dois basculer
 * entre un VS Code et Jarvis »): its branch and where it lives on top; « Modifs », what lies uncommitted and what its
 * branch brings since its base; « Fichiers », its whole tree. A file opens in place, its code coloured, its changes in
 * the margin; ← goes back. All of it read again when the folder's git moves.
 */
export function FolderView({ cwd, tab: first = 'changes' }: { cwd: string; tab?: 'changes' | 'files' }): React.JSX.Element {
  const [tab, setTab] = useState(first)
  const [open, setOpen] = useState<Open | null>(null)
  const s = useRepoState(cwd)
  const [branch, setBranch] = useState<BranchDiff | null>(null)
  const [files, setFiles] = useState<FolderFile[] | null>(null)
  useGitWatch(cwd, () => {
    void window.atelier.repoBranchDiff(cwd).then(setBranch).catch(() => undefined)
    void window.atelier.git?.files(cwd).then(setFiles).catch(() => undefined)
  })
  // A file renamed reads by its new name (git says « old -> new »).
  const uncommitted: Row[] = (s?.changes ?? []).map((c) => ({ path: c.path.split(' -> ').pop() ?? c.path, plus: c.added, minus: c.removed }))
  const onBranch: Row[] = (branch?.files ?? []).map((f) => ({ path: f.path, plus: f.additions, minus: f.deletions }))
  const n = new Set([...uncommitted, ...onBranch].map((r) => r.path)).size
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="@container flex h-10 shrink-0 items-center gap-3 border-b border-subtle pr-3 pl-2">
        <Tabs
          className="shrink-0"
          label={t('folderView.label')}
          value={tab}
          onChange={(x) => {
            setTab(x)
            setOpen(null)
          }}
          tabs={[
            { id: 'changes', name: t('folderView.changes'), count: n },
            { id: 'files', name: t('folderView.files') },
          ]}
        />
        <span className="min-w-0 flex-1" />
        <span className="min-w-0 truncate font-mono text-xs text-faint @max-md:hidden" title={cwd}>{folderWord(cwd)}</span>
        {/* Its branch; the count is the tab's. */}
        <GitChip cwd={cwd} s={s && { ...s, changes: [] }} className="@max-xs:hidden" />
      </div>
      <div className="min-h-0 flex-1">
        {open ? (
          <FileReader key={`${open.against}:${open.path}`} cwd={cwd} path={open.path} against={open.against} mark={open.mark} onBack={() => setOpen(null)} live={tab === 'changes'} />
        ) : tab === 'files' ? (
          files && files.length === 0 ? (
            <EmptyState className="pt-10">{t('folderView.noFiles')}</EmptyState>
          ) : (
            <Explorer files={files ?? []} title="" head={false} empty="" closed cwd={cwd} onOpen={(path) => setOpen({ path, against: 'worktree', mark: files?.find((f) => f.path === path)?.mark ?? '' })} />
          )
        ) : n === 0 ? (
          <EmptyState className="pt-10">{t('folderView.clean')}</EmptyState>
        ) : (
          <div className="h-full overflow-y-auto pb-2">
            <Rows title={t('folderView.uncommitted')} rows={uncommitted} onOpen={(path) => setOpen({ path, against: 'worktree' })} />
            <Rows title={t('folderView.onBranch', { base: branch?.base ?? '' })} rows={onBranch} onOpen={(path) => setOpen({ path, against: 'branch' })} />
          </div>
        )}
      </div>
    </div>
  )
}

/** A group of changed files under its word: the path in mono, its `+n −m` in the diff's colours. */
function Rows({ title, rows, onOpen }: { title: string; rows: Row[]; onOpen: (path: string) => void }): React.JSX.Element | null {
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col">
      <h3 className="px-4 pt-3 pb-1 text-xs text-subtle">{title}</h3>
      {rows.map((r) => (
        <Pressable key={r.path} onClick={() => onOpen(r.path)} title={r.path} className={cn(rowStates(false), 'flex h-7 min-w-0 shrink-0 items-center gap-2 px-4 text-left font-mono text-xs text-default')}>
          <span className="min-w-0 flex-1 truncate">{r.path}</span>
          {(r.plus > 0 || r.minus > 0) && (
            <span className="shrink-0 tabular-nums">
              <span className="text-success-text">+{r.plus}</span> <span className="text-danger-text">−{r.minus}</span>
            </span>
          )}
        </Pressable>
      ))}
    </section>
  )
}
