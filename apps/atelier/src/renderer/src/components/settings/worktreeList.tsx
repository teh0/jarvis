import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { gigabytes } from '../../../../shared/format'
import { byProject, deletable, leftovers, type WorktreeFacts } from '../../../../shared/worktrees'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FolderOpen, Trash2 } from '@/components/ui/icons'
import { RelativeTime } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Tooltip } from '@/components/ui/tooltip'
import { EmptyState } from '@/components/ui/empty-state'
import { rowStates } from '@/components/ui/row'
import { stillMotion } from '@/components/ui/scene'
import { useFlip } from '@/components/mission/motion'
import { ProjectSquare } from '@/components/project/projectSquare'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

/** What holds a worktree, in a few words: its mission, a setup under way, or nothing. */
function holderWord(w: WorktreeFacts): string {
  if (w.use.kind === 'mission')
    return w.use.status === 'done' ? t('settings.worktrees.list.missionDone', { n: w.use.number ?? '' }) : t('settings.worktrees.list.mission', { n: w.use.number ?? '', title: w.use.title })
  if (w.use.kind === 'setup') return t('settings.worktrees.list.setup')
  return t('settings.worktrees.list.leftover')
}

/** Why a worktree has no box: what still holds it. */
const heldBy = (w: WorktreeFacts): string => (w.use.kind === 'setup' ? t('settings.worktrees.list.heldBySetup') : t('settings.worktrees.list.heldByMission'))

/** How long a deleted row takes to leave (settings.css `settings-leave`) before the rows under it slide up. */
const LEAVE_MS = 240

// One grid for the head and every row: box, project, what holds it, branch, never committed, size, age, actions.
const GRID = 'grid grid-cols-[1rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_5.5rem_4.5rem_3rem_3.5rem] items-center gap-x-4 px-3'

/**
 * Every worktree of Jarvis's (Theo, 2026-11-04: « un endroit où voir tous les worktrees de nos projets pour les gérer »),
 * as a plain table since 2026-11-17 (« ce tableau est moche, aucune info n'est alignée ; l'info en jaune ne fait pas
 * propre »): one head of column names, one kind of row, every row the same height and type size — the project's square
 * and name, what holds it, its branch, its work never committed as a plain count, its size, its age —, a box on every
 * row, dimmed with what holds it when it can't be deleted. The disk on top with its freeable share and « Tout libérer »;
 * a deletion says « Suppression… » on its rows, a light passing over each, until it leaves to the right and the rows
 * under it slide up; a chosen row on the selection's ground; the Finder and the bin under the pointer (settings.css).
 */
export function WorktreeList(): React.JSX.Element {
  const [list, setList] = useState<WorktreeFacts[] | null>(null)
  const [confirm, setConfirm] = useState<WorktreeFacts[] | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState<Set<string>>(new Set())
  const [failed, setFailed] = useState<Set<string>>(new Set())
  const [leaving, setLeaving] = useState<Set<string>>(new Set())
  const table = useRef<HTMLDivElement>(null)
  useFlip(table, list?.map((w) => w.path).join('\n') ?? '')
  // A main process older than this window has no list: it shows none rather than break the settings.
  const read = (): void => {
    if (typeof window.atelier.worktrees !== 'function') return setList([])
    void window.atelier.worktrees().then(setList)
  }
  useEffect(read, [])
  if (!list) return <p className="pt-3 text-sm text-muted">{t('settings.worktrees.list.reading')}</p>
  if (list.length === 0) return <EmptyState art="branch" small>{t('settings.worktrees.list.none')}</EmptyState>

  const total = list.reduce((a, w) => a + w.size, 0)
  const rest = leftovers(list)
  const restSize = rest.reduce((a, w) => a + w.size, 0)
  const picked = list.filter((w) => chosen.has(w.path))
  const choosable = list.filter((w) => deletable(w) && !deleting.has(w.path))
  const choose = (paths: string[], on: boolean): void =>
    setChosen((c) => {
      const n = new Set(c)
      for (const p of paths) on ? n.add(p) : n.delete(p)
      return n
    })
  // The dialog closes at once: each row says it is being deleted, and leaves the list as soon as its own deletion ends.
  const remove = (ws: WorktreeFacts[]): void => {
    const paths = ws.map((w) => w.path)
    setConfirm(null)
    setChosen(new Set())
    setFailed((f) => new Set([...f].filter((p) => !paths.includes(p))))
    setDeleting((d) => new Set([...d, ...paths]))
    const one = (path: string): Promise<void> =>
      window.atelier.removeWorktree(path).catch(() => false).then((ok) => {
        setDeleting((d) => new Set([...d].filter((p) => p !== path)))
        if (!ok) return setFailed((f) => new Set([...f, path]))
        // Gone: the row leaves, then the list closes over it.
        setLeaving((g) => new Set([...g, path]))
        setTimeout(() => {
          setList((l) => l && l.filter((w) => w.path !== path))
          setLeaving((g) => new Set([...g].filter((p) => p !== path)))
        }, stillMotion() ? 0 : LEAVE_MS)
      })
    void Promise.all(paths.map(one)).then(read)
  }
  const lost = (ws: WorktreeFacts[]): string => {
    const changed = ws.reduce((a, w) => a + w.changed, 0)
    if (ws.some((w) => !w.linked)) return t('settings.worktrees.list.losesUnlinked')
    return changed > 0 ? t('settings.worktrees.list.losesChanges', { count: changed }) : t('settings.worktrees.list.keepsBranch')
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      {picked.length > 0 ? (
        <div className="flex min-h-9 items-center gap-3">
          <span className="min-w-0 flex-1 text-sm text-default">{t('settings.worktrees.list.selected', { count: picked.length, size: gigabytes(picked.reduce((a, w) => a + w.size, 0)) })}</span>
          <Button size="sm" variant="quiet" onClick={() => setChosen(new Set())}>
            {t('settings.worktrees.list.clearSelection')}
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConfirm(picked)}>
            <Trash2 className="size-4" />
            {t('settings.worktrees.list.deleteSelected')}
          </Button>
        </div>
      ) : (
        <div className="flex min-h-9 flex-col gap-2">
          <div className="flex items-baseline gap-3">
            <span className="min-w-0 flex-1 text-sm text-default">{t('settings.worktrees.list.onDisk', { size: gigabytes(total) })}</span>
            {rest.length > 0 && <span className="text-xs text-muted">{t('settings.worktrees.list.freeable', { size: gigabytes(restSize) })}</span>}
            {rest.length > 0 && (
              <Button size="sm" variant="secondary" onClick={() => setConfirm(rest)}>
                {t('settings.worktrees.list.freeAll')}
              </Button>
            )}
          </div>
          {/* The freeable share on the disk's track: the rest is held, or holds work. */}
          <Progress value={(restSize / total) * 100} tone="success" />
        </div>
      )}
      <div ref={table} role="table" className="flex flex-col overflow-hidden rounded-card border border-subtle">
        <div role="row" className={cn(GRID, 'h-9 border-b border-subtle text-xs text-muted')}>
          <Checkbox
            checked={choosable.length > 0 && choosable.every((w) => chosen.has(w.path)) ? true : picked.length > 0 ? 'indeterminate' : false}
            disabled={choosable.length === 0}
            onCheckedChange={(on) => setChosen(on === true ? new Set(choosable.map((w) => w.path)) : new Set())}
            aria-label={t('settings.worktrees.list.selectAll')}
          />
          <span role="columnheader">{t('settings.worktrees.list.colProject')}</span>
          <span role="columnheader">{t('settings.worktrees.list.colHolder')}</span>
          <span role="columnheader">{t('settings.worktrees.list.colBranch')}</span>
          <span role="columnheader" className="text-right">{t('settings.worktrees.list.colChanged')}</span>
          <span role="columnheader" className="text-right">{t('settings.worktrees.list.colSize')}</span>
          <span role="columnheader" className="text-right">{t('settings.worktrees.list.colAge')}</span>
          <span />
        </div>
        {byProject(list).flatMap((g) => g.worktrees).map((w) => (
          <WorktreeRow key={w.path} w={w} chosen={chosen.has(w.path)} gone={deleting.has(w.path)} leaving={leaving.has(w.path)} failed={failed.has(w.path)} choose={choose} onDelete={() => setConfirm([w])} />
        ))}
      </div>
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.worktrees.list.confirmTitle', { count: confirm?.length ?? 0 })}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm && `${t('settings.worktrees.list.confirmLine', { size: gigabytes(confirm.reduce((a, w) => a + w.size, 0)) })} ${lost(confirm)}`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={() => confirm && remove(confirm)}>
              {t('settings.worktrees.list.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type RowProps = { w: WorktreeFacts; chosen: boolean; gone: boolean; leaving: boolean; failed: boolean; choose: (paths: string[], on: boolean) => void; onDelete: () => void }

/** One worktree: its box, its project, what holds it, its branch, its work never committed, its size, its age. */
function WorktreeRow({ w, chosen, gone, leaving, failed, choose, onDelete }: RowProps): React.JSX.Element {
  const name = w.owner?.name ?? w.project
  const box = (
    <Checkbox checked={chosen} disabled={gone || !deletable(w)} onCheckedChange={(on) => choose([w.path], on === true)} aria-label={t('settings.worktrees.list.select', { name: `${name} · ${w.branch}` })} />
  )
  return (
    <div
      role="row"
      title={w.path}
      data-flip={w.path}
      data-chosen={chosen || undefined}
      data-gone={gone || undefined}
      data-leaving={leaving || undefined}
      className={cn(GRID, rowStates(), 'settings-wt group/wt h-10 border-b border-subtle text-sm font-normal last:border-b-0')}
    >
      {deletable(w) ? box : <Tooltip label={heldBy(w)} side="right"><span className="flex">{box}</span></Tooltip>}
      <span className="flex min-w-0 items-center gap-2">
        {w.owner ? <ProjectSquare project={w.owner.path} name={w.owner.name} size={16} radius="4px" plain /> : <span className="size-4 shrink-0 rounded-xs border border-dashed border-normal" aria-hidden />}
        <span className={cn('truncate font-normal', w.owner ? 'text-default' : 'text-muted')}>{name}</span>
      </span>
      <span className={cn('truncate font-normal', gone || leaving ? 'text-muted' : 'text-default')}>{gone || leaving ? t('settings.worktrees.list.deleting') : holderWord(w)}</span>
      <span className="truncate font-mono text-xs text-muted">{w.branch || '—'}</span>
      <span className="text-right text-muted tabular-nums" title={!w.linked ? t('settings.worktrees.list.unlinked') : (w.unpushed ?? 0) > 0 ? t('settings.worktrees.list.unpushed', { count: w.unpushed ?? 0 }) : undefined}>
        {!w.linked ? '?' : w.changed > 0 ? <span className="font-normal text-default">{w.changed}</span> : '—'}
      </span>
      <span className="text-right font-normal text-default tabular-nums">{gigabytes(w.size)}</span>
      <RelativeTime date={w.modifiedAt} className="text-right text-muted" />
      <span className="flex justify-end gap-1">
        {gone || leaving ? null : failed ? (
          <span className="text-xs text-danger-text">{t('settings.worktrees.list.failed')}</span>
        ) : (
          <>
            <Button variant="quiet" size="icon-xs" title={t('settings.worktrees.list.finder')} aria-label={t('settings.worktrees.list.finder')} onClick={() => window.atelier.revealInFinder(w.path)} className="opacity-0 group-hover/wt:opacity-100 focus-visible:opacity-100">
              <FolderOpen className="size-3.5" />
            </Button>
            {deletable(w) && (
              <Button variant="quiet" size="icon-xs" title={t('settings.worktrees.list.delete')} aria-label={t('settings.worktrees.list.delete')} onClick={onDelete} className="opacity-0 group-hover/wt:opacity-100 focus-visible:opacity-100 hover:text-danger-text">
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </>
        )}
      </span>
    </div>
  )
}
