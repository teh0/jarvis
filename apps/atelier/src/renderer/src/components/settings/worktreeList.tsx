import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { gigabytes } from '../../../../shared/format'
import { byProject, deletable, leftovers, type WorktreeFacts, type WorktreeGroup } from '../../../../shared/worktrees'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FolderOpen, Loader2, Trash2 } from '@/components/ui/icons'
import { RelativeTime } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { StateDot } from '@/components/ui/state-dot'
import { Tooltip } from '@/components/ui/tooltip'
import { EmptyState } from '@/components/ui/empty-state'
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

// One grid for every row, the project's and its worktrees': box, what holds it, branch, size, age, actions.
const GRID = 'grid grid-cols-[1.25rem_minmax(0,1.3fr)_minmax(0,1fr)_4.5rem_2.75rem_4rem] items-center gap-x-3 px-3'

/**
 * Every worktree of Jarvis's (Theo, 2026-11-04: « un endroit où voir tous les worktrees de nos projets pour les gérer »),
 * redrawn on 2026-11-17 (« pas ultra fan de l'aspect visuel ») after a direction he chose: by project, each its square,
 * its name and its weight, its worktrees under it in aligned columns — what holds it, its branch, its size, its age —;
 * the disk at the top, its freeable share and « Tout libérer »; work never committed on a line of its own, in amber.
 * The deletable ones have a box (a project's box takes all of its own), the others a grey dot saying what holds them;
 * a deletion says « Suppression… » on its rows until each is gone. The Finder and the bin show under the pointer.
 */
export function WorktreeList(): React.JSX.Element {
  const [list, setList] = useState<WorktreeFacts[] | null>(null)
  const [confirm, setConfirm] = useState<WorktreeFacts[] | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState<Set<string>>(new Set())
  const [failed, setFailed] = useState<Set<string>>(new Set())
  // A main process older than this window has no list: it shows none rather than break the settings.
  const read = (): void => {
    if (typeof window.atelier.worktrees !== 'function') return setList([])
    void window.atelier.worktrees().then(setList)
  }
  useEffect(read, [])
  if (!list) return <p className="pt-3 text-sm text-muted">{t('settings.worktrees.list.reading')}</p>
  if (list.length === 0) return <EmptyState inline className="pt-3">{t('settings.worktrees.list.none')}</EmptyState>

  const total = list.reduce((a, w) => a + w.size, 0)
  const rest = leftovers(list)
  const restSize = rest.reduce((a, w) => a + w.size, 0)
  const picked = list.filter((w) => chosen.has(w.path))
  const free = (w: WorktreeFacts): boolean => deletable(w) && !deleting.has(w.path)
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
        if (ok) setList((l) => l && l.filter((w) => w.path !== path))
        else setFailed((f) => new Set([...f, path]))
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
      <div className="flex flex-col overflow-hidden rounded-card border border-subtle">
        {byProject(list).map((g) => (
          <ProjectRows key={g.key} group={g} chosen={chosen} deleting={deleting} failed={failed} free={free} choose={choose} onDelete={(w) => setConfirm([w])} />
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

type RowsProps = {
  group: WorktreeGroup
  chosen: Set<string>
  deleting: Set<string>
  failed: Set<string>
  free: (w: WorktreeFacts) => boolean
  choose: (paths: string[], on: boolean) => void
  onDelete: (w: WorktreeFacts) => void
}

/** A project's head — its box takes all of its deletable worktrees — then its worktrees, one row each. */
function ProjectRows({ group: g, chosen, deleting, failed, free, choose, onDelete }: RowsProps): React.JSX.Element {
  const mine = g.worktrees.filter(free).map((w) => w.path)
  const all = mine.length > 0 && mine.every((p) => chosen.has(p))
  const some = mine.some((p) => chosen.has(p))
  return (
    <div className="border-b border-subtle last:border-b-0">
      <div className={cn(GRID, 'h-10 bg-base-low')}>
        {mine.length > 0 ? (
          <Checkbox checked={all ? true : some ? 'indeterminate' : false} onCheckedChange={(on) => choose(mine, on === true)} aria-label={t('settings.worktrees.list.select', { name: g.name })} />
        ) : (
          <span />
        )}
        <span className="col-span-2 flex min-w-0 items-center gap-2">
          {g.owner ? <ProjectSquare project={g.owner.path} name={g.owner.name} size={18} radius="5px" plain /> : <span className="size-4.5 shrink-0 rounded-xs border border-dashed border-normal" aria-hidden />}
          <span className="truncate text-sm font-medium text-strong">{g.name}</span>
          {!g.owner && <span className="shrink-0 text-xs text-faint">{t('settings.worktrees.list.unknownProject')}</span>}
        </span>
        <span className="text-right text-sm font-medium text-default tabular-nums">{gigabytes(g.size)}</span>
        <span className="col-span-2" />
      </div>
      {g.worktrees.map((w) => {
        const gone = deleting.has(w.path)
        return (
          <div key={w.path} className={cn('group/wt border-t border-subtle/60 py-1.5', gone && 'opacity-60')} title={w.path}>
            <div className={cn(GRID, 'min-h-7')}>
              {deletable(w) ? (
                <Checkbox checked={chosen.has(w.path)} disabled={gone} onCheckedChange={(on) => choose([w.path], on === true)} aria-label={t('settings.worktrees.list.select', { name: `${g.name} · ${w.branch}` })} />
              ) : (
                <Tooltip label={heldBy(w)} side="right">
                  <span className="flex size-3.5 items-center justify-center">
                    <StateDot state="idle" />
                  </span>
                </Tooltip>
              )}
              <span className="truncate pl-6.5 text-sm text-default">{holderWord(w)}</span>
              <span className="truncate font-mono text-xs text-muted">{w.branch || '—'}</span>
              <span className="text-right text-xs text-muted tabular-nums">{gigabytes(w.size)}</span>
              <RelativeTime date={w.modifiedAt} className="text-right text-xs text-faint" />
              <span className="flex justify-end gap-1">
                {gone ? (
                  <span className="flex items-center gap-1.5 text-xs text-muted" role="status">
                    <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
                    {t('settings.worktrees.list.deleting')}
                  </span>
                ) : (
                  <>
                    <Button variant="quiet" size="icon-xs" title={t('settings.worktrees.list.finder')} aria-label={t('settings.worktrees.list.finder')} onClick={() => window.atelier.revealInFinder(w.path)} className="opacity-0 group-hover/wt:opacity-100 focus-visible:opacity-100">
                      <FolderOpen className="size-3.5" />
                    </Button>
                    {deletable(w) && (
                      <Button variant="quiet" size="icon-xs" title={t('settings.worktrees.list.delete')} aria-label={t('settings.worktrees.list.delete')} onClick={() => onDelete(w)} className="opacity-0 group-hover/wt:opacity-100 focus-visible:opacity-100 hover:text-danger-text">
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </>
                )}
              </span>
            </div>
            {(w.changed > 0 || !w.linked || (w.unpushed ?? 0) > 0 || failed.has(w.path)) && (
              <div className={cn(GRID, 'mt-0.5')}>
                <span />
                <span className="col-span-5 flex flex-wrap items-center gap-x-3 pl-6.5 text-xs">
                  {w.changed > 0 && (
                    <span className="flex items-center gap-1.5 text-warning-text">
                      <StateDot state="attention" />
                      {t('settings.worktrees.list.changed', { count: w.changed })}
                    </span>
                  )}
                  {!w.linked && (
                    <span className="flex items-center gap-1.5 text-warning-text">
                      <StateDot state="attention" />
                      {t('settings.worktrees.list.unlinked')}
                    </span>
                  )}
                  {(w.unpushed ?? 0) > 0 && <span className="text-muted">{t('settings.worktrees.list.unpushed', { count: w.unpushed ?? 0 })}</span>}
                  {failed.has(w.path) && <span className="text-danger-text">{t('settings.worktrees.list.failed')}</span>}
                </span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
