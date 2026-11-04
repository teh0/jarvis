// A ticket's pages: the ticket itself, its test, its release, and the bar of its six steps.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { rowStates } from '@/components/ui/row'
import { CheckList, CheckRow } from '@/components/ui/check-list'
import { agentEmoji } from '@/components/mission/agentEmoji'
import { TICKET_STEPS, type MissionView, type RunRow, type TicketRow } from '../../../../shared/entities'
import { asksUser } from '../../../../shared/asks'
import { ticketSteps } from '@/components/mission/ticketTab'
import { Inline } from '@/components/question/ask'
import { formatDuration, relativeTime, shortId } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import Demo from '@/components/mission/demo'
import MissionReleases from '@/components/mission/releases'
import { SubagentWork } from '@/components/conversation/stream'
import { StateDot } from '@/components/ui/state-dot'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Steps } from '@/components/ui/progress'
import { EmptyState } from '@/components/ui/empty-state'
import { CircleDashedFill, PlayCircleFill, TicketFill } from '@/components/ui/icons'
import { focusMissionComposer } from '@/components/mission/dashboard'
import type { Ctx } from '@/components/mission/types'

/** A ticket's file in the mission's folder, read as it changes: its plan, its test scenario. */
/**
 * The ticket's demo as the ticket page shows it: its steps, what the AI saw, its screenshots, yours to tick. Above
 * it, 'Launch the AI demo': the brain is asked to send its demo agent to play it (Theo, 2026-10-22: the button to
 * run the tests with the AI was gone) — the mission's brain decides, the button only says it for you.
 */
export function TicketDemo({ ticket: x, ctx, decision = true }: { ticket: TicketRow; ctx: Ctx; /** its foot carries the decision; false where the decision stands elsewhere (a ticket's thread) */ decision?: boolean }): React.JSX.Element | null {
  const [state, setState] = useState<{ played: boolean; running: boolean } | null>(null)
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.demo(x.id).then((r) => alive && setState({ played: r.attempts.length > 0, running: r.attempts.some((a) => a.state === 'running') }))
    read()
    const timer = setInterval(read, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [x.id])
  if (!state) return null
  const id = shortId(ctx.projectName, x.number)
  const waitingTest = x.status === 'waiting' && x.wait_kind === 'test'
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Read in the order of a test (Theo, 2026-10-24: it must be clear what to do): one sentence on what
          to do, the steps the AI played, then the decision at the bottom, where a task ends. */}
      {state.played && decision && (
        <p className={cn('shrink-0 px-4 py-2 text-sm', waitingTest ? 'border-b border-warning/50 bg-warning/12 text-default' : 'border-b border-subtle text-default')}>
          {x.demo ? t('mission.action.played', { ok: x.demo.ok, total: x.demo.total }) : ''}
          {waitingTest && ` ${t('mission.action.lead')}`}
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {state.played ? <Demo ticket={x.id} plain summary={!decision} /> : <EmptyState icon={PlayCircleFill}>{t(waitingTest && !decision ? 'mission.peek.noDemoTest' : 'mission.peek.noDemo')}</EmptyState>}
      </div>
      {/* The foot: replay on the left, a quiet link; the decision on the right, when the ticket waits on your test. */}
      {ctx.say && decision && (state.played || waitingTest) && (
        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-subtle px-4 py-2">
          {state.played && (
            <Button variant="link" size="inline" type="button" disabled={state.running || asked} onClick={() => (ctx.say?.(t('mission.demoAsk', { id })), setAsked(true))} className="text-xs disabled:text-faint disabled:opacity-100">
              {state.running ? t('mission.demoRunning') : asked ? t('mission.demoAsked') : t('mission.action.replay')}
            </Button>
          )}
          <span className="flex-1" />
          {waitingTest && (
            <>
              <Button
                variant="secondary"
                size="xs"
                title={t('mission.action.notOkHint')}
                onClick={() => focusMissionComposer()}
              >
                {t('mission.action.notOk')}
              </Button>
              <Button variant="primary" size="xs" title={t('mission.action.okHint')} onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>
                {t('mission.action.okButton')}
              </Button>
            </>
          )}
        </footer>
      )}
    </div>
  )
}

/**
 * Its release, seen from the ticket: each time it went through the release step, what it handed back.
 * A release belongs to the mission (it may carry several tickets, one in the middle to unblock the next);
 * the ticket shows the ones it went out in.
 */
export function TicketRelease({ ticket: x, runs, ctx, mission }: { ticket: TicketRow; runs: RunRow[]; ctx: Ctx; mission: MissionView }): React.JSX.Element {
  const mine = runs.filter((r) => r.ticket === x.id && r.step === 'release' && !r.parent)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Where it went, as declared; then what each release agent handed back. */}
      <MissionReleases mission={mission} ctx={ctx} ticket={x.id} />
      {mine.length > 0 && (
        <div className="flex flex-col gap-1 px-5 pb-5">
          {mine.map((r) => (
            <DoneStep key={r.id} run={r} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * A ticket opened over the dashboard (Theo, 2026-10-22: another panel on top, while still
 * seeing live what is done in the repo): where it stands, the agent at work
 * with its work as it goes — files changed with their lines, commands with their output —, each step
 * that ran with its hand-back, and the ticket's own text.
 */
export function TicketDetail({ ticket: x }: { ticket: TicketRow }): React.JSX.Element {
  // A page to read (Theo, 2026-10-26: there was far too much information): its text — the need, 'Done when' as
  // boxes, what stays open, the technical part folded —, else the request it came from, else one grey line. Its
  // steps are the journal's, never repeated here.
  // A rough ticket says so, at its head (Theo, 2026-11-04: « un peu léger la teneur du ticket »): it is written in full
  // just before it starts, with what the tickets before it taught.
  const rough = x.detail === 'rough' && x.status !== 'shipped' && x.status !== 'dropped'
  if (!x.body?.trim() && !x.request?.trim() && !rough) return <EmptyState icon={TicketFill}>{t('mission.peek.noBody')}</EmptyState>
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* One narrow column in the middle, a page to read, as Linear's issue and Notion's page. */}
      <div className="mx-auto flex min-h-0 w-full max-w-[72ch] flex-1 flex-col gap-6 overflow-y-auto px-6 pt-6 pb-10">
        {rough && (
          <p className="flex items-start gap-2.5 rounded-control border border-subtle px-3.5 py-2.5 text-sm text-muted">
            <CircleDashedFill className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden />
            {t('mission.body.rough')}
          </p>
        )}
        {x.body?.trim() ? <TicketBody body={x.body} done={x.status === 'shipped'} /> : x.request?.trim() ? <Prose text={x.request} className={PAGE_TEXT} /> : null}
      </div>
    </div>
  )
}

/** A page's reading text (index.css `.doc-page`, as the kit's prose takes it): 14 px, room between the lines and the items. */
const PAGE_TEXT = 'text-md leading-7 prose-p:my-3 prose-ul:my-3 prose-li:my-1.5'

/** A ticket's sections, by their heading: whether they open by themselves, and whether their lines are boxes to tick. */
const SECTIONS: { match: RegExp; open: boolean; checks?: boolean }[] = [
  { match: /besoin|symptôme|problème/i, open: true },
  { match: /fini quand|critère|terminé quand/i, open: true, checks: true },
  { match: /ouvert|question/i, open: true },
  { match: /décidé|décision/i, open: false },
  { match: /trouvé|contexte|technique/i, open: false },
]

/**
 * A ticket's text as a plain document (Theo, 2026-10-24: sections in collapsible frames weigh it down): each
 * `##` section a heading and its text under it, no frame, no icon; 'Done when' as lines to tick, ticked whole
 * once shipped; what was decided and found, the technical part, folded at the end behind one quiet link.
 */
function TicketBody({ body, done }: { body: string; done: boolean }): React.JSX.Element {
  const [more, setMore] = useState(false)
  const parts = body.split(/^##\s+/m)
  const intro = parts[0].trim()
  const sections = parts.slice(1).map((p) => {
    const nl = p.indexOf('\n')
    const title = (nl < 0 ? p : p.slice(0, nl)).trim()
    const md = nl < 0 ? '' : p.slice(nl + 1).trim()
    return { title, md, kind: SECTIONS.find((k) => k.match.test(title)) }
  })
  if (sections.length === 0) return <Prose text={body} className={PAGE_TEXT} />
  const shown = sections.filter((x) => x.kind?.open ?? true)
  const folded = sections.filter((x) => !(x.kind?.open ?? true))
  const section = (x: (typeof sections)[number]): React.JSX.Element => {
    const items = x.kind?.checks ? x.md.split('\n').filter((l) => /^\s*[-*+]\s+/.test(l)).map((l) => l.replace(/^\s*[-*+]\s+(\[[ xX]\]\s*)?/, '')) : []
    return (
      <section key={x.title} className="flex flex-col gap-3">
        <h2 className="flex items-baseline gap-2 border-b border-subtle pb-2 heading-lg text-strong">
          {x.title}
          {items.length > 0 && <span className="text-xs font-normal text-subtle tabular-nums">{done ? items.length : 0}/{items.length}</span>}
        </h2>
        {items.length > 0 ? (
          <CheckList>
            {items.map((it, k) => (
              <CheckRow key={k} state={done ? 'done' : 'todo'}>
                <Inline text={it} />
              </CheckRow>
            ))}
          </CheckList>
        ) : (
          <Prose text={x.md} className={PAGE_TEXT} />
        )}
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-10">
      {intro && <Prose text={intro} className={PAGE_TEXT} />}
      {shown.map(section)}
      {folded.length > 0 && (
        <div className="flex flex-col gap-10">
          <Button variant="link" size="inline" type="button" onClick={() => setMore((m) => !m)} className="self-start text-xs hover:text-strong">
            {more ? t('mission.body.less') : t('mission.body.more', { parts: folded.map((x) => x.title).join(', ') })}
          </Button>
          {more && folded.map(section)}
        </div>
      )}
    </div>
  )
}

/**
 * The six steps of a ticket as a progress bar (Theo, 2026-10-26: it used to be a progress bar with a segment
 * per step, now it's plain old text — what the XP band did well): one segment per step, 6 px high, 2 px apart,
 * 4 px of radius — the ones done filled green, the one it is at blue (amber when it waits on you), the ones to come
 * hollow with a 1 px rule —, and under them the step names in sans, the current one in the strong ink with the
 * time spent on it. As wide as its row, as on 2026-10-22.
 */
export function StepBar({ ticket: x, runs = [], gates = 0, now = Date.now(), className }: { ticket: TicketRow; runs?: RunRow[]; gates?: number; now?: number; className?: string }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  const shipped = x.status === 'shipped'
  const waiting = x.status === 'waiting'
  // How long the current step has run: its live agent's start, else since the ticket last moved (it waits on you).
  const live = runs.filter((r) => r.ticket === x.id && !r.ended_at && !r.parent).at(-1)
  const since = live ? live.started_at : waiting ? x.updated_at : ''
  // Short ('48 min', '2 h'): it sits under a 80 px segment.
  const elapsed = since && (x.status === 'running' || waiting) ? relativeTime(since, now) : ''
  return (
    <span className={cn('flex w-full min-w-0 shrink flex-col gap-1.5', className)} aria-label={x.step ? t(`mission.step.${x.step}` as Parameters<typeof t>[0]) : undefined}>
      <Steps
        steps={ticketSteps(x, asksUser(x, gates))}
      />
      <span className="grid grid-cols-6 gap-0.5 text-xs leading-tight">
        {TICKET_STEPS.map((s, i) => {
          const done = shipped || (i < at && x.status !== 'upcoming')
          const current = !shipped && i === at && (x.status === 'running' || waiting)
          return (
            <span key={s} className={cn('flex min-w-0 flex-col', current ? 'font-medium text-strong' : done ? 'text-default' : 'text-muted')} title={t(`mission.step.${s}`)}>
              <span className="truncate">{t(`mission.step.${s}`)}</span>
              {/* The time on the step, under its name: the cells stay as wide as their segments. */}
              {current && elapsed && <span className="truncate font-mono text-xs font-normal text-muted tabular-nums">{elapsed}</span>}
            </span>
          )
        })}
      </span>
    </span>
  )
}

/** A step that ran: its agent, its outcome, its time; its hand-back and its work on a click. */
function DoneStep({ run: r, ctx }: { run: RunRow; ctx: Ctx }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ms = Date.parse(r.ended_at ?? r.started_at) - Date.parse(r.started_at)
  const failed = r.outcome === 'failed'
  return (
    <div className="flex flex-col">
      <Pressable onClick={() => setOpen((o) => !o)} className={cn(rowStates(open), 'flex h-9 w-full min-w-0 items-center gap-2.5 px-4 text-left text-sm text-default')}>
        <StateDot state={failed ? 'danger' : r.outcome === 'stopped' ? 'neutral' : 'success'} />
        <span aria-hidden className="shrink-0">{agentEmoji(r.agent)}</span>
        <span className="shrink-0 font-medium text-strong">{r.step ? t(`mission.step.${r.step}` as Parameters<typeof t>[0]) : r.agent}</span>
        <span className="min-w-0 flex-1 truncate">{r.description || r.agent}</span>
        {failed && <span className="shrink-0 text-xs text-danger-text">{t('mission.agents.outcome.failed')}</span>}
        <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{formatDuration(Math.max(0, ms))}</span>
      </Pressable>
      {open && (
        <div className="anim-arrive mx-4 mb-3 ml-6.5 flex max-w-[70ch] flex-col gap-3 border-l border-subtle pl-3">
          {r.summary && <Prose text={r.summary} />}
          <SubagentWork chatKey={ctx.chatKey} project={ctx.project} cwd={ctx.cwd} callId={r.id} running={false} onOpenInside={ctx.openInside} />
        </div>
      )}
    </div>
  )
}
