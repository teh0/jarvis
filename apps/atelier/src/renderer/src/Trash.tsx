import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { PurgeItem, PurgeResult } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Og } from '@/components/bureau/og'
import { gigabytes } from './PurgeDialog'

/**
 * The desktop's trash (Theo, 2026-10-24: « une corbeille sur le bureau pour qu'on puisse voir tous les worktrees de
 * mission finies »): Vista's glass bin, papers in it when something can go. What it holds is what Jarvis can free —
 * the folder of a finished mission, of a shipped ticket, of a done setup (purge.ts): nothing in it exists only there.
 */
export function TrashIcon({ full, size = 48 }: { full: boolean; size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)]">
      <defs>
        <linearGradient id="corbeille-verre" x1="0" x2="1">
          <stop offset="0" stopColor="#cfe6fb" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#9cc4ea" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="corbeille-bord" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f4f9ff" />
          <stop offset="1" stopColor="#8fb3d9" />
        </linearGradient>
      </defs>
      {full && (
        <g>
          <path d="M14 13 l9 -6 l7 8 z" fill="#fff" stroke="#b8c4d0" strokeWidth="0.8" />
          <path d="M22 12 l10 -3 l3 9 z" fill="#fff6c9" stroke="#d6c37a" strokeWidth="0.8" />
          <path d="M17 15 l12 -2 l-1 6 z" fill="#e6f0fb" stroke="#a9bdd2" strokeWidth="0.8" />
        </g>
      )}
      <path d="M11 14 h26 l-3 28 a3 3 0 0 1 -3 2.6 h-14 a3 3 0 0 1 -3 -2.6 z" fill="url(#corbeille-verre)" stroke="#6f93b8" strokeWidth="1" />
      <path d="M17 18 l1.2 23 M24 18 v23 M31 18 l-1.2 23" stroke="#7fa4c9" strokeWidth="0.9" opacity="0.7" />
      <ellipse cx="24" cy="14" rx="13.5" ry="2.6" fill="url(#corbeille-bord)" stroke="#6f93b8" strokeWidth="1" />
      <path d="M15 22 q2 10 1.5 18" stroke="#fff" strokeWidth="1.4" opacity="0.6" fill="none" />
    </svg>
  )
}

/**
 * The trash's window, as Vista's Explorer shows it: a toolbar — « Vider la corbeille », « Supprimer », « Ouvrir dans
 * le Finder » —, the folders in columns (what it was, its project, its room, what it holds that is nowhere else), a
 * status bar. Removing asks first, as Windows did; what holds uncommitted work can't be ticked: git would refuse it.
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
    <div className="flex h-full min-h-0 flex-col bg-white text-[12px] text-[var(--bureau-encre)]">
      <div className="bureau-outils flex h-8 shrink-0 items-center gap-1 px-2">
        <Button variant="ghost" size="sm" className="h-6 gap-1.5 px-2 text-[12px]" disabled={safe.length === 0 || running} onClick={() => setConfirm(safe)}>
          <Og name="bin" size={14} />
          {t('trash.empty')}
        </Button>
        <Button variant="ghost" size="sm" className="h-6 gap-1.5 px-2 text-[12px]" disabled={chosen.length === 0 || running} onClick={() => setConfirm(chosen)}>
          <Og name="cross" size={14} />
          {t('trash.remove')}
        </Button>
        <Button variant="ghost" size="sm" className="h-6 gap-1.5 px-2 text-[12px]" disabled={chosen.length !== 1} onClick={() => chosen[0] && window.atelier.revealInFinder(chosen[0].path)}>
          <Og name="folder-open" size={14} />
          {t('trash.finder')}
        </Button>
      </div>
      <div className="grid h-[22px] shrink-0 grid-cols-[24px_minmax(0,1.6fr)_minmax(0,0.8fr)_80px_minmax(0,1.2fr)] items-center gap-2 border-b border-[#d5dfe5] bg-[linear-gradient(#fff,#f1f5f9)] px-2 text-[11.5px] text-[var(--bureau-encre-douce)]">
        <span />
        <span>{t('trash.col.name')}</span>
        <span>{t('trash.col.project')}</span>
        <span>{t('trash.col.size')}</span>
        <span>{t('trash.col.holds')}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items === null ? (
          <p className="px-3 py-3 text-[var(--bureau-encre-douce)]">{t('trash.reading')}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-[var(--bureau-encre-douce)]">
            <TrashIcon full={false} size={56} />
            <span>{t('trash.nothing')}</span>
          </div>
        ) : (
          items.map((x) => {
            const locked = x.uncommitted > 0
            return (
              <label
                key={x.path}
                title={x.path}
                className={cn('bureau-liste-ligne mx-1 grid h-[26px] grid-cols-[24px_minmax(0,1.6fr)_minmax(0,0.8fr)_80px_minmax(0,1.2fr)] items-center gap-2 px-1', locked ? 'opacity-60' : 'cursor-pointer', picked.has(x.path) && 'border-[#7da2ce] bg-[linear-gradient(#e6f1fd,#cfe4fb)]')}
              >
                <input type="checkbox" disabled={locked} checked={picked.has(x.path)} onChange={() => toggle(x.path)} />
                <span className="flex min-w-0 items-center gap-2">
                  <Og name="folder" size={14} />
                  <span className="truncate">
                    <b className="font-semibold">{x.label}</b>
                    {x.title && <span className="text-[var(--bureau-encre-douce)]"> — {x.title}</span>}
                  </span>
                </span>
                <span className="truncate">{x.projectName}</span>
                <span className="tabular-nums">{gigabytes(x.bytes)}</span>
                <span className={cn('truncate', locked ? 'text-etat-attention-texte' : 'text-[var(--bureau-encre-douce)]')}>
                  {locked ? t('trash.uncommitted', { count: x.uncommitted }) : x.localCommits > 0 ? t('trash.localCommits', { count: x.localCommits }) : t(`purge.reason.${x.reason}`)}
                </span>
              </label>
            )
          })
        )}
      </div>
      <div className="bureau-outils flex h-6 shrink-0 items-center gap-3 border-t border-[#c3d8ee] px-3 text-[11.5px] text-[var(--bureau-encre-douce)]">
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
