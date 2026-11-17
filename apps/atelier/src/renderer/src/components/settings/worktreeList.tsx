import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { gigabytes } from '../../../../shared/format'
import { deletable, leftovers, type WorktreeFacts } from '../../../../shared/worktrees'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FolderOpen, Loader2, Trash2 } from '@/components/ui/icons'
import { ProjectSquare } from '@/components/project/projectSquare'
import { RelativeTime } from '@/components/ui/misc'
import { StateDot } from '@/components/ui/state-dot'
import { EmptyState } from '@/components/ui/empty-state'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

/** What holds a worktree, in a few words: its mission, a setup under way, or nothing. */
function holderWord(w: WorktreeFacts): string {
  if (w.use.kind === 'mission')
    return w.use.status === 'done' ? t('settings.worktrees.list.missionDone', { n: w.use.number ?? '' }) : t('settings.worktrees.list.mission', { n: w.use.number ?? '', title: w.use.title })
  if (w.use.kind === 'setup') return t('settings.worktrees.list.setup')
  return t('settings.worktrees.list.leftover')
}

/**
 * Every worktree of Jarvis's, the biggest first (Theo, 2026-11-04: « un endroit où voir tous les worktrees de nos
 * projets pour les gérer »), in place of the trash that knew only shipped tickets and done missions: each its project
 * and what holds it, its branch, its size, what deleting it would lose — work never committed in amber, commits never
 * pushed —, the Finder and, when nothing live holds it, its deletion, said before it happens. « Delete the leftovers »
 * takes at once what nothing holds and holds no uncommitted work.
 * Each row carries its project's square (Theo, 2026-11-17); the deletable ones a box to choose several and delete them
 * in one go, and a row being deleted says so until it is gone — the list is never read again before all are done.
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
    void window.atelier.worktrees().then((l) => setList([...l].sort((a, b) => b.size - a.size)))
  }
  useEffect(read, [])
  if (!list) return <p className="px-3 pt-3 text-sm text-muted">{t('settings.worktrees.list.reading')}</p>
  if (list.length === 0) return <EmptyState inline className="px-3 pt-3">{t('settings.worktrees.list.none')}</EmptyState>
  const total = list.reduce((a, w) => a + w.size, 0)
  const rest = leftovers(list)
  const restSize = rest.reduce((a, w) => a + w.size, 0)
  const choosable = list.filter((w) => deletable(w) && !deleting.has(w.path))
  const picked = list.filter((w) => chosen.has(w.path))
  const toggle = (path: string, on: boolean): void => setChosen((c) => {
    const n = new Set(c)
    if (on) n.add(path)
    else n.delete(path)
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
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex min-h-8 items-center gap-3 px-3">
        <Checkbox
          checked={choosable.length > 0 && picked.length === choosable.length ? true : picked.length > 0 ? 'indeterminate' : false}
          disabled={choosable.length === 0}
          onCheckedChange={(on) => setChosen(on === true ? new Set(choosable.map((w) => w.path)) : new Set())}
          aria-label={t('settings.worktrees.list.selectAll')}
          title={t('settings.worktrees.list.selectAll')}
        />
        {picked.length > 0 ? (
          <>
            <span className="min-w-0 flex-1 text-sm text-default">{t('settings.worktrees.list.selected', { count: picked.length, size: gigabytes(picked.reduce((a, w) => a + w.size, 0)) })}</span>
            <Button size="sm" variant="quiet" onClick={() => setChosen(new Set())}>
              {t('settings.worktrees.list.clearSelection')}
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirm(picked)}>
              <Trash2 className="size-4" />
              {t('settings.worktrees.list.deleteSelected')}
            </Button>
          </>
        ) : (
          <span className="min-w-0 flex-1 text-sm text-muted">{t('settings.worktrees.list.total', { count: list.length, size: gigabytes(total) })}</span>
        )}
        {picked.length === 0 && rest.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setConfirm(rest)}>
            {t('settings.worktrees.list.clearLeftovers', { count: rest.length, size: gigabytes(restSize) })}
          </Button>
        )}
      </div>
      <RowGroup>
        {list.map((w) => {
          const gone = deleting.has(w.path)
          return (
          <SettingsRow
            key={w.path}
            className={cn(gone && 'opacity-60')}
            before={
              <span className="flex shrink-0 items-center gap-3">
                {/* A box only where deleting is allowed; the others keep its place so the squares line up. */}
                {deletable(w) ? (
                  <Checkbox checked={chosen.has(w.path)} disabled={gone} onCheckedChange={(on) => toggle(w.path, on === true)} aria-label={t('settings.worktrees.list.select', { name: w.owner?.name ?? w.project })} />
                ) : (
                  <span className="size-3.5" aria-hidden />
                )}
                {w.owner ? <ProjectSquare project={w.owner.path} name={w.owner.name} size={20} radius="5px" plain /> : <span className="size-5 rounded-xs bg-subtle" aria-hidden />}
              </span>
            }
            label={
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-default">{w.owner?.name ?? w.project}</span>
                <span className="truncate text-sm text-muted">{holderWord(w)}</span>
              </span>
            }
            description={
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted" title={w.path}>
                <span className="tabular-nums">{gigabytes(w.size)}</span>
                {w.branch && <span className="truncate font-mono">{w.branch}</span>}
                {w.changed > 0 && (
                  <span className="flex items-center gap-1 text-warning-text">
                    <StateDot state="attention" />
                    {t('settings.worktrees.list.changed', { count: w.changed })}
                  </span>
                )}
                {!w.linked && (
                  <span className="flex items-center gap-1 text-warning-text">
                    <StateDot state="attention" />
                    {t('settings.worktrees.list.unlinked')}
                  </span>
                )}
                {w.unpushed !== null && w.unpushed > 0 && <span>{t('settings.worktrees.list.unpushed', { count: w.unpushed })}</span>}
                <RelativeTime date={w.modifiedAt} />
              </span>
            }
          >
            {gone ? (
              <span className="flex items-center gap-1.5 text-xs text-muted" role="status">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                {t('settings.worktrees.list.deleting')}
              </span>
            ) : (
            <>
            {failed.has(w.path) && <span className="text-xs text-danger-text">{t('settings.worktrees.list.failed')}</span>}
            <Button variant="quiet" size="icon-sm" title={t('settings.worktrees.list.finder')} aria-label={t('settings.worktrees.list.finder')} onClick={() => window.atelier.revealInFinder(w.path)}>
              <FolderOpen className="size-4" />
            </Button>
            {deletable(w) && (
              <Button variant="quiet" size="icon-sm" title={t('settings.worktrees.list.delete')} aria-label={t('settings.worktrees.list.delete')} onClick={() => setConfirm([w])} className="hover:text-danger-text">
                <Trash2 className="size-4" />
              </Button>
            )}
            </>
            )}
          </SettingsRow>
          )
        })}
      </RowGroup>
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
