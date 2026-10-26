import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { PurgeItem, PurgeProgress, PurgeResult } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Check, FolderOpen, Recycle, Trash2 } from '@/components/design/icons'
import { EmptyState } from '@/components/bureau/pane'
import { DESKTOP_SQUARE } from '@/components/bureau/projectSquare'
import { Dot } from './ChatThread'
import { gigabytes } from '../../shared/format'

/**
 * The desktop's trash (Theo, 2026-10-24: « une corbeille sur le bureau pour qu'on puisse voir tous les worktrees de
 * mission finies »), drawn rather than an icon (Theo, 2026-10-26: « une illu plutôt que l'icône, c'est bizarre »): a
 * dark can with its ribs and rim, standing on the desktop without a tile; full, a sheet and a folder stick out of it.
 * What it holds is what Jarvis can free — the folder of a finished mission, of a shipped ticket, of a done setup
 * (purge.ts): nothing in it exists only there.
 */
export function TrashIcon({ full, size = DESKTOP_SQUARE }: { full: boolean; size?: number }): React.JSX.Element {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className="shrink-0 drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)]">
      <defs>
        <linearGradient id="trash-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a3a40" />
          <stop offset="0.45" stopColor="#5b5b63" />
          <stop offset="1" stopColor="#2a2a2f" />
        </linearGradient>
        <linearGradient id="trash-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="trash-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f4f5" />
          <stop offset="1" stopColor="#c9c9ce" />
        </linearGradient>
      </defs>
      {full && (
        <g>
          <path d="M16 15 L19 5 L28 7.5 L25.5 16 Z" fill="url(#trash-paper)" stroke="#000" strokeOpacity="0.25" strokeWidth="0.5" />
          <path d="M20.5 8 L26 9.5 M20 10 L25 11.3 M19.5 12 L23.5 13" stroke="#8a8a92" strokeWidth="0.6" />
          <path d="M22 16 L23.5 9 L28 9 L29 8 L33 8.5 L32.5 16 Z" fill="#e3a82b" stroke="#000" strokeOpacity="0.3" strokeWidth="0.5" />
          <path d="M23 16 L24.5 11 L33.8 11.4 L32.6 16 Z" fill="#f2c04a" />
        </g>
      )}
      <path d="M11.5 16.5 L36.5 16.5 L34 43 Q33.8 44.5 32.3 44.5 L15.7 44.5 Q14.2 44.5 14 43 Z" fill="url(#trash-body)" stroke="#000" strokeOpacity="0.45" strokeWidth="0.6" />
      <path d="M17.5 20 L18.3 41 M24 20 L24 41 M30.5 20 L29.7 41" stroke="#000" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M18 20 L18.8 41 M24.5 20 L24.5 41 M31 20 L30.2 41" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.6" strokeLinecap="round" />
      <path d="M12.5 17 L35.5 17 L35 23 L13 23 Z" fill="url(#trash-shine)" />
      <rect x="10.5" y="14.5" width="27" height="3.2" rx="1" fill="#6e6e77" stroke="#000" strokeOpacity="0.45" strokeWidth="0.6" />
      <rect x="11" y="14.8" width="26" height="1" rx="0.5" fill="#fff" fillOpacity="0.3" />
    </svg>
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
  // A freeing as it goes (Theo, 2026-10-26: « on ne voit pas de progression »): the one being freed, those freed.
  const [progress, setProgress] = useState<PurgeProgress | null>(null)
  useEffect(() => window.atelier.onPurgeProgress(setProgress), [])
  const [last, setLast] = useState<PurgeResult[] | null>(null)
  const read = (): void => void window.atelier.purgeList().then(setItems)
  useEffect(read, [])
  const safe = (items ?? []).filter((x) => x.uncommitted === 0)
  const chosen = safe.filter((x) => picked.has(x.path))
  const total = (items ?? []).reduce((a, x) => a + x.bytes, 0)
  const remove = (list: PurgeItem[]): void => {
    setRunning(true)
    setProgress({ path: '', freed: [], done: 0, total: list.length, bytes: 0 })
    void window.atelier.purge(list.map((x) => x.path)).then((r) => {
      setRunning(false)
      setProgress(null)
      setLast(r.results)
      setPicked(new Set())
      read()
      window.dispatchEvent(new Event('jarvis:trash-changed'))
    })
  }
  const toggle = (path: string): void => setPicked((s) => (s.has(path) ? new Set([...s].filter((x) => x !== path)) : new Set([...s, path])))

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre)] text-body text-[var(--bureau-ink)]">
      {/* The toolbar, 44 px: each gesture a word with its icon; « Vider la corbeille » is the only one that stands out. */}
      <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-3">
        <Button variant="outline" size="sm" disabled={safe.length === 0 || running} onClick={() => setConfirm(safe)}>
          <Recycle />
          {t('trash.empty')}
        </Button>
        <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled={chosen.length === 0 || running} onClick={() => setConfirm(chosen)}>
          <Trash2 />
          {t('trash.remove')}
        </Button>
        <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" disabled={chosen.length !== 1} onClick={() => chosen[0] && window.atelier.revealInFinder(chosen[0].path)}>
          <FolderOpen />
          {t('trash.finder')}
        </Button>
      </div>
      {/* The head row only over rows: nothing in the trash, nothing to head. */}
      {items !== null && items.length > 0 && (
      <div className={cn('grid h-8 shrink-0 items-center gap-3 px-5 font-mono text-caption font-medium tracking-[0.08em] uppercase text-[var(--bureau-ink-faint)]', COLS)}>
        <span />
        <span>{t('trash.col.name')}</span>
        <span>{t('trash.col.project')}</span>
        <span className="text-right">{t('trash.col.size')}</span>
        <span>{t('trash.col.holds')}</span>
      </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
        {items === null ? (
          <p className="px-3 py-2 text-body text-[var(--bureau-ink-muted)]">{t('trash.reading')}</p>
        ) : items.length === 0 ? (
          <EmptyState icon={Recycle}>{t('trash.nothing')}</EmptyState>
        ) : (
          items.map((x) => {
            const locked = x.uncommitted > 0
            // While freeing: the one under way says so, those done before it are ticked and fade, those after wait.
            const now = running && progress?.path === x.path
            const freed = running && !!progress?.freed.includes(x.path)
            return (
              <label
                key={x.path}
                title={x.path}
                data-on={picked.has(x.path) ? '' : undefined}
                className={cn('bureau-rang grid h-10 shrink-0 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 transition-opacity duration-200', COLS, locked ? 'cursor-default' : 'cursor-pointer', freed && 'opacity-40')}
              >
                <Checkbox disabled={locked} checked={picked.has(x.path)} onCheckedChange={() => toggle(x.path)} />
                <span className="min-w-0 truncate">
                  <span className={cn(locked ? 'text-[var(--bureau-ink-muted)]' : 'font-medium text-[var(--strong-foreground)]')}>{x.label}</span>
                  {x.title && <span className="text-[var(--bureau-ink-muted)]"> — {x.title}</span>}
                </span>
                <span className="truncate text-[var(--bureau-ink-muted)]">{x.projectName}</span>
                <span className="text-right font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{gigabytes(x.bytes)}</span>
                {now || freed ? (
                  <span className={cn('flex min-w-0 items-center gap-2 font-mono text-small', now ? 'text-state-active-text' : 'text-state-success-text')}>
                    {now ? <Dot state="active" /> : <Check className="size-3.5" />}
                    <span className="truncate">{t(now ? 'trash.freeing' : 'trash.freed')}</span>
                  </span>
                ) : (
                <span className="flex min-w-0 items-center gap-2 font-mono text-small">
                  <Dot state={locked ? 'attention' : 'neutral'} />
                  <span className={cn('truncate', locked ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>
                    {locked ? t('trash.uncommitted', { count: x.uncommitted }) : x.localCommits > 0 ? t('trash.localCommits', { count: x.localCommits }) : t(`purge.reason.${x.reason}`)}
                  </span>
                </span>
                )}
              </label>
            )
          })
        )}
      </div>
      <div className="flex h-8 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-5 font-mono text-small text-[var(--bureau-ink-muted)]">
        {running && progress ? (
          <>
            <span className="shrink-0">{t('trash.removingOf', { n: Math.min(progress.done + 1, progress.total), count: progress.total })}</span>
            {/* A bar of cells, one per folder: done white, the one under way breathing. */}
            <span className="flex flex-1 gap-[2px]" aria-hidden>
              {Array.from({ length: progress.total }, (_, k) => (
                <i key={k} className={cn('block h-1.5 flex-1', k < progress.done ? 'bg-[var(--strong-foreground)]' : k === progress.done ? 'animate-pulse bg-[var(--bureau-ink-muted)] motion-reduce:animate-none' : 'bg-[var(--bureau-survol)]')} />
              ))}
            </span>
            <span className="shrink-0 tabular-nums">{gigabytes(progress.bytes)}</span>
          </>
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
