import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Chapter } from '../../shared/readable'
import { PHASES, stepOfSkill, type PhaseStep } from '../../shared/phases'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { Frame } from '@/components/design/frame'
import { Button } from '@/components/ui/button'
import { Words } from './ChatThread'
import { Inline } from './AskView'
import QuestionCard from './QuestionCard'
import Shade, { useMotif } from './Shade'
import { nowOf } from './SetupView'
import { useChat } from './useChat'

type PhaseState = 'pending' | 'active' | 'done'

/**
 * A ticket, in Jarvis's language (Theo, 2026-10-17: « la refonte de la page d'un ticket », after the
 * setup's): behind, Jarvis alive — it beats while the session works, takes the question's shape when
 * it waits for you; on the left, what matters now, large (its last words and what it does, the
 * question, the test to do); on the right, the ticket's way through its four phases, the open one in
 * focus with what fills it. The views (ticket, plan, changes, demo) open on demand.
 */
export default function TicketStage({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  chapters,
  life,
  plan,
  shipped,
  onOpen,
}: {
  chatKey: string
  project: string
  cwd: string
  folder: string
  ask: Ask | null
  chapters: Chapter[]
  /** what the session declared of the ticket's life (`ticket_state`) */
  life: { state: string; note: string } | null
  plan: string
  /** its pull request merged: the ticket is shipped */
  shipped: boolean
  onOpen: (view: 'ticket' | 'plan' | 'changes' | 'demo') => void
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const { said, doing, helpers } = nowOf(s.items, cwd)
  const working =
    s.busy || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const activity = s.items.reduce((n, x) => n + (x.kind === 'tools' ? x.calls.length : x.kind === 'agent' ? 1 + (x.progress?.tools ?? 0) : 0), 0)
  const motif = useMotif()
  const ctx = { cwd, links: {}, chatKey, project }
  const first = said.split(/\n\s*\n/)[0] ?? ''
  const q = ask?.questions[0] ?? null
  const toTest = !shipped && (life?.state === 'to_test' || life?.state === 'ready')

  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="relative flex min-h-0 min-w-0 flex-1">
        <Shade activity={activity} busy={working} waiting={ask !== null || toTest} motif={motif} clearCentre={false} figure={q?.figure ?? (shipped ? '🚀' : '')} depth />
      <main className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="mr-auto ml-[6%] flex w-full max-w-[640px] flex-col gap-5 px-10 pt-[9vh] pb-8">
          {shipped && !ask ? (
            <div className="anim-arrive flex flex-col gap-4">
              <span className="font-mono text-note text-muted-foreground">{t('ticketStage.shippedEyebrow')}</span>
              <h1 className="text-[32px] leading-[1.15] font-medium tracking-[-0.01em]">{t('ticketStage.shipped')}</h1>
              {life?.note && (
                <p className="text-lecture text-muted-foreground">
                  <Inline text={life.note} />
                </p>
              )}
            </div>
          ) : ask ? (
            // A question: the same as everywhere, answered right here.
            <QuestionCard ask={ask} folderId={folder} bare />
          ) : toTest ? (
            <div className="anim-arrive flex flex-col gap-4">
              <span className="font-mono text-note text-muted-foreground">{t('ticketStage.toTestEyebrow')}</span>
              <h1 className="text-[32px] leading-[1.15] font-medium tracking-[-0.01em]">{t('ticketStage.toTest')}</h1>
              {life?.note && (
                <p className="text-lecture text-muted-foreground">
                  <Inline text={life.note} />
                </p>
              )}
              <Button className="h-9 self-start px-4" onClick={() => onOpen('demo')}>
                {t('ticketStage.openDemo')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div key={first} className="max-w-[92%]">
                <Words text={first || t('ticketStage.idle')} size={20} reveal="stagger" ctx={ctx} />
              </div>
              {working && !helpers && (
                <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" size={12} />
                  <span className="min-w-0 truncate">{doing || t('chatView.working')}</span>
                </span>
              )}
              {helpers && (
                <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" size={12} />
                  <span className="min-w-0 truncate" title={helpers}>
                    {t('setupView.helpers')} {helpers}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>
      </main>
      </div>
      <aside className="relative z-10 flex w-[380px] shrink-0 flex-col border-l border-white/[0.06]">
        <Way chapters={chapters} plan={plan} working={working} onOpen={onOpen} />
      </aside>
    </div>
  )
}

/** Each phase's state and its passages, from the session's chapters. */
function phasesOf(chapters: Chapter[]): { step: PhaseStep; label: string; state: PhaseState; passes: number; cards: Chapter['cards'] }[] {
  const reached = PHASES.map((p) => chapters.filter((c) => stepOfSkill(c.skill ?? '') === p.step))
  const last = reached.reduce((n, l, k) => (l.length ? k : n), -1)
  return PHASES.map((p, k) => {
    const mine = reached[k]
    const active = mine.some((c) => c.inProgress) || (k === last && !chapters.some((c) => c.inProgress) && false)
    return {
      step: p.step,
      label: p.label,
      state: active ? 'active' : mine.length && k <= last ? 'done' : 'pending',
      passes: mine.length,
      cards: mine.flatMap((c) => c.cards),
    }
  })
}

/**
 * The ticket's way, as the setup's (Journey): the four phases in their order, the open one in a
 * frame with what fills it — the plan's tasks for Plan and Code, the subagents' outcomes for the
 * review and the demo —, the others on one line; the comings and goings counted (« ⟳2 »).
 */
function Way({
  chapters,
  plan,
  working,
  onOpen,
}: {
  chapters: Chapter[]
  plan: string
  working: boolean
  onOpen: (view: 'ticket' | 'plan' | 'changes' | 'demo') => void
}): React.JSX.Element {
  const phases = phasesOf(chapters)
  const open = phases.find((p) => p.state === 'active') ?? [...phases].reverse().find((p) => p.state === 'done') ?? phases[0]
  const tasks = plan ? parsePlan(plan).tasks : []
  const at = phases.indexOf(open)
  return (
    <nav className="flex h-full flex-col gap-3 overflow-y-auto px-6 py-6">
      <span className="font-mono text-note text-muted-foreground">{t('setupView.stage', { n: at + 1, total: phases.length })}</span>
      <div className="flex flex-col gap-1">
        {phases.map((p) =>
          p === open ? (
            <Frame key={p.step} thinking={working && p.state === 'active'} className="anim-arrive my-3 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="min-w-0 flex-1 text-[20px] leading-tight font-medium">{p.label}</span>
                {p.passes > 1 && <span className="mt-1 font-mono text-note text-muted-foreground">⟳{p.passes}</span>}
              </div>
              {(p.step === 'plan' || p.step === 'implement') && tasks.length > 0 ? (
                <>
                  <div className="flex gap-[3px]">
                    {tasks.map((x) => (
                      <span key={x.n} className={cn('size-[7px]', x.state === 'done' ? 'bg-foreground/70' : x.state === 'inProgress' ? 'bg-etat-actif/70' : 'bg-white/[0.1]')} />
                    ))}
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {tasks.map((x) => (
                      <span key={x.n} className={cn('flex items-start gap-2 text-ui', x.state === 'todo' ? 'text-muted-foreground/70' : 'text-foreground/90')}>
                        <StateIcon state={x.state === 'done' ? 'done' : x.state === 'inProgress' ? 'active' : 'pending'} muted={x.state === 'todo'} size={10} className="mt-[5px] shrink-0" />
                        <span className="min-w-0">{x.title}</span>
                      </span>
                    ))}
                  </div>
                </>
              ) : p.cards.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {p.cards.map((c, k) => (
                    <div key={`${c.name}:${k}`} className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-2 text-note text-muted-foreground">
                        <StateIcon state={c.endedAt ? 'done' : 'active'} size={10} className="shrink-0" />
                        {c.description || c.name}
                      </span>
                      {c.result && <span className="pl-[18px] text-ui text-foreground/85">{c.result}</span>}
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-ui text-muted-foreground">{t('setupView.phase.nothing')}</span>
              )}
              <button
                type="button"
                onClick={() => onOpen(p.step === 'demo' ? 'demo' : p.step === 'review' ? 'changes' : 'plan')}
                className="self-start text-note text-muted-foreground hover:text-foreground"
              >
                {t(`ticketStage.see.${p.step}`)} →
              </button>
            </Frame>
          ) : (
            <span key={p.step} className="flex h-9 items-center gap-2.5 px-2 text-ui">
              <StateIcon state={p.state} size={12} muted={p.state === 'pending'} className="shrink-0" />
              <span className={p.state === 'pending' ? 'text-muted-foreground/60' : 'text-foreground/85'}>{p.label}</span>
              {p.passes > 1 && <span className="font-mono text-note text-muted-foreground">⟳{p.passes}</span>}
            </span>
          ),
        )}
      </div>
      <button type="button" onClick={() => onOpen('ticket')} className="mt-2 self-start px-2 text-note text-muted-foreground hover:text-foreground">
        {t('ticketStage.see.ticket')} →
      </button>
    </nav>
  )
}
