import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { PurgeItem, PurgeResult } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Trash2 } from '@/components/design/icons'
import { squareRadius } from '@/components/bureau/projectSquare'
import { Dot } from './ChatThread'
import { gigabytes } from '../../shared/format'

/**
 * The desktop's trash (Theo, 2026-10-24: « une corbeille sur le bureau pour qu'on puisse voir tous les worktrees de
 * mission finies »): a square on the desktop with a bin drawn in it, grey while empty, white when something can go.
 * What it holds is what Jarvis can free — the folder of a finished mission, of a shipped ticket, of a done setup
 * (purge.ts): nothing in it exists only there.
 */
export function TrashIcon({ full, size = 64 }: { full: boolean; size?: number }): React.JSX.Element {
  return (
    <span className={cn('bureau-carre grid shrink-0 place-items-center', full ? 'text-[var(--bureau-encre)]' : 'text-[var(--bureau-encre-douce)]')} style={{ width: size, height: size, '--carre-r': squareRadius(size) } as React.CSSProperties} aria-hidden>
      <Trash2 style={{ width: Math.round(size * 0.44), height: Math.round(size * 0.44) }} />
    </span>
  )
}

const COLS = 'grid-cols-[20px_minmax(0,1.6fr)_minmax(0,0.8fr)_72px_minmax(0,1.3fr)]'

/**
 * The trash's window (langage.md, « Jarvis OS »): a quiet toolbar — « Vider la corbeille », « Supprimer », « Ouvrir
 * dans le Finder » in plain words —, a head row in mono grey, then one list of `.bureau-rang` rows (what it was, its
 * project, its size, its state in a word: what holds uncommitted work keeps its amber dot and can't be ticked, git
 * would refuse it), and a line of facts at the foot. Removing asks first.
 */
export default function Trash(): React.JSX.Element {
  const [items, setItems] = useState<PurgeItem[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<PurgeItem[] | null>(null)
  const [running, setRunning] = useState(false)
  const [last, setLast] = useState<PurgeResult[] | null>(null)
  const read = (): void => void window.atelier.purgeList().then(setItems)
  useEffect(read, [])
  const safe = (items ?? []).filter((x) => x.uncommitted === 0)
  const chosen = safe.filter((x) => picked.has(x.path))
  const total = (items ?? []).reduce((a, x) => a + x.bytes, 0)
  const remove = (list: PurgeItem[]): void => {
    setRunning(true)
    void window.atelier.purge(list.map((x) => x.path)).then((r) => {
      setRunning(false)
      setLast(r.results)
      setPicked(new Set())
      read()
      window.dispatchEvent(new Event('jarvis:trash-changed'))
    })
  }
  const toggle = (path: string): void => setPicked((s) => (s.has(path) ? new Set([...s].filter((x) => x !== path)) : new Set([...s, path])))

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre)] text-ui text-[var(--bureau-encre)]">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-2">
        <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui" disabled={safe.length === 0 || running} onClick={() => setConfirm(safe)}>
          {t('trash.empty')}
        </Button>
        <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui" disabled={chosen.length === 0 || running} onClick={() => setConfirm(chosen)}>
          {t('trash.remove')}
        </Button>
        <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui" disabled={chosen.length !== 1} onClick={() => chosen[0] && window.atelier.revealInFinder(chosen[0].path)}>
          {t('trash.finder')}
        </Button>
      </div>
      <div className={cn('grid h-7 shrink-0 items-center gap-3 px-4 font-mono text-note text-[var(--bureau-encre-pale)]', COLS)}>
        <span />
        <span>{t('trash.col.name')}</span>
        <span>{t('trash.col.project')}</span>
        <span className="text-right">{t('trash.col.size')}</span>
        <span>{t('trash.col.holds')}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-1.5">
        {items === null ? (
          <p className="px-4 py-2 text-note text-[var(--bureau-encre-douce)]">{t('trash.reading')}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-note text-[var(--bureau-encre-douce)]">
            <TrashIcon full={false} size={48} />
            <span>{t('trash.nothing')}</span>
          </div>
        ) : (
          items.map((x) => {
            const locked = x.uncommitted > 0
            return (
              <label
                key={x.path}
                title={x.path}
                data-on={picked.has(x.path) ? '' : undefined}
                className={cn('bureau-rang grid h-8 items-center gap-3 px-4', COLS, locked ? 'cursor-default' : 'cursor-pointer')}
              >
                <Checkbox disabled={locked} checked={picked.has(x.path)} onCheckedChange={() => toggle(x.path)} />
                <span className="min-w-0 truncate">
                  <span className={cn(locked ? 'text-[var(--bureau-encre-douce)]' : 'text-[var(--texte-lecture)]')}>{x.label}</span>
                  {x.title && <span className="text-[var(--bureau-encre-douce)]"> — {x.title}</span>}
                </span>
                <span className="truncate text-[var(--bureau-encre-douce)]">{x.projectName}</span>
                <span className="text-right font-mono text-note text-[var(--bureau-encre-douce)] tabular-nums">{gigabytes(x.bytes)}</span>
                <span className="flex min-w-0 items-center gap-2 font-mono text-note">
                  <Dot state={locked ? 'attention' : 'neutral'} />
                  <span className={cn('truncate', locked ? 'text-etat-attention-texte' : 'text-[var(--bureau-encre-douce)]')}>
                    {locked ? t('trash.uncommitted', { count: x.uncommitted }) : x.localCommits > 0 ? t('trash.localCommits', { count: x.localCommits }) : t(`purge.reason.${x.reason}`)}
                  </span>
                </span>
              </label>
            )
          })
        )}
      </div>
      <div className="flex h-7 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-4 font-mono text-note text-[var(--bureau-encre-douce)]">
        {running ? (
          <span>{t('trash.removing')}</span>
        ) : last ? (
          <span>{t('trash.removed', { count: last.filter((r) => r.ok).length, size: gigabytes(last.filter((r) => r.ok).reduce((a, r) => a + r.bytes, 0)) })}</span>
        ) : (
          <span>{items ? t('trash.status', { count: items.length, size: gigabytes(total) }) : ''}</span>
        )}
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm && confirm.length === safe.length && confirm.length > 1 ? t('trash.confirmEmptyTitle') : t('trash.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm && t('trash.confirmLine', { count: confirm.length, size: gigabytes(confirm.reduce((a, x) => a + x.bytes, 0)) })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (confirm) remove(confirm)
                setConfirm(null)
              }}
            >
              {t('trash.confirmYes')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
