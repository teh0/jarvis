import { useState } from 'react'
import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { prefixOf, relativeTime, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Facts } from '@/components/design/misc'
import { Copy, FolderOpen, MoreHorizontal, Rocket } from '@/components/design/icons'
import { IdentityBand } from './identityRow'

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
 * The top of a mission's window, read in the order one asks (Theo, 2026-10-26): what it is, whether it waits on you,
 * where it stands. The identity row — the project's square, its name, « › », the mission's identifier in mono — with
 * at the right its state in one word (amber only when it waits on you), « Tout arrêter » while something runs, and
 * its gestures in a « … » menu. Then the mission's title, the largest thing in the window (`text-display` at 500), its
 * goal under it in grey; when it waits on you, what for, in amber; and its progress: a strip with a segment per
 * ticket, « 2/5 livrés », the facts in mono (the branch, which copies on a click; the worktree; the diff read from
 * git), since when it runs and how many agents work, in words.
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
  const agents = m.runs.filter((r) => !r.ended_at && !r.parent).length
  // Since when it runs: nothing in its first minute (« depuis à l'instant » reads wrong).
  const since = m.go_at && (m.status === 'running' || m.status === 'paused') && Date.now() - Date.parse(m.go_at) >= 60_000 ? relativeTime(m.go_at) : ''
  const title = m.title || t('mission.untitled')
  const goal = (m.goal || '').split('\n')[0].trim()
  const waiting = m.tickets.filter((x) => x.status === 'waiting')
  const words = [since && t('mission.since', { time: since }), agents > 0 && t('mission.agentsWorking', { count: agents })].filter(Boolean)
  return (
    <IdentityBand
      project={m.project}
      name={projectName}
      crumb={missionId(projectName, m.number)}
      className="gap-0 px-6 pt-3 pb-5"
      right={
        <>
          <span className={cn('shrink-0 text-small font-medium', state.attention ? 'text-state-attention-text' : 'text-[var(--bureau-ink-muted)]')}>{state.word}</span>
          {onStopAll && running && <StopAll onStop={onStopAll} />}
          <MissionMenu mission={m} onShowReleases={onShowReleases} />
        </>
      }
    >
      <div className="mt-row flex min-w-0 flex-col gap-1">
        <h1 className="truncate text-display font-medium text-[var(--bureau-ink-strong)]" title={title}>
          {title}
        </h1>
        {goal && goal !== title && (
          <p className="truncate text-body text-[var(--bureau-ink-muted)]" title={goal}>
            {goal}
          </p>
        )}
      </div>
      {(waiting.length > 0 || asking) && (
        <p className="mt-row flex min-w-0 items-center gap-2 text-body">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[var(--state-attention)]" />
          <span className="shrink-0 font-medium text-state-attention-text">{waiting[0] ? t(`mission.wait.${waiting[0].wait_kind || 'question'}` as Parameters<typeof t>[0]) : t('mission.wait.question')}</span>
          {waiting[0] && (
            <span className="min-w-0 truncate text-[var(--bureau-ink)]">
              <span className="font-mono text-caption text-[var(--bureau-ink-muted)]">{shortId(projectName, waiting[0].number)}</span> {waiting[0].title}
              {waiting.length > 1 && <span className="text-[var(--bureau-ink-muted)]"> · {t('mission.live.more', { count: waiting.length - 1 })}</span>}
            </span>
          )}
        </p>
      )}
      <div className="mt-row flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5">
        <ProgressStrip tickets={m.tickets} />
        <Facts items={[m.branch && { text: m.branch, copy: m.branch, title: t('mission.menu.copyBranch') }, shortFolder(m.folder ?? '')]} diff={diff} />
        {words.length > 0 && <span className="shrink-0 text-small text-[var(--bureau-ink-muted)]">{words.join(' · ')}</span>}
      </div>
    </IdentityBand>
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
              'block h-1.5 w-2.5 rounded-[1px] transition-colors duration-120',
              x.status === 'shipped' && 'bg-[var(--state-success)]',
              x.status === 'running' && 'bg-[var(--state-active)]',
              x.status === 'waiting' && 'bg-[var(--state-attention)]',
              x.status === 'dropped' && 'bg-[var(--state-neutral)] opacity-50',
              (x.status === 'upcoming' || !x.status) && 'border border-[var(--state-neutral)]',
            )}
          />
        ))}
      </span>
      <span className="text-small text-[var(--bureau-ink)] tabular-nums">{t('mission.shipped', { shipped, total: kept.length })}</span>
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
