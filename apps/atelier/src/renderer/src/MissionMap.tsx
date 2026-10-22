import { useState } from 'react'
import { cn } from 'cn'
import { TICKET_STEPS, type MissionView, type TicketRow } from '../../shared/entities'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'
import { StateLabel } from '@/components/design/state'

/**
 * A mission's map, beside its conversation: what its brain declared with mission_write and
 * mission_ticket — the goal, its tickets and where each stands, the decisions and who took them, what
 * the tickets taught. Drawn as written: Jarvis decides nothing of what is shown (the AI declares, the
 * screen draws).
 */
export function MissionMap({ mission }: { mission: MissionView }): React.JSX.Element {
  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-6 py-6">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-note text-muted-foreground">
          {t('mission.number', { n: mission.number })} · {t(`mission.status.${mission.status}`)}
        </span>
        {mission.title && <span className="text-[20px] leading-tight font-medium">{mission.title}</span>}
        {mission.goal && <p className="text-[15px] leading-snug text-foreground/85">{mission.goal}</p>}
      </div>
      {mission.tickets.length > 0 && (
        <section className="flex flex-col gap-1">
          <span className="mb-1 text-note text-muted-foreground">{t('mission.tickets')}</span>
          {mission.tickets.map((x) => (
            <TicketLine key={x.id} ticket={x} />
          ))}
        </section>
      )}
      <Section title={t('mission.decisions')} text={mission.decisions} />
      <Section title={t('mission.learned')} text={mission.learned} />
    </nav>
  )
}

/** One ticket: its place, its title, its steps as cells; what it waits on you for, in its words. */
function TicketLine({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const dropped = x.status === 'dropped'
  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="-mx-2 flex min-w-0 flex-col gap-1.5 rounded-md px-2 py-2 text-left hover:bg-white/[0.04]"
      >
        <span className="flex min-w-0 items-baseline gap-2.5">
          <span className="w-4 shrink-0 font-mono text-note text-muted-foreground tabular-nums">{x.position}</span>
          <span className={cn('min-w-0 flex-1 truncate text-ui', dropped ? 'text-muted-foreground line-through' : 'text-foreground/90')}>{x.title}</span>
          <span className="shrink-0 font-mono text-note text-muted-foreground">
            {x.detail === 'rough' && x.status === 'upcoming' ? t('mission.rough') : x.step && x.status !== 'shipped' && !dropped ? t(`mission.step.${x.step}`) : x.status ? t(`mission.ticketStatus.${x.status}`) : ''}
          </span>
        </span>
        <span className="pl-[26px]">
          <StepStrip ticket={x} />
        </span>
        {x.status === 'waiting' && (
          <span className="flex items-start gap-2 pl-[26px] text-ui">
            <StateLabel state="waitingOnYou" label={t(`mission.wait.${x.wait_kind || 'question'}`)} />
            {x.wait_text && <span className="min-w-0 text-muted-foreground">{x.wait_text}</span>}
          </span>
        )}
        {dropped && x.drop_reason && <span className="pl-[26px] text-note text-muted-foreground">{x.drop_reason}</span>}
      </button>
      {open && x.body?.trim() && (
        <div className="anim-arrive mb-2 ml-[26px] border-l border-white/10 pl-3">
          <Prose text={x.body} />
        </div>
      )}
    </div>
  )
}

/**
 * A ticket's steps as a row of cells, in their order: the passed ones full, the current one lit — in
 * the active tone while it runs, amber while it waits on you —, the rest barely there.
 */
export function StepStrip({ ticket: x, small = false }: { ticket: TicketRow; small?: boolean }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className={cn('flex', small ? 'gap-[2px]' : 'gap-[3px]')} title={x.step ? t(`mission.step.${x.step}`) : undefined}>
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <span
            key={s}
            className={cn(
              small ? 'size-[5px]' : 'size-[7px]',
              x.status === 'dropped'
                ? 'bg-white/[0.06]'
                : current
                  ? x.status === 'waiting'
                    ? 'bg-etat-attention'
                    : 'bg-etat-actif'
                  : passed
                    ? 'bg-foreground/70'
                    : 'bg-white/[0.1]',
            )}
          />
        )
      })}
    </span>
  )
}

function Section({ title, text }: { title: string; text: string }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2">
      <span className="text-note text-muted-foreground">{title}</span>
      {text.trim() ? <Prose text={text} /> : <span className="text-ui text-muted-foreground/60">{t('mission.nothing')}</span>}
    </section>
  )
}
