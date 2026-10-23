import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { PurgeItem, PurgeResult } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FolderOpen } from '@/components/design/icons'
import { Ident } from '@/components/design/misc'
import { StateLabel } from '@/components/design/state'

/** « 8,2 Go », « 340 Mo »: a folder's room, as people say it. */
export const gigabytes = (bytes: number): string =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`
    : `${Math.max(1, Math.round(bytes / 1024 ** 2))} Mo`

/**
 * The folders that can go, one by one, before anything is removed (Theo, 2026-10-23: « voir le détail de la
 * suppression, consulter les worktrees à supprimer »): what each belongs to, why it can go, its room, and what it
 * holds that exists nowhere else — uncommitted work, unchecked from the start since git would refuse it anyway;
 * commits on no remote, which its branch keeps. Each one opens in the Finder. Then, once freed, what became of each.
 */
export default function PurgeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }): React.JSX.Element {
  const [items, setItems] = useState<PurgeItem[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<PurgeResult[] | null>(null)
  useEffect(() => {
    if (!open) return
    setItems(null)
    setResults(null)
    void window.atelier.purgeList().then((list) => {
      setItems(list)
      setPicked(new Set(list.filter((x) => x.uncommitted === 0).map((x) => x.path)))
    })
  }, [open])
  const chosen = (items ?? []).filter((x) => picked.has(x.path))
  const freed = (results ?? []).filter((r) => r.ok).reduce((a, r) => a + r.bytes, 0)
  const run = (): void => {
    setRunning(true)
    void window.atelier
      .purge(chosen.map((x) => x.path))
      .then((r) => setResults(r.results))
      .finally(() => setRunning(false))
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !running && onOpenChange(o)}>
      <DialogContent className="flex max-h-[80vh] flex-col gap-0 p-0 sm:max-w-[720px]">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="text-page">{t('purge.title')}</DialogTitle>
          <DialogDescription className="text-note">{results ? t('purge.done', { size: gigabytes(freed) }) : t('purge.description')}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {items === null && <p className="px-5 py-4 text-ui text-muted-foreground">{t('purge.reading')}</p>}
          {items?.length === 0 && <p className="px-5 py-4 text-ui text-muted-foreground">{t('purge.none')}</p>}
          {items?.map((x) => {
            const r = results?.find((y) => y.path === x.path)
            const on = picked.has(x.path)
            return (
              <div key={x.path} className={cn('flex flex-col gap-0.5 px-5 py-2', results && !r && 'opacity-50')}>
                <div className="flex min-h-7 items-center gap-3">
                  {results ? (
                    <span className="w-24 shrink-0">
                      {r ? <StateLabel state={r.ok ? 'done' : 'stopped'} label={r.ok ? t('purge.removed') : t('purge.kept')} muted={!r.ok} /> : <span className="text-note text-muted-foreground">{t('purge.untouched')}</span>}
                    </span>
                  ) : (
                    <Checkbox
                      checked={on}
                      disabled={running}
                      onCheckedChange={(c) =>
                        setPicked((s) => {
                          const n = new Set(s)
                          if (c) n.add(x.path)
                          else n.delete(x.path)
                          return n
                        })
                      }
                      aria-label={x.label}
                    />
                  )}
                  <Ident>{x.label}</Ident>
                  <span className="min-w-0 flex-1 truncate text-ui">{x.title}</span>
                  <span className="shrink-0 text-note text-muted-foreground">{x.projectName}</span>
                  <span className="shrink-0 text-note text-muted-foreground">{t(`purge.reason.${x.reason}`)}</span>
                  <span className="w-16 shrink-0 text-right font-mono text-note tabular-nums">{gigabytes(x.bytes)}</span>
                  <Button variant="ghost" size="icon" className="size-7 shrink-0" title={t('purge.finder')} onClick={() => window.atelier.revealInFinder(x.path)}>
                    <FolderOpen className="size-3.5" />
                  </Button>
                </div>
                <span className="truncate pl-7 font-mono text-micro text-muted-foreground/70">{x.path}</span>
                {r && !r.ok && r.reason && <span className="pl-7 text-note text-muted-foreground">{r.reason}</span>}
                {!r && x.uncommitted > 0 && <span className="pl-7 text-note text-muted-foreground">{t('purge.uncommitted', { count: x.uncommitted })}</span>}
                {!r && x.localCommits > 0 && <span className="pl-7 text-note text-muted-foreground">{t('purge.localCommits', { count: x.localCommits })}</span>}
              </div>
            )
          })}
        </div>
        <DialogFooter className="items-center border-t px-5 py-3">
          {results ? (
            <Button size="sm" className="h-7 text-ui" onClick={() => onOpenChange(false)}>
              {t('purge.close')}
            </Button>
          ) : (
            <>
              <span className="mr-auto text-note text-muted-foreground">{t('purge.picked', { count: chosen.length, size: gigabytes(chosen.reduce((a, x) => a + x.bytes, 0)) })}</span>
              <Button variant="ghost" size="sm" className="h-7 text-ui text-muted-foreground" disabled={running} onClick={() => onOpenChange(false)}>
                {t('purge.later')}
              </Button>
              <Button size="sm" className="h-7 text-ui" disabled={running || chosen.length === 0} onClick={run}>
                {running ? t('app.purging') : t('purge.run', { size: gigabytes(chosen.reduce((a, x) => a + x.bytes, 0)) })}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
