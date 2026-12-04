// A working folder seen from Jarvis: what moved in it, and all its files, a file read wide over the window.
import { useRef, useState } from 'react'
import type { BranchDiff } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Tabs } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui/empty-state'
import { Explorer, type FolderFile } from '@/components/project/files'
import { FileReaderSheet, type OpenFile } from '@/components/project/fileReaderSheet'
import { GitChip, folderWord } from '@/components/shell/gitChip'
import { useGitWatch, useRepoState } from '@/lib/gitWatch'

/** A changed file: its path, its git letter (M modified, U new, A added, D deleted, R renamed), its lines. */
type Row = { path: string; mark: string; plus: number; minus: number }

/** Git's two-letter status as one letter, as editors show it: `??` new, else the first letter that says something. */
const markOf = (code: string): string => (code.includes('?') ? 'U' : (code.trim()[0] ?? 'M'))

/**
 * One folder — a project's, or a mission's worktree — wherever it is asked for (Theo, 2026-11-06: « je dois basculer
 * entre un VS Code et Jarvis »): its branch and where it lives on top; « Modifs », what lies uncommitted and what its
 * branch brings since its base; « Fichiers », its whole tree. A file opens wide over the window (fileReaderSheet.tsx;
 * Theo, 2026-12-04: the panel wrapped it), the tree kept beside it, the file marked in it: from the tree as it is on the
 * disk, from « Modifs » as its diff, the other a click away. All of it read again when the folder's git moves.
 */
export function FolderView({ cwd, tab: first = 'changes' }: { cwd: string; tab?: 'changes' | 'files' }): React.JSX.Element {
  const [tab, setTab] = useState(first)
  const [open, setOpen] = useState<OpenFile | null>(null)
  // The file last read stays marked in the tree once the reader is closed, as an editor keeps it: the focus goes back to it.
  const [marked, setMarked] = useState<OpenFile | null>(null)
  const read = (f: OpenFile): void => {
    setOpen(f)
    setMarked(f)
  }
  const panel = useRef<HTMLDivElement>(null)
  const s = useRepoState(cwd)
  const [branch, setBranch] = useState<BranchDiff | null>(null)
  const [files, setFiles] = useState<FolderFile[] | null>(null)
  useGitWatch(cwd, () => {
    void window.atelier.repoBranchDiff(cwd).then(setBranch).catch(() => undefined)
    void window.atelier.git?.files(cwd).then(setFiles).catch(() => undefined)
  })
  // A file renamed reads by its new name (git says « old -> new »).
  const uncommitted: Row[] = (s?.changes ?? []).map((c) => ({ path: c.path.split(' -> ').pop() ?? c.path, mark: markOf(c.code), plus: c.added, minus: c.removed }))
  const onBranch: Row[] = (branch?.files ?? []).map((f) => ({ path: f.path, mark: markOf(f.status), plus: f.additions, minus: f.deletions }))
  const n = new Set([...uncommitted, ...onBranch].map((r) => r.path)).size
  return (
    <div ref={panel} className="flex h-full min-h-0 flex-col">
      <div className="@container flex h-10 shrink-0 items-center gap-3 border-b border-subtle pr-3 pl-2">
        <Tabs
          className="shrink-0"
          label={t('folderView.label')}
          value={tab}
          onChange={(x) => {
            setTab(x)
            setOpen(null)
            setMarked(null)
          }}
          tabs={[
            { id: 'changes', name: t('folderView.changes'), count: n },
            { id: 'files', name: t('folderView.files') },
          ]}
        />
        <span className="min-w-0 flex-1" />
        <span className="min-w-0 truncate font-mono text-xs text-faint @max-md:hidden" title={cwd}>{folderWord(cwd)}</span>
        <GitChip cwd={cwd} s={s} className="@max-xs:hidden" />
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'files' ? (
          files && files.length === 0 ? (
            <EmptyState art="folder">{t('folderView.noFiles')}</EmptyState>
          ) : (
            <Explorer files={files ?? []} title="" head={false} empty="" closed cwd={cwd} open={marked?.path} onOpen={(path) => read({ path, against: 'worktree', mark: files?.find((f) => f.path === path)?.mark ?? '', view: 'content' })} />
          )
        ) : n === 0 ? (
          <EmptyState art="clean">{t('folderView.clean')}</EmptyState>
        ) : (
          <div className="h-full overflow-y-auto pb-2">
            <Rows title={t('folderView.uncommitted')} rows={uncommitted} cwd={cwd} open={marked?.against === 'worktree' ? marked.path : null} onOpen={(path) => read({ path, against: 'worktree', view: 'changes' })} />
            <Rows title={t('folderView.onBranch', { base: branch?.base ?? '' })} rows={onBranch} cwd={cwd} open={marked?.against === 'branch' ? marked.path : null} onOpen={(path) => read({ path, against: 'branch', view: 'changes' })} />
          </div>
        )}
      </div>
      {/* Closed, the focus goes back to the file marked in the tree: a click on a row gives it none on the Mac. */}
      <FileReaderSheet cwd={cwd} file={open} live={tab === 'changes'} onClose={() => setOpen(null)} back={() => panel.current?.querySelector<HTMLElement>("[aria-current='true']")} />
    </div>
  )
}

/** A changed file as the explorer marks it: new green, modified or renamed blue, deleted struck through. */
const asFile = (r: Row): FolderFile => ({
  path: r.path.replace(/\/$/, ''),
  mark: r.mark === 'D' ? 'D' : r.mark === 'U' || r.mark === 'A' ? 'U' : 'M',
  changedAt: 0,
  stat: r.plus > 0 || r.minus > 0 ? [r.plus, r.minus] : undefined,
})

/**
 * A group of changed files under its word, as a tree (Theo, 2026-11-06: a full path per line was « un gros pâté », the
 * name alone « on ne sait pas où est le path »): the explorer of « Fichiers », every folder open, a chain of single
 * folders in one row as VS Code compacts them — where a file is reads from its folder, what it is from its name.
 */
function Rows({ title, rows, cwd, open, onOpen }: { title: string; rows: Row[]; cwd: string; /** the file read wide, marked */ open: string | null; onOpen: (path: string) => void }): React.JSX.Element | null {
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col">
      <Explorer
        files={rows.map(asFile)}
        title=""
        empty=""
        deep
        cwd={cwd}
        open={open}
        onOpen={onOpen}
        head={
          <h3 className="flex items-center gap-2 px-4 pt-3 pb-0.5 text-xs text-subtle">
            {title}
            <span className="text-faint tabular-nums">{rows.length}</span>
          </h3>
        }
      />
    </section>
  )
}
