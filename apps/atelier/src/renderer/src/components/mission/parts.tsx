import { cn } from 'cn'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import type { TrailEvent } from '../../../../shared/trail'
import { t, type MessageKey } from '../../../../shared/i18n'
import { MissionDashboard } from './dashboard'
import type { Ctx } from '@/components/mission/types'
import { missionId, StopAll } from '@/components/mission/header'
import { HeadState } from './headState'
import type { FeedMark } from '@/components/conversation/blocks'
import { ChevronRight, Copy, FolderOpen, GitBranch, ImagesFill, InfoFill, NotebookFill, PulseFill, Rocket, RocketLaunchFill, TicketFill, X, type LucideIcon } from '@/components/ui/icons'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Count } from '@/components/ui/pill'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Shortcut } from '@/components/ui/kbd'
import { Tooltip } from '@/components/ui/tooltip'
import { useCopied } from '@/lib/useCopied'
import { useRepoState } from '@/lib/gitWatch'
import { GitChip } from '@/components/shell/gitChip'


/**
 * The pieces a mission's channel is built from (GLOSSARY.md, 'The screen'): its 48 px head, its state
 * in a chip, its details behind a button, the tabs of its right panel, a panel's frame. Rounded, a card one step lighter than its ground with its whole
 * hairline, its kind in a tinted tile — never a rail at its side.
 */

export type Tone = 'attention' | 'active' | 'success' | 'neutral'
export const TONE_TEXT: Record<Tone, string> = { attention: 'text-warning-text', active: 'text-accent-text', success: 'text-success-text', neutral: 'text-subtle' }

/** A ticket's tone: amber when it asks you something (shared/asks.ts), blue at work, green ready or shipped, grey otherwise. */
export function ticketTone(x: TicketRow, gates: number | undefined): Tone {
  return asksUser(x, gates) ? 'attention' : x.status === 'running' ? 'active' : x.status === 'shipped' || x.status === 'ready' ? 'success' : 'neutral'
}
/**
 * A ticket's state in one word: what it waits for when it asks you something (shared/asks.ts); a wait that asks nothing
 * (a release with no yes open, a wait with neither kind nor sentence) reads ready, as its grey segment says.
 */
export function ticketWord(x: TicketRow, gates: number | undefined): string {
  if (x.status === 'waiting' && !asksUser(x, gates)) return t('mission.ticketState.ready')
  return x.status === 'waiting' ? t(`mission.wait.${x.wait_kind || 'question'}` as MessageKey) : t(`mission.ticketState.${x.status || 'upcoming'}` as MessageKey)
}
export const stepWord = (step: string): string => t(`mission.step.${step}` as MessageKey)

/**
 * The head of a mission's channel, 44 px as the shell's other heads: the rocket, its title, then where it stands
 * (headState.tsx: its ring of tickets shipped, its state in a word, what waits on you and the verb that answers it); at
 * the right the views it opens, 'Stop everything' while something runs, and its details behind a button.
 */
export function MissionHead({
  mission: m,
  projectName,
  asking,
  diff,
  onStopAll,
  onReleases,
  cwd = '',
  onFolder,
  onFiles,
  onTicket,
  onAnswer,
  right,
}: {
  mission: MissionView
  projectName: string
  asking: boolean
  diff: { plus: number; minus: number } | null
  onStopAll?: () => void
  onReleases: () => void
  /** the folder it works in, its worktree: its git in the head's chip */
  cwd?: string
  /** the chip clicked: its folder's view */
  onFolder?: () => void
  /** its whole tree, from « Fichiers » beside the git chip */
  onFiles?: () => void
  /** a ticket waiting on you, opened where it is answered */
  onTicket: (id: string) => void
  /** the brain's own question: the conversation's box */
  onAnswer: () => void
  right?: React.ReactNode
}): React.JSX.Element {
  const git = useRepoState(cwd)
  const title = m.title || t('mission.untitled')
  return (
    <header className="@container flex h-11 shrink-0 items-center gap-2 border-b border-region pr-2 pl-4 select-none">
      {/* A breadcrumb, as every page's head (ui/section-header.tsx): the project in grey, a chevron, the mission. */}
      <span className="shrink-0 truncate text-sm text-muted">{projectName}</span>
      <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" />
      <Rocket className="size-4 shrink-0 text-muted" />
      <h1 className="min-w-0 shrink truncate text-sm font-medium text-strong" title={title}>
        {title}
      </h1>
      <HeadState mission={m} asking={asking} onTicket={onTicket} onAnswer={onAnswer} />
      <GitChip cwd={cwd} s={git} diff={diff} onOpen={onFolder} onFiles={onFiles} className="@max-2xl:hidden" />
      <span className="min-w-0 flex-1" />
      {right}
      {/* Only when something really runs — its brain at work, or an agent —: a ticket left « in progress » by a session that
          is gone has nothing to stop (Theo, 2026-11-02: « quand je clique sur tout arrêter ça ne fait rien »). */}
      {onStopAll && (m.working || m.runs.some((r) => !r.ended_at)) && <StopAll onStop={onStopAll} />}
      <MissionDetails mission={m} projectName={projectName} diff={diff} onReleases={onReleases} />
    </header>
  )
}

/** What the old head said in a line, behind a button: the mission's id, its branch (copied), its folder (opened), its diff. */
function MissionDetails({ mission: m, projectName, diff, onReleases }: { mission: MissionView; projectName: string; diff: { plus: number; minus: number } | null; onReleases: () => void }): React.JSX.Element {
  const [copied, copy] = useCopied()
  const tree = (m.folder ?? '').split('/').filter(Boolean).pop() ?? ''
  const row = 'flex min-h-9 min-w-0 items-center gap-3 rounded-control px-2'
  const label = 'w-24 shrink-0 text-xs text-subtle'
  return (
    <Popover>
      <Tooltip label={t('missionChannel.details.button')}>
        <PopoverTrigger asChild>
          <Button variant="quiet" size="icon-md" type="button" className="text-muted" aria-label={t('missionChannel.details.button')}>
            <InfoFill className="size-4" />
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="end" sideOffset={6} className="w-sheet rounded-card p-2">
        <div className={row}>
          <span className={label}>{t('missionChannel.details.id')}</span>
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-default">{missionId(projectName, m.number)}</span>
        </div>
        {m.branch ? (
          <div className={row}>
            <span className={label}>{t('missionChannel.details.branch')}</span>
            <GitBranch className="size-3.5 shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-default" title={m.branch}>{copied ? t('missionChannel.details.copied') : m.branch}</span>
            <Button variant="quiet" size="icon-md" type="button"  title={t('missionChannel.details.copy')} aria-label={t('missionChannel.details.copy')} onClick={() => copy(m.branch ?? '')}>
              <Copy className="size-3.5" />
            </Button>
          </div>
        ) : (
          <p className="px-2 py-2 text-xs text-subtle">{t('missionChannel.details.noBranch')}</p>
        )}
        {tree && (
          <div className={row}>
            <span className={label}>{t('missionChannel.details.folder')}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-default" title={m.folder}>{tree}</span>
            <Button variant="quiet" size="icon-md" type="button"  title={t('missionChannel.details.reveal')} aria-label={t('missionChannel.details.reveal')} onClick={() => window.atelier.revealInFinder(m.folder ?? '')}>
              <FolderOpen className="size-3.5" />
            </Button>
          </div>
        )}
        {diff && (diff.plus > 0 || diff.minus > 0) && (
          <div className={row}>
            <span className={label}>{t('missionChannel.details.diff')}</span>
            <span className="font-mono text-xs tabular-nums">
              <span className="text-success-text">+{diff.plus}</span> <span className="text-danger-text">−{diff.minus}</span>
            </span>
          </div>
        )}
        <div className="mt-1 border-t border-muted pt-1">
          <Pressable onClick={onReleases} className={cn(row, 'w-full text-left text-sm text-default transition-colors duration-120 hover:bg-hover hover:text-default')}>
            <Rocket className="size-4 shrink-0 text-muted" />
            {t('missionChannel.details.releases')}
          </Pressable>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** The views the right panel opens: the tickets, the agents' journal, the files, the releases, the note, the gallery. */
export type PaneView = 'tickets' | 'feed' | 'files' | 'releases' | 'note' | 'gallery'
// Its folder has no icon here: the head's git chip opens it, and « Fichiers » beside it its whole tree, as in a
// discussion (Theo, 2026-11-06: « cohérence UX »; 2026-11-09: beside the chip, never among the views).
const PANE_VIEWS: [Exclude<PaneView, 'files'>, LucideIcon][] = [['tickets', TicketFill], ['feed', PulseFill], ['releases', RocketLaunchFill], ['note', NotebookFill], ['gallery', ImagesFill]]
/** The views in the head's order: ⌘1 opens the first, ⌃Tab steps to the next. */
export const PANE_ORDER: PaneView[] = PANE_VIEWS.map(([id]) => id)

/**
 * The head's icons that open them, as Discord's channel head (threads, pins, members): a filled grey glyph each, its
 * name and its shortcut (⌘1 and on, in their order, mission/page.tsx) in the kit's tooltip under it, the open one in the strong ink, no ground; a click on it again closes the panel. The tickets' one
 * says how many in its tooltip, and wears Discord's red badge on its corner when some wait on you.
 */
export function PaneTabs({ current, onPick, tickets, waiting }: { current: PaneView | null; onPick: (v: PaneView) => void; tickets: number; waiting: number }): React.JSX.Element {
  return (
    <div role="tablist" aria-label={t('missionChannel.views')} className="flex shrink-0 items-center gap-0.5">
      {PANE_VIEWS.map(([id, Icon], k) => {
        const name = id === 'tickets' && tickets > 0 ? t('missionChannel.tabs.ticketsCount', { n: tickets }) : t(`missionChannel.tabs.${id}`)
        return (
          <Tooltip
            key={id}
            label={
              <span className="flex items-center gap-3">
                {name}
                <Shortcut keys={`⌘${k + 1}`} />
              </span>
            }
          >
            {/* As Linear's view switch: quiet keys, the open one on the selection plate. */}
            <Button variant="quiet" size="icon-md" type="button" role="tab" aria-selected={current === id} aria-label={name} onClick={() => onPick(id)} className={cn('relative', current === id ? 'bg-selected text-strong' : 'text-muted')}>
              <Icon className="size-4" />
              {id === 'tickets' && <Count n={waiting} tone="alert" className="absolute -right-1.5 -bottom-1 ring-2 ring-bg-pane" />}
            </Button>
          </Tooltip>
        )
      })}
    </div>
  )
}

/** One of the panel's views but the tickets (mission/ticketList.tsx), the journal (mission/journal.tsx) and the gallery (mission/gallery.tsx): the dashboard's own. */
export function BoardBody({ view, mission, asking, ctx, events, folderTab }: { view: Exclude<PaneView, 'tickets' | 'feed' | 'gallery'>; mission: MissionView; asking: boolean; ctx: Ctx; events: TrailEvent[]; folderTab?: 'changes' | 'files' }): React.JSX.Element {
  return <MissionDashboard view={view} mission={mission} asking={asking} ctx={ctx} events={events} folderTab={folderTab} />
}

/** A panel's × . */
export function CloseButton({ onClick, label }: { onClick: () => void; label: string }): React.JSX.Element {
  return (
    <Button variant="quiet" size="icon-sm" type="button" onClick={onClick} title={label} aria-label={label} >
      <X className="size-4" />
    </Button>
  )
}

/** What a mission's channel is given by the conversation's host (conversation/conversation.tsx). */
export type MissionChannelProps = {
  mission: MissionView
  projectName: string
  /** a question of the brain waits on you */
  asking: boolean
  diff: { plus: number; minus: number } | null
  ctx: Ctx
  events: TrailEvent[]
  onStopAll?: () => void
  /**
   * the conversation, with what happened beside the words set in it — or, `team`, drawn as the team view (conversation/teamView.tsx):
   * the same conversation, kept in place when the head's toggle switches it
   */
  conversation: (marks?: FeedMark[], team?: boolean) => React.ReactNode
}
