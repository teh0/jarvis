import { useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { prefixOf } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Copy, FolderOpen, GitBranch, MoreHorizontal, Rocket, type LucideIcon } from '@/components/design/icons'
import { IdentityRow } from './identityRow'
import { TitleSlot } from './window'

/** A mission's status, from what Jarvis sees: free to talk, an agent at work, waiting on you, failed, done. */
export type Statut = 'disponible' | 'actif' | 'attention' | 'danger' | 'termine'

/** What a mission's window can show beside its conversation: one view at a time. */
export type Activity = 'tickets' | 'releases' | 'note' | 'feed' | 'files'

/** A mission's status from what Jarvis sees: a question or a test waiting, an agent at work, done, or free to talk. */
export function missionStatut(m: MissionView, asking: boolean): Statut {
  if (asking || m.tickets.some((x) => x.status === 'waiting')) return 'attention'
  if (m.status === 'done') return 'termine'
  if (m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')) return 'actif'
  return 'disponible'
}

/**
 * The one word that says where the mission stands (langage.md, « États : un vocabulaire fermé », read at the
 * mission's level): « T'attend » when something waits on you — the only amber —, else « Terminée », « Au travail »,
 * « En pause » or « En discussion », from its status.
 */
export function missionState(m: MissionView, asking: boolean): { word: string; attention: boolean } {
  const statut = missionStatut(m, asking)
  if (statut === 'attention') return { word: t('mission.state.waiting'), attention: true }
  if (statut === 'termine') return { word: t('mission.state.done'), attention: false }
  if (statut === 'actif' || m.status === 'running') return { word: t('mission.state.running'), attention: false }
  return { word: t(m.status === 'paused' ? 'mission.state.paused' : 'mission.state.discussion'), attention: false }
}

/** A mission's identifier: the project's prefix and its number, « APP-M1 »; without a number, « Mission ». */
export function missionId(projectName: string, number: number | null | undefined): string {
  return number ? `${prefixOf(projectName)}-M${number}` : t('mission.id')
}

/** A folder, short: its last two parts. */
export const shortFolder = (folder: string): string => (folder ? `…/${folder.split('/').filter(Boolean).slice(-2).join('/')}` : '')

/**
 * The top of a mission's window as on 2026-10-22 (Theo, 2026-10-26: « il faut vraiment qu'on ait le même design […]
 * tout ne se joue pas dans le changement micro des composants, mais aussi de leur composition »): one line of 40 px —
 * the mission's title at 600 in the strong ink, its state in one mono word (amber when it waits on you), its progress
 * in cells and « 0/1 livrés », its branch and its worktree in mono grey, the diff; at the right « Tout arrêter » while
 * something runs and its gestures in a « … » menu. The identity goes up into the window's title bar. What waits on you
 * is told by the state word here and by the ticket's card on the board, not by a banner.
 */
export function MissionHeader({
  mission: m,
  projectName,
  asking,
  diff = null,
  onStopAll,
  onShowReleases,
}: {
  mission: MissionView
  projectName: string
  asking: boolean
  /** the branch's diff, read from git by the host; null before it is known */
  diff?: { plus: number; minus: number } | null
  /** « Tout arrêter »: its brain and all its agents stop, once confirmed */
  onStopAll?: () => void
  /** « Voir les livraisons »: the explorer goes to that view */
  onShowReleases?: () => void
}): React.JSX.Element {
  const state = missionState(m, asking)
  // « Tout arrêter » while something runs, whatever the word says: an agent at work also while a ticket waits on you.
  const running = m.runs.some((r) => !r.ended_at) || m.tickets.some((x) => x.status === 'running')
  const title = m.title || t('mission.untitled')
  const slot = useContext(TitleSlot)
  const identity = <IdentityRow project={m.project} name={projectName} crumb={missionId(projectName, m.number)} />
  return (
    <>
      {slot && createPortal(identity, slot)}
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 whitespace-nowrap">
        {!slot && identity}
        <h1 className="min-w-0 shrink truncate text-body font-semibold text-[var(--strong-foreground)]" title={title}>
          {title}
        </h1>
        <span className={cn('shrink-0 font-mono text-small', state.attention ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>{state.word.toLowerCase()}</span>
        {m.tickets.length > 0 && <ProgressStrip tickets={m.tickets} />}
        {m.branch && <BranchFact branch={m.branch} folder={m.folder ?? ''} />}
        {diff && (diff.plus > 0 || diff.minus > 0) && (
          <span className="shrink-0 font-mono text-small tabular-nums">
            <span className="text-diff-add-text">+{diff.plus}</span> <span className="text-diff-remove-text">−{diff.minus}</span>
          </span>
        )}
        <span className="min-w-0 flex-1" />
        {onStopAll && running && <StopAll onStop={onStopAll} />}
        <MissionMenu mission={m} onShowReleases={onShowReleases} />
      </header>
    </>
  )
}

/** The branch and the worktree in mono grey, as one fact; a click copies the branch, « Copié » for a second and a half. */
function BranchFact({ branch, folder }: { branch: string; folder: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  const tree = folder.split('/').filter(Boolean).pop() ?? ''
  return (
    <button
      type="button"
      title={`${t('mission.menu.copyBranch')}${folder ? ` — ${folder}` : ''}`}
      onClick={() => {
        window.atelier.copyToClipboard(branch)
        setCopied(true)
      }}
      className="flex min-w-0 shrink items-center gap-1.5 font-mono text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--bureau-ink)]"
    >
      <GitBranch className="size-3.5 shrink-0" />
      <span className="truncate">{copied ? t('code.copied') : branch}</span>
      {tree && tree !== branch && <span className="truncate text-[var(--bureau-ink-faint)]">· {tree}</span>}
    </button>
  )
}

/** One property of the mission's head: a 28 px chip on the well, its icon in grey, its value in the ink. */
export function Chip({ icon: Icon, title, mono, children }: { icon?: LucideIcon; title?: string; mono?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <span title={title} className={cn('flex h-7 max-w-[360px] min-w-0 items-center gap-1.5 rounded-none border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] px-2.5 text-small text-[var(--bureau-ink)] tabular-nums', mono && 'font-mono')}>
      {Icon && <Icon className="size-3.5 shrink-0 text-[var(--bureau-ink-muted)]" />}
      <span className="flex min-w-0 items-center truncate">{children}</span>
    </span>
  )
}

/** The branch's chip copies it on a click; « Copié » for a second and a half. */
export function BranchChip({ branch }: { branch: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <button
      type="button"
      title={t('mission.menu.copyBranch')}
      onClick={() => {
        window.atelier.copyToClipboard(branch)
        setCopied(true)
      }}
      className="rounded-none outline-none transition-colors duration-120 hover:[&>span]:border-[var(--bureau-filet-fort)] focus-visible:[&>span]:border-[var(--bureau-filet-focus)]"
    >
      <Chip icon={GitBranch} mono>
        {copied ? t('code.copied') : branch}
      </Chip>
    </button>
  )
}

/**
 * The mission's progress at a glance: one 10 × 6 px segment per ticket in the ticket's order, in its state's colour —
 * shipped green, at work blue, waiting on you amber, to come hollow, dropped grey —, then « 2/5 livrés » in words.
 * Nothing before the first ticket.
 */
export function ProgressStrip({ tickets }: { tickets: TicketRow[] }): React.JSX.Element | null {
  if (tickets.length === 0) return null
  const sorted = [...tickets].sort((a, b) => (a.position ?? a.number ?? 0) - (b.position ?? b.number ?? 0))
  const kept = sorted.filter((x) => x.status !== 'dropped')
  const shipped = kept.filter((x) => x.status === 'shipped').length
  return (
    <span className="flex shrink-0 items-center gap-2" title={t('bureau.shipped', { shipped, total: kept.length })}>
      <span className="flex items-center gap-0.5" aria-hidden>
        {sorted.map((x) => (
          <i
            key={x.id}
            className={cn(
              'block size-1.5 transition-colors duration-120', // a cell, as the gauges of 2026-10-22
              x.status === 'shipped' && 'bg-[var(--state-success)]',
              x.status === 'running' && 'bg-[var(--state-active)]',
              x.status === 'waiting' && 'bg-[var(--state-attention)]',
              x.status === 'dropped' && 'bg-[var(--state-neutral)] opacity-50',
              (x.status === 'upcoming' || !x.status) && 'bg-[var(--bureau-jauge-vide)]',
            )}
          />
        ))}
      </span>
      <span className="font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
    </span>
  )
}

/** The mission's gestures, in a « … » menu: its folder, its branch, its releases. A PR of its own, it has none to open. */
function MissionMenu({ mission: m, onShowReleases }: { mission: MissionView; onShowReleases?: () => void }): React.JSX.Element | null {
  if (!m.folder && !m.branch && !onShowReleases) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-ink-muted)]" aria-label={t('mission.menu.actions')}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 text-body">
        {m.folder && (
          <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(m.folder ?? '')}>
            <FolderOpen />
            {t('mission.menu.reveal')}
          </DropdownMenuItem>
        )}
        {m.branch && (
          <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(m.branch ?? '')}>
            <Copy />
            {t('mission.menu.copyBranch')}
          </DropdownMenuItem>
        )}
        {onShowReleases && (
          <DropdownMenuItem onSelect={onShowReleases}>
            <Rocket />
            {t('mission.menu.releases')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The full stop (Theo, 2026-10-24: « on est d'accord qu'il n'y a aucun moyen de stopper la conversation totale ? »):
 * the brain, its agents and their commands, all at once — asked once more before it happens.
 */
function StopAll({ onStop }: { onStop: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="xs" className="text-[var(--bureau-ink-muted)]" title={t('mission.stopAll.why')} onClick={() => setOpen(true)}>
        {t('mission.stopAll.button')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent bar={t('mission.stopAll.bar')} className="w-[400px]" bodyClassName="gap-3 p-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-body font-medium text-[var(--strong-foreground)]">{t('mission.stopAll.title')}</DialogTitle>
            <DialogDescription className="text-small leading-snug text-[var(--bureau-ink-muted)]">{t('mission.stopAll.body')}</DialogDescription>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="xs" autoFocus onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              size="xs"
              onClick={() => {
                setOpen(false)
                onStop()
              }}
            >
              {t('mission.stopAll.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
