import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type RunRow, type TicketRow, type TicketStep } from '../../../../shared/entities'
import { capitalize, formatDuration, plainText, relativeTime, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { model } from '../../../../shared/templates'
import { TicketDemo, TicketDetail, TicketRelease } from '@/components/mission/ticketTabs'
import type { Ctx } from '@/components/mission/types'
import { AgentThread } from '@/components/conversation/agentThread'
import { useAgentModel, useAgentNow } from '@/components/conversation/agents'
import { ticketSteps, type TicketTab } from './ticketTab'
import { asksUser } from '../../../../shared/asks'
import PlanView from './plan'
import { Prose } from '@/components/content/prose'
import { Check, ChevronDown, ChevronUpIcon, ListChecked, Play } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { Tabs } from '@/components/ui/tabs'
import { QuietRef } from '@/components/ui/misc'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { CloseButton, stepWord, ticketTone, ticketWord } from './parts'
import { Pill } from '@/components/ui/pill'
import { Steps, type StepState } from '@/components/ui/progress'
import type { Phase } from '@/components/ui/row'
import { StateDot } from '@/components/ui/state-dot'
import { EmptyState } from '@/components/ui/empty-state'

/** '2 d ago', 'just now': a time in words, in the text face. */
export function ago(date: string | number, now = Date.now()): string {
  const r = relativeTime(date, now)
  return r === t('format.justNow') ? r : t('missionChannel.ago', { time: r })
}

export { ticketTab, type TicketTab } from './ticketTab'

/**
 * A ticket opened over the channel (Theo, 2026-10-27), read like a page: its title, then its id, kind and age in grey.
 * Under it two columns as a Discord channel: at the left its state in words and where it is over a thin line of how
 * far it went, then plain tabs: the ticket, its plan, its demo, its release, scrolling between them and, when the
 * ticket waits on you, the bar pinned at the bottom that says what for and answers it, whatever the tab (Theo,
 * 2026-10-27: the test buttons were odd outside the demo tab); at the right its
 * agents, always in view. An agent picked there opens its thread in the left column (`agent`), '←' back to the tab;
 * 'Reply' and 'Something's wrong…' go to the conversation's box (`onAnswer`).
 */
export function TicketPanel({
  mission: m,
  ticket: x,
  ctx,
  now,
  tab,
  onTab,
  agent,
  onAgent,
  onClose,
  onAnswer,
  prev,
  next,
}: {
  mission: MissionView
  ticket: TicketRow
  ctx: Ctx
  now: number
  tab: TicketTab
  onTab: (tab: TicketTab) => void
  /** the agent whose thread the left column shows, instead of the tabs */
  agent: RunRow | null
  onAgent: (run: RunRow | null) => void
  onClose?: () => void
  onAnswer: () => void
  /** the ticket before and after it in the list, and how to go there */
  prev?: { go: () => void; tag: string }
  next?: { go: () => void; tag: string }
}): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const tag = missionTicketTag(m, x.id)
  const hop = (to: { tag: string } | undefined, key: 'prev' | 'next'): string => (to?.tag ? t(`missionChannel.ticket.${key}To`, { tag: to.tag }) : t(`missionChannel.ticket.${key}`))
  const tabs = (['ticket', 'plan', 'demo', 'release'] as const).map((k) => ({ id: k, name: t(`missionChannel.ticket.tabs.${k}`) }))
  const live = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const phase = x.status === 'running' ? STEP_PHASE[x.step || live?.step || ''] : undefined
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header data-skin={phase} className={cn('flex shrink-0 items-start gap-3 border-b border-region pt-5 pr-3 pb-4 pl-8', phase && 'skin-tint')}>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="min-w-0 truncate heading-lg text-default" title={x.title}>{x.title}</h2>
            {tag && <span className="shrink-0 heading-lg font-normal text-faint tabular-nums">{tag}</span>}
            <Pill tone={ticketTone(x, m.gates)} dot size="sm" className="ml-0.5">{ticketWord(x, m.gates)}</Pill>
          </div>
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-subtle">
            <QuietRef text={id} label={t('missionChannel.ticket.globalRef')} />
            <span aria-hidden>·</span>
            <span className="truncate">{model(x.type).name}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0" title={x.updated_at}>{ago(x.updated_at, now)}</span>
          </p>
        </div>
        <span className="flex shrink-0 items-center">
          {(prev || next) && (
            <>
              <Button variant="quiet" size="icon-sm" type="button" disabled={!prev} onClick={prev?.go} title={hop(prev, 'prev')} aria-label={hop(prev, 'prev')} className="disabled:opacity-30">
                <ChevronUpIcon className="size-4" />
              </Button>
              <Button variant="quiet" size="icon-sm" type="button" disabled={!next} onClick={next?.go} title={hop(next, 'next')} aria-label={hop(next, 'next')} className="disabled:opacity-30">
                <ChevronDown className="size-4" />
              </Button>
            </>
          )}
          {onClose && <CloseButton onClick={onClose} label={t('missionChannel.ticket.close')} />}
        </span>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {agent ? (
            <AgentThread
              key={agent.id}
              chatKey={ctx.chatKey}
              project={ctx.project}
              cwd={ctx.cwd}
              callId={agent.id}
              known={{ type: agent.agent, task: agent.description, at: agent.started_at }}
              onClose={() => onAgent(null)}
              back={t('missionChannel.ticket.backTo', { tab: t(`missionChannel.ticket.tabs.${tab}`) })}
            />
          ) : (
            <>
              <div className="flex shrink-0 flex-col px-8">
                <StateBlock ctx={ctx} ticket={x} asks={asksUser(x, m.gates)} live={live} now={now} tab={tab} onTab={onTab} onAgent={onAgent} />
                <div className="-ml-2.5 flex pt-5 pb-2">
                  <Tabs tabs={tabs} value={tab} onChange={onTab} label={x.title} />
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-6">
                {tab === 'ticket' && <TicketDetail ticket={x} />}
                {tab === 'plan' && (x.plan?.trim() ? <PlanView text={x.plan} document={<div className="px-2 py-4"><Prose text={x.plan} /></div>} /> : <EmptyState icon={ListChecked}>{t('mission.peek.noPlan')}</EmptyState>)}
                {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} decision={false} />}
                {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
              </div>
            </>
          )}
          {asksUser(x, m.gates) && <WaitBar ticket={x} ctx={ctx} tab={agent ? null : tab} onTab={onTab} onAnswer={onAnswer} />}
        </div>
        <TicketAgents mission={m} ticket={x.id} ctx={ctx} now={now} selected={agent?.id ?? ''} onOpen={onAgent} />
      </div>
    </div>
  )
}

/** A ticket's step as the phase that colours it (its skin, its segment at work); your test reads as the demo's. */
const STEP_PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', test: 'demo', release: 'release' }
const PHASE_TEXT: Record<Phase, string> = { plan: 'text-phase-plan', implement: 'text-phase-implement', review: 'text-phase-review', demo: 'text-phase-demo', release: 'text-phase-release' }
/** The tab each step opens: planned, coded and reviewed along the plan; played and tested in the demo; then shipped. */
const STEP_TAB: Record<TicketStep, TicketTab> = { plan: 'plan', code: 'plan', review: 'plan', demo: 'demo', test: 'demo', release: 'release' }

/**
 * Where the ticket stands, with no surface of its own (Theo, 2026-10-28: two progress bars from tab to tab): one line
 * — its step in the phase's colour, 'step 3 of 6' in grey, or a sentence when it is shipped, ready, dropped, not started —,
 * its agent at work at the right in human words ('The Reviewer reads…', a click opens its thread), then its six
 * steps as one bar cut in segments, each named in a tooltip and opening its tab, the open tab's ones underlined. The
 * plan's tasks are another thing, with their own dots, inside the Plan tab.
 */
function StateBlock({ ticket: x, asks, live, now, tab, ctx, onTab, onAgent }: { ticket: TicketRow; ctx: Ctx; asks: boolean; live: RunRow | undefined; now: number; tab: TicketTab; onTab: (tab: TicketTab) => void; onAgent: (run: RunRow) => void }): React.JSX.Element {
  const step = (x.step || live?.step || '') as TicketStep | ''
  const at = step ? TICKET_STEPS.indexOf(step) : -1
  const status = x.status || 'upcoming'
  const states: StepState[] = ticketSteps({ status, step }, asks)
  const word = (k: number): string => t(`missionChannel.ticket.stepState.${states[k]}`)
  const sentence =
    status === 'shipped' ? t('missionChannel.ticket.shipped', { ago: ago(x.updated_at, now) })
    : status === 'ready' ? (x.wait_text ? plainText(x.wait_text) : t('missionChannel.ticket.ready'))
    : status === 'dropped' ? (x.drop_reason ? plainText(x.drop_reason) : t('missionChannel.ticket.dropped'))
    : status === 'upcoming' || at < 0 ? t('missionChannel.ticket.notStarted')
    : null
  const phase = step ? STEP_PHASE[step] : undefined
  return (
    <div className="flex flex-col gap-2 pt-5">
      <div className="flex min-h-6 min-w-0 items-center gap-3 text-sm">
        {sentence ? (
          <p className={cn('min-w-0 flex-1 truncate', status === 'shipped' || status === 'ready' ? 'font-medium text-success-text' : 'text-muted')}>{sentence}</p>
        ) : (
          <p className="min-w-0 flex-1 truncate">
            <span className={cn('font-medium', asks ? 'text-warning-text' : phase ? PHASE_TEXT[phase] : 'text-default')}>{capitalize(stepWord(step))}</span>
            <span className="text-muted"> · {t('missionChannel.ticket.stepAt', { n: at + 1, total: TICKET_STEPS.length })}</span>
          </p>
        )}
        {live && <LiveAgent run={live} ctx={ctx} onOpen={() => onAgent(live)} />}
      </div>
      <Steps
        steps={states}
        phases={TICKET_STEPS.map((s) => STEP_PHASE[s])}
        labels={TICKET_STEPS.map((s, k) => `${capitalize(stepWord(s))} · ${word(k)}`)}
        onPick={(k) => onTab(STEP_TAB[TICKET_STEPS[k]])}
        marked={TICKET_STEPS.map((s) => STEP_TAB[s] === tab)}
      />
    </div>
  )
}

/** The agent at work on the ticket, in a few words at the right of its state: its face with a live dot, 'The Reviewer reads…'. */
function LiveAgent({ run, ctx, onOpen }: { run: RunRow; ctx: Ctx; onOpen: () => void }): React.JSX.Element {
  const role = roleOf(run.agent)
  const model = useAgentModel(ctx, run.id, true)
  const who = capitalize(t(`conversation.the.${role}` as MessageKey))
  const doing = (TICKET_STEPS as readonly string[]).includes(run.step) && run.step !== 'test' ? t(`missionChannel.ticket.doing.${run.step as Exclude<TicketStep, 'test'>}`, { who }) : t('conversation.typing.one', { names: who })
  return (
    <Pressable onClick={onOpen} title={t('missionChannel.members.open')} className="-my-1 flex shrink-0 items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-xs text-default transition-colors duration-120 hover:bg-hover">
      <span className="relative shrink-0">
        <AuthorAvatar author={{ kind: 'agent', role, model }} size={20} />
        <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-2.5 place-items-center rounded-full bg-base">
          <StateDot state="active" pulse="ping" />
        </span>
      </span>
      {doing}
    </Pressable>
  )
}

/**
 * What the ticket waits on you for, pinned at the bottom of its modal's left column as Discord's dialog footer, so
 * the answer is at hand whatever the tab: the sentence at the left, two lines at most; the buttons at the right, one
 * filled. Your test: 'Test' opens the demo, 'Something's wrong…' goes to the conversation's box, 'All good'
 * says so. Your yes to the release: 'See the release'. A question: 'Reply'. A button that would open the tab
 * already open is left out.
 */
function WaitBar({ ticket: x, ctx, tab, onTab, onAnswer }: { ticket: TicketRow; ctx: Ctx; tab: TicketTab | null; onTab: (tab: TicketTab) => void; onAnswer: () => void }): React.JSX.Element {
  const kind = x.wait_kind || 'question'
  const id = shortId(ctx.projectName, x.number)
  const text = x.wait_text ? plainText(x.wait_text) : ''
  return (
    <footer className="flex min-h-16 shrink-0 items-center gap-6 border-t border-region bg-column py-3 pr-4 pl-8">
      <p className="line-clamp-2 min-w-0 flex-1 text-sm text-default" title={text}>{text}</p>
      <span className="flex shrink-0 items-center gap-2">
        {kind === 'test' && (
          <>
            {tab !== 'demo' && (
              <Button variant="secondary" size="sm" onClick={() => onTab('demo')}>
                <Play />
                {t('missionChannel.ticket.test')}
              </Button>
            )}
            <Button variant="secondary" size="sm" title={t('missionChannel.ticket.notOkHint')} onClick={onAnswer}>{t('missionChannel.ticket.notOk')}</Button>
            {ctx.say && (
              <Button size="sm" title={t('missionChannel.ticket.okHint')} onClick={() => ctx.say?.(t('mission.action.ok', { id }))} className="border-transparent bg-[var(--wait-ok)] bg-none text-strong [text-shadow:none] [--wait-ok:color-mix(in_oklab,var(--success)_72%,black)] hover:bg-[color-mix(in_oklab,var(--wait-ok),black_12%)] hover:brightness-100">
                <Check />
                {t('missionChannel.ticket.ok')}
              </Button>
            )}
          </>
        )}
        {kind === 'release' && tab !== 'release' && <Button size="sm" onClick={() => onTab('release')}>{t('missionChannel.ticket.release')}</Button>}
        {kind === 'question' && <Button size="sm" onClick={onAnswer}>{t('missionChannel.ticket.answer')}</Button>}
      </span>
    </footer>
  )
}

/**
 * The ticket's agents at the right of its modal, as Discord's member list beside a channel: 'At work', each its
 * disc with a live dot, its role, what it does now and for how long; then 'Worked on it', its disc dimmed as an
 * offline member, its role, what it did, how long it took. A click opens its thread in the left column.
 */
function TicketAgents({ mission: m, ticket, ctx, now, selected, onOpen }: { mission: MissionView; ticket: string; ctx: Ctx; now: number; selected: string; onOpen: (run: RunRow) => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === ticket && !r.parent).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const working = runs.filter((r) => !r.ended_at)
  const done = runs.filter((r) => r.ended_at)
  const group = (title: string, list: RunRow[]): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <section className="flex flex-col gap-0.5">
        <h3 className="px-2 pt-4 pb-1 text-xs font-medium text-subtle">{title}</h3>
        {list.map((r) => (
          <RailMember key={r.id} run={r} ctx={ctx} now={now} selected={r.id === selected} onOpen={() => onOpen(r)} />
        ))}
      </section>
    )
  return (
    <aside aria-label={t('missionChannel.members.title')} className="flex w-members shrink-0 flex-col overflow-y-auto border-l border-region bg-column px-2 pb-4">
      {runs.length === 0 ? (
        <p className="px-2 pt-5 text-xs text-subtle">{t('missionChannel.members.none')}</p>
      ) : (
        <>
          {group(t('missionChannel.members.working'), working)}
          {group(t('missionChannel.members.done'), done)}
        </>
      )}
    </aside>
  )
}

function RailMember({ run: r, ctx, now, selected, onOpen }: { run: RunRow; ctx: Ctx; now: number; selected: boolean; onOpen: () => void }): React.JSX.Element {
  const running = !r.ended_at
  const author = { kind: 'agent' as const, role: roleOf(r.agent), model: useAgentModel(ctx, r.id, running) }
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  return (
    <Pressable
      onClick={onOpen}
      title={t('missionChannel.members.open')}
      aria-current={selected || undefined}
      className={cn('flex w-full min-w-0 items-start gap-3 rounded-control px-2 py-2 text-left transition-colors duration-120 hover:bg-hover', selected && 'bg-selected hover:bg-selected')}
    >
      <span className="relative mt-0.5 shrink-0">
        <AuthorAvatar author={author} size={32} className={cn(!running && 'opacity-55')} />
        {running && (
          <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-column">
            <StateDot state="active" size="lg" pulse="ping" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
          <span className="shrink-0 text-xs text-subtle tabular-nums">{formatDuration(ms)}</span>
        </span>
        {running ? <RailDoing run={r} ctx={ctx} /> : (
          <span className={cn('line-clamp-2 text-xs', r.outcome === 'failed' ? 'text-danger-text' : 'text-subtle')}>
            {r.outcome === 'failed' || r.outcome === 'asks' || r.outcome === 'stopped' ? `${runWord(r)} · ${r.description}` : r.description}
          </span>
        )}
      </span>
    </Pressable>
  )
}

/** What an agent at work does now, live; its task until it says. */
function RailDoing({ run, ctx }: { run: RunRow; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return <span className="line-clamp-2 text-xs text-default">{doing.text || run.description}</span>
}

/** An agent's state in words: at work, done, failed, gave a question back, stopped. */
function runWord(r: RunRow): string {
  return r.ended_at ? t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey) : t('mission.agents.working')
}
