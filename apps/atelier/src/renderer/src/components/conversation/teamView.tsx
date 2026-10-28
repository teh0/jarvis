// The « team view » of a conversation, behind its head's toggle — Jarvis asks, the agents answer, as a dev team's
// channel on Discord. Read from the same transcript as today's view (teamModel.ts); a mission's adds its tickets.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { ChatState } from '../../../../shared/chat'
import type { Ask, MissionView, TicketRow } from '../../../../shared/entities'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { asksUser } from '../../../../shared/asks'
import { formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { Mention } from '@/components/ui/mention'
import { ReplyLine } from '@/components/ui/reply-line'
import { AttachmentCard } from '@/components/ui/attachment'
import { Chat, GitBranch } from '@/components/ui/icons'
import type { Phase } from '@/components/ui/row'
import { HOUR, FULL, INDENT, dayOf, headTime, useLinks, type Ctx } from '@/components/conversation/blocks'
import { ConversationPreview } from '@/components/conversation/preview'
import { DayLine } from '@/components/conversation/stream'
import { Event, MessageProse } from '@/components/conversation/rows'
import { AuthorAvatar, authorColor, roleColor, roleName, type Author } from '@/components/conversation/members'
import { TypingDots, agentState, openAgentThread, useAgentNow } from '@/components/conversation/agents'
import { verbOf } from '@/components/conversation/tools'
import { useNow } from '@/lib/useNow'
import { stepWord } from '@/components/mission/parts'
import { TicketTree, type Brief } from '@/components/mission/ticketTree'
import { ReportSheet, type Reading } from './teamReport'
import { TeamNow } from './teamNow'
import { askOf, folds, personLine, reportBody, sentAgents, teamSectionsOf, wordCount, type TeamMessage, type TeamSection } from './teamModel'

/** A step's phase, for its colour (as the ticket list's). */
const PHASE: Partial<Record<string, Phase>> = { plan: 'plan', code: 'implement', review: 'review', demo: 'demo', release: 'release' }
/** Two messages of one author further apart than this each carry their head, as on Discord. */
const GAP = 7 * 60_000
const NUMBER = new Intl.NumberFormat('fr-FR')

/** Where a message of the team view is, for a jump to it (the strip, a reply's preview). */
const teamAnchor = (id: string): string => `team-${id}`

/** A message to go to, asked from outside the stream (the strip over it); `n` makes a repeat count. */
export type TeamJump = { id: string; n: number } | null

/** The jump the strip asks for, and how to ask it. */
export function useTeamJump(): [TeamJump, (id: string) => void] {
  const [jump, setJump] = useState<TeamJump>(null)
  return [jump, (id) => setJump((j) => ({ id, n: (j?.n ?? 0) + 1 }))]
}

/**
 * The team view of a conversation given whole (the sample mission's, nothing live behind): the strip over it — a click
 * there goes to the message —, the team's stream, the question card and the box under it as in today's view.
 */
export function TeamPreview({ s, mission, ask, asking, cwd }: { s: ChatState; mission: MissionView; ask: Ask | null; asking: boolean; cwd: string }): React.JSX.Element {
  const links = useLinks(() => undefined)
  const ctx: Ctx = { cwd, links, chatKey: '', project: '' }
  const [jump, go] = useTeamJump()
  return (
    <ConversationPreview
      s={s}
      ask={ask}
      cwd={cwd}
      header={<TeamNow s={s} mission={mission} asking={asking} ctx={ctx} onJump={go} />}
      body={<TeamStream s={s} mission={mission} ctx={ctx} jump={jump} />}
    />
  )
}

/** A ticket's runs from its first section to `section`: its tree's history so far. */
function briefsUntil(sections: TeamSection[], section: TeamSection): Brief[] {
  const upTo = sections.slice(0, sections.indexOf(section) + 1)
  return upTo.filter((x) => x.ticket?.id === section.ticket?.id).flatMap((x) => x.messages.filter((m): m is Brief => m.kind === 'brief'))
}

/** Who says a message. */
function authorOf(m: TeamMessage): Author {
  return m.kind === 'you' ? { kind: 'you' } : m.kind === 'answer' ? { kind: 'agent', role: m.role } : { kind: 'jarvis' }
}
const same = (a: Author, b: Author): boolean => a.kind === b.kind && (a.kind !== 'agent' || (b.kind === 'agent' && a.role === b.role))

/** Opens a ticket of the mission in its modal (mission/page.tsx claims it). */
const openTicket = (id: string): void => void window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: id }))

/**
 * The team view's stream: my words, yours, my briefs to the agents ('@Planificateur, peux-tu …'), their answers as
 * replies with their report joined, a question to you lit, in the conversation's order. A mission's (`mission`) in
 * sections, one per ticket — a sticky bar over each says which ticket and where it stands —; a ticket also reads as its
 * tree (ticketTree.tsx): a finished one by default, any one from its bar. `jump`: asked from outside (the strip), the
 * message to go to.
 */
export function TeamStream({ s, mission = null, ctx, jump }: { s: ChatState; mission?: MissionView | null; ctx: Ctx; jump: TeamJump }): React.JSX.Element {
  const working = sentAgents(s).some((a) => a.call.status === 'running' || a.working === true)
  const now = useNow(working)
  const sections = teamSectionsOf(s, mission)
  // The sections shown the other way than their default (a finished ticket as its tree, the others as their messages).
  const [flipped, setFlipped] = useState<Set<string>>(new Set())
  const asTree = (section: TeamSection): boolean => folds(section, now) !== flipped.has(section.id)
  const flip = (id: string): void => setFlipped((o) => (o.has(id) ? new Set([...o].filter((x) => x !== id)) : new Set(o).add(id)))
  const [reading, setReading] = useState<Reading | null>(null)
  const [lit, setLit] = useState('')
  // Going to a message: its section as messages, the message in the middle, lit a moment.
  const go = (id: string): void => {
    const section = sections.find((x) => x.messages.some((m) => m.id === id))
    if (section && asTree(section)) flip(section.id)
    requestAnimationFrame(() => document.getElementById(teamAnchor(id))?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    setLit(id)
  }
  useEffect(() => {
    if (jump) go(jump.id)
  }, [jump?.n])
  useEffect(() => {
    if (!lit) return
    const timer = setTimeout(() => setLit(''), 1600)
    return () => clearTimeout(timer)
  }, [lit])

  const answers = new Set(sections.flatMap((x) => x.messages.flatMap((m) => (m.kind === 'answer' ? [m.agent.id] : []))))
  // A line between two days: over a section that opens one (its bar under it), else between two of its messages.
  let day = ''
  const newDay = (at: string): boolean => {
    if (!at || dayOf(at) === day) return false
    day = dayOf(at)
    return true
  }
  const out: React.JSX.Element[] = []
  for (const section of sections) {
    const first = section.messages[0]?.at ?? ''
    if (newDay(first)) out.push(<DayLine key={`day-${section.id}`} iso={first} />)
    const tree = !!section.ticket && asTree(section) && section.messages.some((m) => m.kind === 'brief')
    out.push(
      <section key={section.id} className="mt-space-message flex flex-col first:mt-0">
        {section.ticket && mission && <TicketBar ticket={section.ticket} mission={mission} section={section} tree={tree} onTree={() => flip(section.id)} />}
        {tree ? (
          <div className="px-4 pt-1">
            <TicketTree briefs={briefsUntil(sections, section)} answered={(id) => answers.has(id)} now={now} onJump={go} />
          </div>
        ) : (
          section.messages.map((m, k) => {
            const prev = section.messages[k - 1]
            const turned = k > 0 && newDay(m.at)
            const head = !prev || turned || m.kind === 'answer' || !same(authorOf(prev), authorOf(m)) || (!!m.at && !!prev.at && Date.parse(m.at) - Date.parse(prev.at) > GAP)
            const line = <TeamLine key={m.id} m={m} mission={mission} head={head} lit={lit === m.id} ctx={ctx} now={now} onRead={setReading} onJump={go} />
            return turned ? [<DayLine key={`day-${m.id}`} iso={m.at} />, line] : line
          })
        )}
      </section>,
    )
  }
  return (
    <>
      {out}
      <ReportSheet reading={reading} links={ctx.links} onClose={() => setReading(null)} />
    </>
  )
}

/**
 * Over a ticket's messages, stuck to the top while they scroll: its number (a link to it), its title, where it stands —
 * the step at work in its phase's colour, what it waits on you for in amber, shipped or ready in green —, the hours it
 * spans; a shipped one's section folds back from here.
 */
function TicketBar({ ticket, mission, section, tree, onTree }: { ticket: TicketRow; mission: MissionView; section: TeamSection; tree: boolean; onTree: () => void }): React.JSX.Element {
  const times = section.messages.map((m) => m.at).filter(Boolean)
  const from = times[0] ? HOUR.format(new Date(times[0])) : ''
  const to = times.at(-1) ? HOUR.format(new Date(times.at(-1) ?? '')) : ''
  return (
    <div className="sticky top-0 z-10 flex h-9 shrink-0 items-center gap-2 border-b border-muted bg-base-low px-4">
      <Button variant="link" size="inline" type="button" onClick={() => openTicket(ticket.id)} className="shrink-0 font-mono text-sm text-default hover:underline">
        {missionTicketTag(mission, ticket.id)}
      </Button>
      <span className="min-w-0 truncate text-sm font-medium text-default">{ticket.title}</span>
      <TicketState ticket={ticket} mission={mission} />
      <span className="min-w-0 flex-1" />
      {from && <span className="shrink-0 text-xs text-muted tabular-nums">{from === to ? from : `${from}–${to}`}</span>}
      {section.messages.some((m) => m.kind === 'brief') && (
        <Button variant="quiet" size="xs" type="button" onClick={onTree} aria-pressed={tree}>
          {tree ? <Chat className="size-3.5" /> : <GitBranch className="size-3.5" />}
          {t(tree ? 'conversation.team.messages' : 'conversation.team.tree')}
        </Button>
      )}
    </div>
  )
}

/** Where a ticket stands, in one pill: waiting on you, its step at work, shipped or ready, else its state's word. */
function TicketState({ ticket: x, mission }: { ticket: TicketRow; mission: MissionView }): React.JSX.Element {
  if (asksUser(x, mission.gates)) return <Pill tone="attention" size="sm" dot>{`${t('mission.ticketState.waiting')} · ${stepWord(x.step || 'test')}`}</Pill>
  if (x.status === 'shipped' || x.status === 'ready') return <Pill tone="success" size="sm" dot>{t(`mission.ticketState.${x.status}`)}</Pill>
  const step = x.step ?? ''
  const phase = x.status === 'running' ? PHASE[step] : undefined
  if (phase) return <Pill tone={phase} size="sm">{stepWord(step)}</Pill>
  return <Pill tone="neutral" size="sm">{t(`mission.ticketState.${x.status === 'waiting' ? 'ready' : x.status || 'upcoming'}`)}</Pill>
}

/**
 * One message, as Discord's: with its head — the face in the gutter, the name in its colour, the time — when it opens
 * a run of its author, an answer always with its reply line over it. A question to you sits on an amber wash.
 */
function TeamLine({ m, mission, head, lit, ctx, now, onRead, onJump }: { m: TeamMessage; mission: MissionView | null; head: boolean; lit: boolean; ctx: Ctx; now: number; onRead: (r: Reading) => void; onJump: (id: string) => void }): React.JSX.Element {
  const author = authorOf(m)
  const asking = m.kind === 'question' && m.open
  const live = m.kind === 'answer' && agentState(m.agent, now).running
  return (
    <div
      id={teamAnchor(m.id)}
      data-line
      data-you={m.kind === 'you' ? m.id : undefined}
      className={cn('relative min-w-0 py-0.5 transition-colors duration-300', INDENT, head && 'mt-space-xs', asking ? 'bg-warning/10' : lit ? 'bg-hover' : 'hover:bg-hover')}
    >
      {m.kind === 'answer' && (
        <ReplyLine
          avatar={<AuthorAvatar author={{ kind: 'jarvis' }} size={16} />}
          name={t('conversation.jarvis')}
          color={authorColor({ kind: 'jarvis' })}
          excerpt={`@${roleName(m.role)}${t('conversation.team.ask', { task: askOf(String(m.agent.call.input.description ?? ''), mission) })}`}
          label={t('conversation.team.jump', { name: t('conversation.jarvis') })}
          onJump={() => onJump(`brief-${m.agent.id}`)}
        />
      )}
      {head && <MessageHead author={author} at={m.at} live={live} failed={m.kind === 'answer' && agentState(m.agent, now).failed} asks={m.kind === 'answer' && agentState(m.agent, now).asks} />}
      <Body m={m} mission={mission} ctx={ctx} now={now} live={live} onRead={onRead} />
    </div>
  )
}

/** A message's head: the face in the gutter, the name, the time — or, while the agent works, its dots and 'is typing'. */
function MessageHead({ author, at, live, failed, asks }: { author: Author; at: string; live: boolean; failed: boolean; asks: boolean }): React.JSX.Element {
  const name = author.kind === 'jarvis' ? t('conversation.jarvis') : author.kind === 'agent' ? roleName(author.role) : t('shell.you')
  return (
    <div className="relative flex min-w-0 items-baseline gap-2">
      <AuthorAvatar author={author} working={live} className="absolute top-0.5 -left-14" />
      <span className="truncate text-md font-medium" style={{ color: authorColor(author) }}>
        {name}
      </span>
      {live ? (
        <span className="flex shrink-0 items-center gap-1.5 self-center text-xs text-muted">
          <TypingDots />
          {t('conversation.team.typing')}
        </span>
      ) : (
        at && (
          <time dateTime={at} title={FULL.format(new Date(at))} className="shrink-0 text-xs text-muted">
            {headTime(at)}
          </time>
        )
      )}
      {failed && <Pill tone="danger" size="sm" className="self-center">{t('conversation.team.failed')}</Pill>}
      {asks && <Pill tone="attention" size="sm" className="self-center">{t('conversation.team.asks')}</Pill>}
    </div>
  )
}

/** What a message says: words, a brief with its @mention, an answer's line for you and its report, a live agent's doing. */
function Body({ m, mission, ctx, now, live, onRead }: { m: TeamMessage; mission: MissionView | null; ctx: Ctx; now: number; live: boolean; onRead: (r: Reading) => void }): React.JSX.Element {
  switch (m.kind) {
    case 'you':
      return <p className="proto-message-text text-md whitespace-pre-wrap text-default">{m.text}</p>
    case 'jarvis':
      return <MessageProse text={m.text} links={ctx.links} refs={ctx.refs} />
    case 'error':
      return <Event danger>{m.text}</Event>
    case 'question':
      return (
        <div className="flex min-w-0 flex-col gap-1">
          <p className="proto-message-text text-md text-default">
            <Mention name={t('conversation.team.you')} you /> {m.text}
          </p>
          {m.open && (
            <span className="flex items-center gap-2">
              <Pill tone="attention" size="sm" dot>{t('mission.ticketState.waiting')}</Pill>
              <Button variant="link" size="inline" type="button" className="text-sm text-default hover:underline" onClick={(e) => e.currentTarget.closest('.overflow-y-auto')?.scrollTo({ top: Number.MAX_SAFE_INTEGER, behavior: 'smooth' })}>
                {t('conversation.team.answer')}
              </Button>
            </span>
          )}
        </div>
      )
    case 'brief': {
      const role = roleName(m.role)
      const prompt = String(m.agent.call.input.prompt ?? '')
      return (
        <p className="proto-message-text text-md text-default">
          <Mention name={role} color={roleColor(m.role)} />
          {t('conversation.team.ask', { task: askOf(String(m.agent.call.input.description ?? ''), mission) })}
          {prompt && (
            <>
              {' '}
              <Button variant="link" size="inline" type="button" className="text-sm hover:underline" onClick={() => onRead({ author: { kind: 'jarvis' }, title: t('conversation.team.briefTitle', { role }), meta: `${t('conversation.team.words', { count: wordCount(prompt), n: NUMBER.format(wordCount(prompt)) })} · ${t('conversation.team.english')}`, text: prompt })}>
                {t('conversation.team.brief')}
              </Button>
            </>
          )}
        </p>
      )
    }
    case 'answer':
      return live ? <LiveAnswer m={m} ctx={ctx} now={now} /> : <Answer m={m} now={now} onRead={onRead} />
  }
}

/** An agent back: its line for you, then its report joined as a file, opened in full in the reader. */
function Answer({ m, now, onRead }: { m: Extract<TeamMessage, { kind: 'answer' }>; now: number; onRead: (r: Reading) => void }): React.JSX.Element {
  const report = m.agent.call.result
  const body = reportBody(report)
  const role = roleName(m.role)
  const words = wordCount(body)
  const { elapsed } = agentState(m.agent, now)
  const meta = [t('conversation.team.words', { count: words, n: NUMBER.format(words) }), t('conversation.team.english'), elapsed >= 1000 ? formatDuration(elapsed) : ''].filter(Boolean).join(' · ')
  const title = t('conversation.team.report', { role })
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="proto-message-text text-md text-default">{personLine(report)}</p>
      {body && <AttachmentCard name={title} meta={meta} onOpen={() => onRead({ author: { kind: 'agent', role: m.role }, title, meta, text: body })} className="mb-1" />}
    </div>
  )
}

/** An agent at work, in its answer's place: what it does right now, for how long, its thread a click away. */
function LiveAnswer({ m, ctx, now }: { m: Extract<TeamMessage, { kind: 'answer' }>; ctx: Ctx; now: number }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, m.agent.call.id, true)
  const p = m.agent.progress
  const said = doing.text || p?.summary || (p?.lastTool ? verbOf(p.lastTool) : '') || t('conversation.agent.starting')
  const { elapsed } = agentState(m.agent, now)
  return (
    <p className="flex min-w-0 items-center gap-2 text-sm">
      <span className="min-w-0 truncate text-default">{said}</span>
      {elapsed >= 1000 && <span className="shrink-0 text-xs text-muted tabular-nums">{t('conversation.team.since', { duration: formatDuration(elapsed) })}</span>}
      <Button variant="link" size="inline" type="button" className="shrink-0 text-sm hover:underline" onClick={() => openAgentThread(ctx, m.agent)}>
        {t('conversation.openThread')} ›
      </Button>
    </p>
  )
}
