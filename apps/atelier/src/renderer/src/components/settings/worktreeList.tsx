import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { gigabytes } from '../../../../shared/format'
import { deletable, leftovers, type WorktreeFacts } from '../../../../shared/worktrees'
import { Button } from '@/components/ui/button'
import { FolderOpen, Trash2 } from '@/components/ui/icons'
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
 */
export function WorktreeList(): React.JSX.Element {
  const [list, setList] = useState<WorktreeFacts[] | null>(null)
  const [confirm, setConfirm] = useState<WorktreeFacts[] | null>(null)
  const [busy, setBusy] = useState(false)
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
  const remove = (ws: WorktreeFacts[]): void => {
    setBusy(true)
    void Promise.all(ws.map((w) => window.atelier.removeWorktree(w.path))).finally(() => {
      setBusy(false)
      setConfirm(null)
      read()
    })
  }
  const lost = (ws: WorktreeFacts[]): string => {
    const changed = ws.reduce((a, w) => a + w.changed, 0)
    if (ws.some((w) => !w.linked)) return t('settings.worktrees.list.losesUnlinked')
    return changed > 0 ? t('settings.worktrees.list.losesChanges', { count: changed }) : t('settings.worktrees.list.keepsBranch')
  }
  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex items-center gap-3 px-3">
        <span className="min-w-0 flex-1 text-sm text-muted">{t('settings.worktrees.list.total', { count: list.length, size: gigabytes(total) })}</span>
        {rest.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setConfirm(rest)}>
            {t('settings.worktrees.list.clearLeftovers', { count: rest.length, size: gigabytes(restSize) })}
          </Button>
        )}
      </div>
      <RowGroup>
        {list.map((w) => (
          <SettingsRow
            key={w.path}
            label={
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-default">{w.project}</span>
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
            <Button variant="quiet" size="icon-sm" title={t('settings.worktrees.list.finder')} aria-label={t('settings.worktrees.list.finder')} onClick={() => window.atelier.revealInFinder(w.path)}>
              <FolderOpen className="size-4" />
            </Button>
            {deletable(w) && (
              <Button variant="quiet" size="icon-sm" title={t('settings.worktrees.list.delete')} aria-label={t('settings.worktrees.list.delete')} onClick={() => setConfirm([w])} className="hover:text-danger-text">
                <Trash2 className="size-4" />
              </Button>
            )}
          </SettingsRow>
        ))}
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
            <AlertDialogAction variant="danger" disabled={busy} onClick={() => confirm && remove(confirm)}>
              {t('settings.worktrees.list.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
