import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type RunRow, type TicketRow } from '../../shared/entities'
import { formatDuration, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { StepStrip } from './MissionMap'
import { SubagentWork, useAgentNow } from './ChatThread'
import { cardClass } from '@/components/ui/card'
import { Ident } from '@/components/design/misc'
import { TicketTypeLabel } from '@/components/design/type'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void }

/**
 * A mission's page (Theo, 2026-10-22: « un vrai dashboard de mission »): where it stands, at a glance —
 * its tickets in columns as a board, each with its steps and the agent at work on it; its internal note
 * (the decisions and what the tickets taught), written out as its brain updates it. The conversation
 * is beside, in the tool area: smaller, and free.
 */
export function MissionDashboard({ mission: m, working, ctx }: { mission: MissionView; working: boolean; ctx: Ctx }): React.JSX.Element {
  const [opened, setOpened] = useState<string | null>(null)
  const shipped = m.tickets.filter((x) => x.status === 'shipped').length
  const live = m.tickets.filter((x) => x.status !== 'dropped').length
  const now = useNow(m.runs.some((r) => !r.ended_at))
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-6 py-7">
        {/* What it is and where it stands. */}
        <header className="flex flex-col gap-2">
          <span className="flex items-center gap-3 font-mono text-note text-muted-foreground">
            <span>{t('mission.number', { n: m.number })}</span>
            <span>{t(`mission.status.${m.status}`)}</span>
            <span className="flex items-center gap-1.5">
              <span className={cn('size-[7px]', working ? 'bg-etat-actif motion-safe:animate-[mission-breath-cell_2.4s_ease-in-out_infinite]' : 'bg-foreground/40')} />
              {working ? t('mission.brainWorking') : t('mission.brainFree')}
            </span>
          </span>
          <h1 className="text-[26px] leading-tight font-medium text-balance">{m.title || t('mission.untitled')}</h1>
          {m.goal && <p className="max-w-[70ch] text-[15px] leading-snug text-foreground/80">{m.goal}</p>}
          {live > 0 && (
            <span className="mt-2 flex items-center gap-3">
              <span className="flex gap-[3px]">
                {m.tickets
                  .filter((x) => x.status !== 'dropped')
                  .map((x) => (
                    <span key={x.id} className={cn('h-[7px] w-6', x.status === 'shipped' ? 'bg-foreground/70' : x.status === 'waiting' ? 'bg-etat-attention' : x.status === 'running' ? 'bg-etat-actif' : 'bg-white/[0.1]')} />
                  ))}
              </span>
              <span className="font-mono text-note text-muted-foreground tabular-nums">{t('mission.shipped', { n: shipped, total: live })}</span>
            </span>
          )}
        </header>

        {/* Its tickets as a board, in the order of the work. */}
        <section className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
          {COLUMNS.map((c) => {
            const cards = m.tickets.filter(c.has)
            return (
              <div key={c.id} className="flex min-w-0 flex-col gap-2">
                <span className="flex h-7 items-center gap-2 text-ui">
                  <StateIcon state={c.state} size={12} />
                  <span className="text-foreground/85">{t(`mission.column.${c.id}`)}</span>
                  <span className="font-mono text-note text-muted-foreground tabular-nums">{cards.length}</span>
                </span>
                {cards.map((x) => (
                  <Card key={x.id} ticket={x} runs={m.runs.filter((r) => r.ticket === x.id)} now={now} ctx={ctx} onOpen={() => setOpened(x.id)} />
                ))}
              </div>
            )
          })}
        </section>

        {/* Its note: what was decided, and what the tickets taught. */}
        <section className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-8 border-t border-white/10 pt-6">
          <Note title={t('mission.decisions')} text={m.decisions} />
          <Note title={t('mission.learned')} text={m.learned} />
        </section>
      </div>
      <TicketSheet ticket={m.tickets.find((x) => x.id === opened) ?? null} runs={m.runs} now={now} ctx={ctx} onClose={() => setOpened(null)} />
    </div>
  )
}

const COLUMNS: { id: 'upcoming' | 'running' | 'waiting' | 'shipped'; state: StateName; has: (x: TicketRow) => boolean }[] = [
  { id: 'upcoming', state: 'todo', has: (x) => !x.status || x.status === 'upcoming' },
  { id: 'running', state: 'inProgress', has: (x) => x.status === 'running' },
  { id: 'waiting', state: 'waitingOnYou', has: (x) => x.status === 'waiting' },
  { id: 'shipped', state: 'done', has: (x) => x.status === 'shipped' || x.status === 'dropped' },
]

/** A ticket's card (the board's glass): its id, its title, its steps; while an agent works on it, what it does right now; what it waits on you for. */
function Card({ ticket: x, runs, now, ctx, onOpen }: { ticket: TicketRow; runs: RunRow[]; now: number; ctx: Ctx; onOpen: () => void }): React.JSX.Element {
  const active = runs.filter((r) => !r.ended_at).at(-1)
  const dropped = x.status === 'dropped'
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        cardClass,
        'flex min-w-0 flex-col gap-2.5 px-3 py-2.5 text-left outline-none hover:border-white/20 focus-visible:ring-2 focus-visible:ring-ring/50',
        active && 'pouls-interne',
        x.status === 'waiting' && 'border-etat-attention/45 dark:border-etat-attention/45',
      )}
    >
      <span className="flex h-5 items-center gap-2">
        <Ident>{shortId(ctx.projectName, x.number)}</Ident>
        <TicketTypeLabel type={x.type} />
        <span className="flex-1" />
        {x.detail === 'rough' && x.status === 'upcoming' && <span className="text-note text-muted-foreground">{t('mission.rough')}</span>}
      </span>
      <span className={cn('line-clamp-2 text-ui leading-[18px]', dropped && 'text-muted-foreground line-through')}>{x.title}</span>
      <span className="flex items-center gap-2">
        <StepStrip ticket={x} />
        {x.step && !dropped && x.status !== 'upcoming' && (
          <span className="text-note text-muted-foreground">{x.status === 'shipped' ? t('mission.ticketStatus.shipped') : t(`mission.step.${x.step}`)}</span>
        )}
      </span>
      {active && <LiveLine run={active} now={now} ctx={ctx} />}
      {x.status === 'waiting' && (
        <span className="flex flex-col gap-0.5">
          <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
          {x.wait_text && <span className="line-clamp-2 text-note text-muted-foreground">{x.wait_text}</span>}
        </span>
      )}
    </button>
  )
}

/** What the agent at work does right now (« Modifie shoppingList.js »), read from its own log, and since when. */
function LiveLine({ run, now, ctx }: { run: RunRow; now: number; ctx: Ctx }): React.JSX.Element {
  const doing = useAgentNow(ctx.chatKey, ctx.project, ctx.cwd, run.id, true)
  return (
    <span className="flex min-w-0 items-center gap-2 border-t border-white/[0.07] pt-2 text-note">
      <StateIcon state="active" size={10} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-foreground/80">{doing.text || run.description || run.agent}</span>
      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(run.started_at)))}</span>
    </span>
  )
}

/**
 * A ticket opened over the dashboard (Theo, 2026-10-22: « afficher un autre panel par-dessus », « j'ai
 * toujours besoin de voir en direct ce qui est fait dans le repo »): where it stands, the agent at work
 * with its work as it goes — files changed with their lines, commands with their output —, each step
 * that ran with its hand-back, and the ticket's own text.
 */
function TicketSheet({ ticket: x, runs, now, ctx, onClose }: { ticket: TicketRow | null; runs: RunRow[]; now: number; ctx: Ctx; onClose: () => void }): React.JSX.Element {
  const mine = x ? runs.filter((r) => r.ticket === x.id) : []
  const active = mine.filter((r) => !r.ended_at)
  const done = mine.filter((r) => r.ended_at && !r.parent)
  return (
    <Sheet open={x !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-[760px] gap-0 border-white/10 bg-surface-panneau p-0 sm:max-w-[760px]">
        {x && (
          <>
            <SheetHeader className="gap-3 border-b border-white/[0.07] px-6 py-5">
              <span className="flex items-center gap-2">
                <Ident>{shortId(ctx.projectName, x.number)}</Ident>
                <TicketTypeLabel type={x.type} />
              </span>
              <SheetTitle className="text-[20px] leading-tight font-medium">{x.title}</SheetTitle>
              <Steps ticket={x} />
              {x.status === 'waiting' && (
                <span className="flex items-start gap-2 text-ui">
                  <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
                  {x.wait_text && <span className="text-muted-foreground">{x.wait_text}</span>}
                </span>
              )}
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-6 py-6">
              {active.map((r) => (
                <section key={r.id} className="flex flex-col gap-3">
                  <span className="flex items-center gap-2 text-ui">
                    <StateIcon state="active" size={12} />
                    <span className="font-medium">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
                    <span className="font-mono text-note text-muted-foreground">{r.agent}</span>
                    <span className="flex-1" />
                    <span className="font-mono text-note text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
                  </span>
                  <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running onOpenInside={ctx.openInside} />
                </section>
              ))}
              {done.length > 0 && (
                <section className="flex flex-col gap-1">
                  <span className="mb-1 text-note text-muted-foreground">{t('mission.stepsDone')}</span>
                  {done.map((r) => (
                    <DoneStep key={r.id} run={r} ctx={ctx} />
                  ))}
                </section>
              )}
              {x.body?.trim() && (
                <section className="flex flex-col gap-2">
                  <span className="text-note text-muted-foreground">{t('mission.theTicket')}</span>
                  <Prose text={x.body} />
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

/** The six steps, named under their cells: where the ticket is in its way. */
function Steps({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className="grid grid-cols-6 gap-1">
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <span key={s} className="flex flex-col gap-1.5">
            <span className={cn('h-[5px]', current ? (x.status === 'waiting' ? 'bg-etat-attention' : 'bg-etat-actif') : passed ? 'bg-foreground/70' : 'bg-white/[0.1]')} />
            <span className={cn('text-note', current ? 'text-foreground' : passed ? 'text-muted-foreground' : 'text-muted-foreground/50')}>{t(`mission.step.${s}`)}</span>
          </span>
        )
      })}
    </span>
  )
}

/** A step that ran: its agent, its outcome, its time; its hand-back and its work on a click. */
function DoneStep({ run: r, ctx }: { run: RunRow; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ms = Date.parse(r.ended_at ?? r.started_at) - Date.parse(r.started_at)
  const state: StateName = r.outcome === 'failed' ? 'error' : r.outcome === 'asks' ? 'waitingOnYou' : 'done'
  return (
    <div className="flex flex-col">
      <button type="button" onClick={() => setOpen((o) => !o)} className="-mx-2 flex h-8 min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-ui hover:bg-white/[0.04]">
        <StateIcon state={state} size={12} muted={state === 'done'} className="shrink-0" />
        <span className="shrink-0">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
        <span className="shrink-0 font-mono text-note text-muted-foreground tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </button>
      {open && (
        <div className="anim-arrive mb-3 ml-[22px] flex flex-col gap-3 border-l border-white/10 pl-3">
          {r.summary && <Prose text={r.summary} />}
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={false} onOpenInside={ctx.openInside} />
        </div>
      )}
    </div>
  )
}

/** A part of the note, written out as its brain updates it: what's new types on, what was there stays. */
function Note({ title, text }: { title: string; text: string }): React.JSX.Element {
  const shown = useTyped(text)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-note text-muted-foreground">{title}</span>
      {text.trim() ? <Prose text={shown} /> : <span className="text-ui text-muted-foreground/60">{t('mission.nothing')}</span>}
    </div>
  )
}

/**
 * The text as it is being written: on a change, what it shares with the last version shows at once,
 * the rest arrives a few letters at a time. The first time, and without motion, it shows whole.
 */
function useTyped(text: string): string {
  const [length, setLength] = useState(text.length)
  const last = useRef(text)
  useEffect(() => {
    const before = last.current
    last.current = text
    if (before === text) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void setLength(text.length)
    let same = 0
    while (same < before.length && same < text.length && before[same] === text[same]) same++
    setLength(same)
    const timer = setInterval(() => {
      setLength((n) => {
        if (n >= text.length) {
          clearInterval(timer)
          return n
        }
        return Math.min(text.length, n + 3)
      })
    }, 16)
    return () => clearInterval(timer)
  }, [text])
  return text.slice(0, length)
}

/** A clock that moves while an agent runs: its time counts up. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])
  return now
}
