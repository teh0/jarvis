// A ticket's sheet: its head, its tabs and the page of the tab on screen.
import { useEffect } from 'react'
import { cn } from 'cn'
import { agentEmoji } from '@/components/mission/agentEmoji'
import type { TrailEvent } from '../../../../shared/trail'
import type { MissionView, TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { plainText, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import PlanView from '@/components/mission/plan'
import { StateDot } from '@/components/ui/state-dot'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ArrowLeft, ChevronDown, ChevronUpIcon, Copy, FileText, FolderOpen, GitPullRequest, ListChecked, MoreHorizontal, Play, Rocket, type LucideIcon } from '@/components/ui/icons'
import { IdentityRow } from '@/components/shell/identityRow'
import { Tabs } from '@/components/ui/tabs'
import { model } from '../../../../shared/templates'
import { EmptyState } from '@/components/ui/empty-state'
import type { Ctx, PeekTab } from '@/components/mission/types'
import { TicketDemo, TicketRelease, TicketDetail, StepBar } from '@/components/mission/ticketTabs'
import { QuietRef } from '@/components/ui/misc'
import { missionTicketTag } from '../../../../shared/missionNumber'

/** Each tab's icon, 14 px before its word. */
const PEEK_ICON: Record<PeekTab, LucideIcon> = { ticket: FileText, plan: ListChecked, demo: Play, release: Rocket }
const PeekIcon = ({ of: Of }: { of: LucideIcon }): React.JSX.Element => <Of aria-hidden />

/** A ticket's bar: what stands before its tabs (its way back, its type), then the tabs, on the band's ground over a rule. */
function TabBar({ lead, children }: { lead: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return (
    <nav className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-subtle bg-base-lowest px-3 [scrollbar-width:none]">
      {lead}
      {children}
    </nav>
  )
}

/** The word of a ticket's state (langage.md, 'States'): what it asks of you, said once in its head. */
function ticketState(x: TicketRow, gates = 0): { word: string; attention: boolean } {
  const status = x.status || 'upcoming'
  return { word: t(`mission.ticketState.${status}`), attention: asksUser(x, gates) }
}

/**
 * A ticket's head, read like its mission's (Theo, 2026-10-26: too little play on sizes, too much
 * stacking): in its own window its identity is in the title bar — the project's square, its name, '›', its id —; in
 * its mission's window a quiet '← Tickets › LAR-5' leads back to the board. Then its title, the largest thing (24 px
 * alone, 20 inside the mission), its state in one word and its gestures at the right; what it waits on you for in the
 * amber box, else what its agent does now; its six steps (`StepBar`); its properties in chips — its kind, its branch
 * (copied on a click), its worktree, its PR.
 */
export function TicketHead({ ticket: x, mission: m, ctx, now = Date.now(), tools, onBack }: { ticket: TicketRow; mission: MissionView; ctx: Ctx; now?: number; /** buttons of its own, at the right */ tools?: React.ReactNode; /** in its mission's window: '← Tickets', back to the board */ onBack?: () => void }): React.JSX.Element {
  const state = ticketState(x, m.gates)
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const step = x.step || run?.step || ''
  const pr = x.prs.find((p) => p.own) ?? x.prs[0]
  const id = shortId(ctx.projectName, x.number) || t('desktop.ticket')
  const waiting = asksUser(x, m.gates)
  // What it does, in words, when it waits on nobody: the step and the agent's phrase; or its demo's count.
  const phrase = run ? (
    <>
      <span aria-hidden className="shrink-0">{agentEmoji(run.agent)}</span>
      {step && <span className="shrink-0 font-medium text-strong">{t(`mission.step.${step}` as Parameters<typeof t>[0])}</span>}
      <span className="min-w-0 truncate">{run.description}</span>
    </>
  ) : x.demo ? (
    <span className="min-w-0 truncate">{t('mission.demoBadge', { ok: x.demo.ok, total: x.demo.total })}</span>
  ) : x.status === 'dropped' && x.drop_reason ? (
    <span className="min-w-0 truncate">{plainText(x.drop_reason)}</span>
  ) : null
  const identity = <IdentityRow project={x.project} name={ctx.projectName} crumb={id} />
  return (
    <header className="@container flex shrink-0 flex-col border-b border-subtle px-6 pt-4 pb-4">
      {onBack ? null : <div className="mb-4">{identity}</div>}
      <div className="flex min-w-0 items-start gap-4">
        <h1 className="min-w-0 flex-1 truncate heading-lg text-default" title={x.title}>
          {x.title}
        </h1>
        <div className="flex h-8 shrink-0 items-center gap-2">
          <span className={cn('shrink-0 text-xs font-medium', state.attention ? 'text-warning-text' : 'text-muted')}>{state.word}</span>
          {tools}
          {(x.worktree || x.branch || pr) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="quiet" size="icon-xs" aria-label={t('mission.ticketMenu.actions')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 text-sm">
                {x.worktree && (
                  <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(x.worktree)}>
                    <FolderOpen />
                    {t('mission.menu.reveal')}
                  </DropdownMenuItem>
                )}
                {x.branch && (
                  <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(x.branch)}>
                    <Copy />
                    {t('mission.menu.copyBranch')}
                  </DropdownMenuItem>
                )}
                {pr && (
                  <DropdownMenuItem onSelect={() => ctx.openInside(pr.url)}>
                    <GitPullRequest />
                    {t('mission.menu.openPr')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {/* Alone in its window, what it waits on you for in the amber box; inside its mission's, the mission's head says
          it already (Theo, 2026-10-26: remove it all): nothing but its title and its steps. */}
      {waiting && !onBack && (
        <p className="mt-4 flex min-w-0 items-center gap-2.5 rounded-control border border-warning/45 bg-warning/10 px-3 py-2 text-sm">
          <StateDot state="attention" />
          <span className="shrink-0 font-medium text-warning-text">{t(`mission.wait.${x.wait_kind || 'question'}`)}</span>
          {x.wait_text && <span className="min-w-0 truncate text-default" title={plainText(x.wait_text)}>{plainText(x.wait_text)}</span>}
        </p>
      )}
      {!waiting && !onBack && phrase && <p className="mt-3 flex min-w-0 items-center gap-2 text-sm text-default">{phrase}</p>}
      <StepBar ticket={x} runs={m.runs} gates={m.gates} now={now} className="mt-4" />
    </header>
  )
}

/**
 * A ticket's sheet (langage.md, 'Jarvis OS'): its head — the same band as the mission's —, then quiet text tabs —
 * the ticket, its plan, its test, its release —, each a page. In its own desktop window (TicketWindow), or in its
 * mission's explorer (MissionExplorer).
 */
export function TicketSheet({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  tools,
  onBack,
  prev,
  next,
  events: _events,
}: {
  /** the trail: given, a 'Live' tab shows this ticket's work as it happens */
  events?: TrailEvent[]
  mission: MissionView
  ticket: TicketRow
  ctx: Ctx
  now: number
  tab: PeekTab
  onTab: (t: PeekTab) => void
  /** buttons of its own, top right */
  tools?: React.ReactNode
  /** in its mission's window: '← Tickets', back to the board */
  onBack?: () => void
  /** in its mission's window: the tickets before and after it on the board */
  prev?: () => void
  next?: () => void
}): React.JSX.Element {
  const tabs = (['ticket', 'plan', 'demo', 'release'] as const).map((id) => ({ id, name: t(`mission.peek.${id}`), icon: <PeekIcon of={PEEK_ICON[id]} /> }))
  // In its mission's window, one bar only (Theo, 2026-10-26: the navigation logic was hard to follow):
  // the way back, the ticket's id with its neighbours, then its own tabs — the mission's tabs step aside. Esc goes back.
  useEffect(() => {
    if (!onBack) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLElement && e.target.closest('input, textarea, [role=dialog], [role=menu]'))) onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])
  const lead = onBack && (
    <span className="mr-2 flex items-center gap-1 border-r border-subtle pr-3">
      <Button variant="ghost" size="xs" type="button" onClick={onBack} title={`${t('mission.allTickets')} (Esc)`} className="self-center px-2 text-sm font-normal hover:text-strong has-[>svg]:px-2">
        <ArrowLeft className="size-4" />
        {t('mission.backToBoard')}
      </Button>
      <span aria-hidden className="mx-1 text-muted">›</span>
      <span className="mr-2 font-mono text-sm font-medium text-strong">{missionTicketTag(m, x.id) || shortId(ctx.projectName, x.number)}</span>
      {missionTicketTag(m, x.id) && <QuietRef text={shortId(ctx.projectName, x.number)} label={t('missionChannel.ticket.globalRef')} />}
      <span className="ml-1 font-mono text-xs text-muted">· {model(x.type).name}</span>
      <Button variant="quiet" size="icon-md" type="button" disabled={!prev} onClick={prev} title={t('mission.previousTicket')} aria-label={t('mission.previousTicket')} className="ml-1 self-center hover:text-strong disabled:opacity-40">
        <ChevronUpIcon className="size-4" />
      </Button>
      <Button variant="quiet" size="icon-md" type="button" disabled={!next} onClick={next} title={t('mission.nextTicket')} aria-label={t('mission.nextTicket')} className="self-center hover:text-strong disabled:opacity-40">
        <ChevronDown className="size-4" />
      </Button>
    </span>
  )
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-high">
      {onBack && <TabBar lead={lead}><Tabs tabs={tabs} value={tab} onChange={onTab} label={x.title} /></TabBar>}
      <TicketHead ticket={x} mission={m} ctx={ctx} now={now} tools={tools} onBack={onBack} />
      {!onBack && <TabBar lead={<span className="mr-2 self-center border-r border-subtle pr-3 font-mono text-xs text-muted">{model(x.type).name}</span>}><Tabs tabs={tabs} value={tab} onChange={onTab} label={x.title} /></TabBar>}
      <div className="page-surface min-h-0 flex-1 overflow-y-auto">
        {tab === 'ticket' && <TicketDetail key={x.id} ticket={x} />}
        {tab === 'plan' &&
          (x.plan?.trim() ? (
            <PlanView text={x.plan} document={<div className="px-6 py-5"><Prose text={x.plan} /></div>} />
          ) : (
            <EmptyState inline className="px-4">{t('mission.peek.noPlan')}</EmptyState>
          ))}
        {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} />}
        {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
      </div>
    </div>
  )
}
