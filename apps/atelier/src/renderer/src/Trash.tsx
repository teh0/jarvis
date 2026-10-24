import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { PurgeItem, PurgeResult } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Og } from '@/components/bureau/og'
import { gigabytes } from '../../shared/format'

/**
 * The desktop's trash (Theo, 2026-10-24: « une corbeille sur le bureau pour qu'on puisse voir tous les worktrees de
 * mission finies »), XP's (docs/design/references-xp.md): a wide white-blue bin seen from above, its two green arrows
 * in a circle, sheets sticking out when something can go. What it holds is what Jarvis can free — the folder of a finished
 * mission, of a shipped ticket, of a done setup (purge.ts): nothing in it exists only there.
 */
export function TrashIcon({ full, size = 48 }: { full: boolean; size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="drop-shadow-[1px_2px_2px_rgb(0_0_0/0.45)]">
      <defs>
        <linearGradient id="corbeille-corps" x1="0" x2="1" y1="0" y2="0.3">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#eef5fd" />
          <stop offset="0.8" stopColor="#a9c9ee" />
          <stop offset="1" stopColor="#7fa9dc" />
        </linearGradient>
        <linearGradient id="corbeille-dedans" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6f9fd8" />
          <stop offset="1" stopColor="#bcd6f3" />
        </linearGradient>
        <linearGradient id="corbeille-vert" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#8ef06e" />
          <stop offset="0.5" stopColor="#2fb52f" />
          <stop offset="1" stopColor="#127a17" />
        </linearGradient>
      </defs>
      {/* Full: sheets sticking out, behind the rim. */}
      {full && (
        <g>
          <path d="M17 15 L21 4 L32 6.5 L30 16 Z" fill="#fff6c2" stroke="#b49a3c" strokeWidth="0.7" />
          <path d="M23 15 L30 5 L38 10 L34 16 Z" fill="#ffffff" stroke="#8c9db0" strokeWidth="0.7" />
          <path d="M24.5 8.5 l7 2 M23.5 11 l6 1.8" stroke="#9fb3c8" strokeWidth="0.6" />
        </g>
      )}
      <ellipse cx="25" cy="15" rx="16.5" ry="5.2" transform="rotate(-6 25 15)" fill="url(#corbeille-dedans)" stroke="#5f8fc9" strokeWidth="0.9" />
      <path
        d="M8.6 16.4 C10 19 14 20.6 20 20.8 C28 21 37 18 41.6 12.6 L37.6 39.6 C37.2 42.6 32.6 44.4 25.6 44.4 C18.2 44.4 13.6 42.8 13.2 39.8 Z"
        fill="url(#corbeille-corps)"
        stroke="#5f8fc9"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M12 21 C13.2 28 14.2 34 15.2 39" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" fill="none" />
      {/* The recycling arrows: two green arrows around a circle, as XP's. */}
      <g transform="translate(26 31)" fill="url(#corbeille-vert)" stroke="#0f6a14" strokeWidth="0.55" strokeLinejoin="round">
        <path d="M-7.2 -1.6 A7.4 7.4 0 0 1 4.6 -5.8 L6.6 -8.2 L7.6 -0.8 L0.4 -2.2 L2.6 -4 A4.4 4.4 0 0 0 -4.2 -0.8 Z" />
        <path d="M7.2 1.6 A7.4 7.4 0 0 1 -4.6 5.8 L-6.6 8.2 L-7.6 0.8 L-0.4 2.2 L-2.6 4 A4.4 4.4 0 0 0 4.2 0.8 Z" />
      </g>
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
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-fenetre)] text-[12px] text-[var(--bureau-encre)]">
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
      <div className="grid h-[22px] shrink-0 grid-cols-[24px_minmax(0,1.6fr)_minmax(0,0.8fr)_80px_minmax(0,1.2fr)] items-center gap-2 border-b border-[var(--bureau-bord-gris)] bg-[image:var(--bureau-entete-liste)] px-2 text-[11.5px] text-[var(--bureau-encre-douce)]">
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
                className={cn('bureau-liste-ligne mx-1 grid h-[26px] grid-cols-[24px_minmax(0,1.6fr)_minmax(0,0.8fr)_80px_minmax(0,1.2fr)] items-center gap-2 px-1', locked ? 'opacity-60' : 'cursor-pointer', picked.has(x.path) && 'border-[var(--bureau-liste-choisie-bord)] bg-[image:var(--bureau-liste-choisie)]')}
              >
                <Checkbox disabled={locked} checked={picked.has(x.path)} onCheckedChange={() => toggle(x.path)} />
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
      <div className="bureau-outils flex h-6 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-3 text-[11.5px] text-[var(--bureau-encre-douce)]">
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
