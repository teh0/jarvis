import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type RunRow, type TicketRow } from '../../../../shared/entities'
import { formatDuration, plainText, relativeTime, shortId } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { model } from '../../../../shared/templates'
import { TicketDemo, TicketDetail, TicketRelease } from '@/components/mission/ticketTabs'
import type { Ctx } from '@/components/mission/types'
import { AgentThread } from '@/components/conversation/agentThread'
import { useAgentNow } from '@/components/conversation/agents'
import type { TicketTab } from './ticketTab'
import PlanView from './plan'
import { navigation } from '@/lib/navigation'
import { Prose } from '@/components/content/prose'
import { Check, ChevronDown, ChevronUpIcon, Play } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { AuthorAvatar, authorColor, roleName, roleOf } from '@/components/conversation/members'
import { Tabs } from '@/components/ui/tabs'
import { CloseButton, stepWord, ticketTone, ticketWord, TONE, TONE_TEXT } from './parts'
import { StateDot } from '@/components/ui/state-dot'
import { EmptyState } from '@/components/ui/empty-state'

/** « il y a 2 j », « à l'instant »: a time in words, in Geist. */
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
 * 2026-10-27: « c'est bizarre de mettre les boutons de test à l'extérieur de l'onglet démo »); at the right its
 * agents, always in view. An agent picked there opens its thread in the left column (`agent`), « ← » back to the tab;
 * « Répondre » and « Ça ne va pas… » go to the conversation's box (`onAnswer`).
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
  prev?: () => void
  next?: () => void
}): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const tabs = (['ticket', 'plan', 'demo', 'release'] as const).map((k) => ({ id: k, name: t(`missionChannel.ticket.tabs.${k}`) }))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-start gap-3 border-b border-muted py-4 pr-3 pl-8">
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
          <h2 className="text-title font-semibold text-default">{x.title}</h2>
          <p className="flex min-w-0 items-center gap-1.5 text-small text-subtle">
            <span className="font-mono">{id}</span>
            <span aria-hidden>·</span>
            <span className="truncate">{model(x.type).name}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0" title={x.updated_at}>{ago(x.updated_at, now)}</span>
          </p>
        </div>
        <span className="flex shrink-0 items-center">
          {(prev || next) && (
            <>
              <Button variant="quiet" size="icon-sm" type="button" disabled={!prev} onClick={prev} title={t('missionChannel.ticket.prev')} aria-label={t('missionChannel.ticket.prev')} className="disabled:opacity-30">
                <ChevronUpIcon className="size-4" />
              </Button>
              <Button variant="quiet" size="icon-sm" type="button" disabled={!next} onClick={next} title={t('missionChannel.ticket.next')} aria-label={t('missionChannel.ticket.next')} className="disabled:opacity-30">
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
                <StateBlock mission={m} ticket={x} now={now} />
                <div className="-ml-2.5 flex pt-4 pb-2">
                  <Tabs tabs={tabs} value={tab} onChange={onTab} label={x.title} />
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
                {tab === 'ticket' && <TicketDetail ticket={x} />}
                {tab === 'plan' && (x.plan?.trim() ? <PlanView text={x.plan} document={<div className="px-2 py-4"><Prose text={x.plan} /></div>} /> : <EmptyState inline className="px-4">{t('mission.peek.noPlan')}</EmptyState>)}
                {tab === 'demo' && <TicketDemo ticket={x} ctx={ctx} decision={false} />}
                {tab === 'release' && <TicketRelease ticket={x} runs={m.runs} ctx={ctx} mission={m} />}
              </div>
            </>
          )}
          {x.status === 'waiting' && <WaitBar ticket={x} ctx={ctx} tab={agent ? null : tab} onTab={onTab} onAnswer={onAnswer} />}
        </div>
        <TicketAgents mission={m} ticket={x.id} ctx={ctx} now={now} selected={agent?.id ?? ''} onOpen={onAgent} />
      </div>
    </div>
  )
}

/**
 * The ticket's state, with no surface of its own: its state in a word of its tone and where it is (« Étape 5 sur 6 ·
 * ton test »), a thin line of how far it went, or in a sentence that it is shipped, dropped, not started. What it
 * waits on you for is in the bar at the bottom (`WaitBar`); its agent at work in the column at the right.
 */
function StateBlock({ mission: m, ticket: x, now }: { mission: MissionView; ticket: TicketRow; now: number }): React.JSX.Element {
  const tone = ticketTone(x)
  const run = m.runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const step = x.step || run?.step || ''
  const at = step ? TICKET_STEPS.indexOf(step as (typeof TICKET_STEPS)[number]) : -1
  const share = x.status === 'shipped' ? 1 : at >= 0 && x.status !== 'upcoming' ? (at + 1) / TICKET_STEPS.length : 0
  const sentence =
    x.status === 'shipped' ? t('missionChannel.ticket.shipped', { ago: ago(x.updated_at, now) })
    : x.status === 'dropped' ? (x.drop_reason ? plainText(x.drop_reason) : t('missionChannel.ticket.dropped'))
    : !x.status || x.status === 'upcoming' ? t('missionChannel.ticket.notStarted')
    : null
  return (
    <div className="flex flex-col gap-3 pt-5">
      <div className="flex min-w-0 items-baseline gap-2 text-body">
        <span className={cn('font-medium', TONE_TEXT[tone])}>{ticketWord(x)}</span>
        {at >= 0 && x.status !== 'shipped' && x.status !== 'upcoming' && <span className="truncate text-subtle">{t('missionChannel.ticket.stepOf', { n: at + 1, total: TICKET_STEPS.length, step: stepWord(step) })}</span>}
      </div>
      {share > 0 && (
        <div className="h-[3px] overflow-hidden rounded-full bg-border-normal" aria-hidden>
          <i className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: tone === 'neutral' ? 'var(--text-subtle)' : TONE[tone] }} />
        </div>
      )}
      {sentence && <p className="text-body text-default">{sentence}</p>}
    </div>
  )
}

/**
 * What the ticket waits on you for, pinned at the bottom of its modal's left column as Discord's dialog footer, so
 * the answer is at hand whatever the tab: the sentence at the left, two lines at most; the buttons at the right, one
 * filled. Your test: « Tester » opens the demo, « Ça ne va pas… » goes to the conversation's box, « C'est bon »
 * says so. Your yes to the release: « Voir la livraison ». A question: « Répondre ». A button that would open the tab
 * already open is left out.
 */
function WaitBar({ ticket: x, ctx, tab, onTab, onAnswer }: { ticket: TicketRow; ctx: Ctx; tab: TicketTab | null; onTab: (tab: TicketTab) => void; onAnswer: () => void }): React.JSX.Element {
  const kind = x.wait_kind || 'question'
  const id = shortId(ctx.projectName, x.number)
  const text = x.wait_text ? plainText(x.wait_text) : ''
  return (
    <footer className="flex min-h-16 shrink-0 items-center gap-6 bg-base-lower py-3 pr-4 pl-8">
      <p className="line-clamp-2 min-w-0 flex-1 text-body text-default" title={text}>{text}</p>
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
 * The ticket's agents at the right of its modal, as Discord's member list beside a channel: « Au travail », each its
 * disc with a live dot, its role, what it does now and for how long; then « Ont travaillé », its disc dimmed as an
 * offline member, its role, what it did, how long it took. A click opens its thread in the left column.
 */
function TicketAgents({ mission: m, ticket, ctx, now, selected, onOpen }: { mission: MissionView; ticket: string; ctx: Ctx; now: number; selected: string; onOpen: (run: RunRow) => void }): React.JSX.Element {
  const runs = m.runs.filter((r) => r.ticket === ticket && !r.parent).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const working = runs.filter((r) => !r.ended_at)
  const done = runs.filter((r) => r.ended_at)
  const group = (title: string, list: RunRow[]): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <section className="flex flex-col gap-0.5">
        <h3 className="px-2 pt-4 pb-1 text-small font-medium text-subtle">{title}</h3>
        {list.map((r) => (
          <RailMember key={r.id} run={r} ctx={ctx} now={now} selected={r.id === selected} onOpen={() => onOpen(r)} />
        ))}
      </section>
    )
  return (
    <aside aria-label={t('missionChannel.members.title')} className="flex w-[272px] shrink-0 flex-col overflow-y-auto bg-base-lower px-2 pb-4">
      {runs.length === 0 ? (
        <p className="px-2 pt-5 text-small text-subtle">{t('missionChannel.members.none')}</p>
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
  const author = { kind: 'agent' as const, role: roleOf(r.agent) }
  const running = !r.ended_at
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
          <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-base-lower">
            <StateDot state="active" size="lg" pulse="ping" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-body font-medium" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
          <span className="shrink-0 text-small text-subtle tabular-nums">{formatDuration(ms)}</span>
        </span>
        {running ? <RailDoing run={r} ctx={ctx} /> : (
          <span className={cn('line-clamp-2 text-small', r.outcome === 'failed' ? 'text-danger-text' : 'text-subtle')}>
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
  return <span className="line-clamp-2 text-small text-default">{doing.text || run.description}</span>
}

/** An agent's state in words: at work, done, failed, gave a question back, stopped. */
function runWord(r: RunRow): string {
  return r.ended_at ? t(`mission.agents.outcome.${r.outcome || 'done'}` as MessageKey) : t('mission.agents.working')
}

/**
 * The agents as Discord's member list: « Au travail » then « Ont travaillé », each its face with its role's
 * colour, its role and its ticket's id, under it one line — what it did, how it ended, how long —, when in words at
 * the right; a click opens its thread in the shell's panel.
 */
export function MemberList({ mission: m, ctx, now }: { mission: MissionView; ctx: Ctx; now: number }): React.JSX.Element {
  const runs = m.runs.filter((r) => !r.parent).sort((a, b) => b.started_at.localeCompare(a.started_at))
  if (runs.length === 0) return <EmptyState inline className="px-4">{t('mission.agents.none')}</EmptyState>
  const working = runs.filter((r) => !r.ended_at)
  const done = runs.filter((r) => r.ended_at)
  const idOf = (r: RunRow): string => shortId(ctx.projectName, m.tickets.find((x) => x.id === r.ticket)?.number)
  const group = (title: string, list: RunRow[]): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <section className="flex flex-col">
        <h3 className="px-2 pt-4 pb-1 text-small font-medium text-subtle">{title}</h3>
        {list.map((r) => (
          <Member key={r.id} run={r} ctx={ctx} now={now} ticketId={idOf(r)} />
        ))}
      </section>
    )
  return (
    <div className="flex flex-col px-2 pb-4">
      {group(t('missionChannel.members.working'), working)}
      {group(t('missionChannel.members.done'), done)}
    </div>
  )
}

function Member({ run: r, ctx, now, ticketId }: { run: RunRow; ctx: Ctx; now: number; ticketId: string }): React.JSX.Element {
  const author = { kind: 'agent' as const, role: roleOf(r.agent) }
  const running = !r.ended_at
  const ms = Math.max(0, (r.ended_at ? Date.parse(r.ended_at) : now) - Date.parse(r.started_at))
  const open = (): void => void navigation.current?.openAgent?.({ chatKey: ctx.chatKey, project: ctx.project, cwd: ctx.cwd, callId: r.id, type: r.agent, task: r.description, at: r.started_at })
  return (
    <Pressable onClick={open} title={t('missionChannel.members.open')} className={cn('flex min-h-[52px] w-full min-w-0 items-center gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-120 hover:bg-hover', !running && 'opacity-90')}>
      <AuthorAvatar author={author} size={32} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-body font-medium" style={{ color: authorColor(author) }}>{roleName(author.role)}</span>
          {ticketId && <span className="shrink-0 font-mono text-small text-subtle">{ticketId}</span>}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-small text-subtle">
          {running && <StateDot state="active" pulse />}
          <span className="min-w-0 truncate">{r.description}</span>
          <span aria-hidden>·</span>
          <span className={cn('shrink-0', r.outcome === 'failed' && 'text-danger-text')}>{runWord(r)}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{formatDuration(ms)}</span>
        </span>
      </span>
      <span className="shrink-0 self-start pt-0.5 text-small text-subtle" title={r.started_at}>{ago(r.started_at, now)}</span>
    </Pressable>
  )
}
