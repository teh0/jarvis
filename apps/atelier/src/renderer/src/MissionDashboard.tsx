import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { MissionView, RunRow, TicketRow } from '../../shared/entities'
import { formatDuration } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { StepStrip } from './MissionMap'

/**
 * A mission's page (Theo, 2026-10-22: « un vrai dashboard de mission »): where it stands, at a glance —
 * its tickets in columns as a board, each with its steps and the agent at work on it; its internal note
 * (the decisions and what the tickets taught), written out as its brain updates it. The conversation
 * is beside, in the tool area: smaller, and free.
 */
export function MissionDashboard({ mission: m, working }: { mission: MissionView; working: boolean }): React.JSX.Element {
  const shipped = m.tickets.filter((x) => x.status === 'shipped').length
  const live = m.tickets.filter((x) => x.status !== 'dropped').length
  const now = useNow(m.runs.some((r) => !r.ended_at))
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-8 py-8">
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
        <section className="grid grid-cols-4 gap-3">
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
                  <Card key={x.id} ticket={x} runs={m.runs.filter((r) => r.ticket === x.id)} now={now} />
                ))}
              </div>
            )
          })}
        </section>

        {/* Its note: what was decided, and what the tickets taught. */}
        <section className="grid grid-cols-2 gap-8 border-t border-white/10 pt-6">
          <Note title={t('mission.decisions')} text={m.decisions} />
          <Note title={t('mission.learned')} text={m.learned} />
        </section>
      </div>
    </div>
  )
}

const COLUMNS: { id: 'upcoming' | 'running' | 'waiting' | 'shipped'; state: StateName; has: (x: TicketRow) => boolean }[] = [
  { id: 'upcoming', state: 'todo', has: (x) => !x.status || x.status === 'upcoming' },
  { id: 'running', state: 'inProgress', has: (x) => x.status === 'running' },
  { id: 'waiting', state: 'waitingOnYou', has: (x) => x.status === 'waiting' },
  { id: 'shipped', state: 'done', has: (x) => x.status === 'shipped' || x.status === 'dropped' },
]

/** A ticket's card: its title, its steps, the agent at work on it now; what it waits on you for. Its whole text on a click. */
function Card({ ticket: x, runs, now }: { ticket: TicketRow; runs: RunRow[]; now: number }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const active = runs.filter((r) => !r.ended_at)
  const dropped = x.status === 'dropped'
  return (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      className={cn(
        'flex min-w-0 flex-col gap-3 border bg-white/[0.025] p-3 text-left backdrop-blur-sm transition-colors hover:bg-white/[0.05]',
        x.status === 'waiting' ? 'border-etat-attention/50' : 'border-white/12',
      )}
    >
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="font-mono text-note text-muted-foreground tabular-nums">{x.position}</span>
        <span className={cn('min-w-0 flex-1 text-ui leading-snug', dropped ? 'text-muted-foreground line-through' : 'text-foreground')}>{x.title}</span>
      </span>
      <span className="flex items-center gap-2">
        <StepStrip ticket={x} />
        <span className="font-mono text-note text-muted-foreground">
          {x.detail === 'rough' && x.status === 'upcoming' ? t('mission.rough') : x.step && !dropped && x.status !== 'shipped' ? t(`mission.step.${x.step}`) : ''}
        </span>
      </span>
      {active.map((r) => (
        <span key={r.id} className="flex min-w-0 items-center gap-2 text-note">
          <StateIcon state="active" size={10} />
          <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">{r.agent}{r.description ? ` · ${r.description}` : ''}</span>
          <span className="font-mono text-muted-foreground tabular-nums">{formatDuration(Math.max(0, now - Date.parse(r.started_at)))}</span>
        </span>
      ))}
      {x.status === 'waiting' && (
        <span className="flex flex-col gap-1">
          <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
          {x.wait_text && <span className="text-note text-muted-foreground">{x.wait_text}</span>}
        </span>
      )}
      {dropped && x.drop_reason && <span className="text-note text-muted-foreground">{x.drop_reason}</span>}
      {open && x.body?.trim() && (
        <span className="anim-arrive block border-t border-white/10 pt-3">
          <Prose text={x.body} />
        </span>
      )}
    </button>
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
