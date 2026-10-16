import { cn } from 'cn'
import type { Chapter } from '../../shared/readable'
import { PHASES, stepOfSkill, type PhaseStep } from '../../shared/phases'
import { parsePlan } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { Frame } from '@/components/design/frame'

type PhaseState = 'pending' | 'active' | 'done'

/** Each phase's state and its passages, from the session's chapters. */
export function phasesOf(chapters: Chapter[]): { step: PhaseStep; label: string; state: PhaseState; passes: number; cards: Chapter['cards'] }[] {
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
 * The ticket's way, at the top of its panel, as the setup's (Journey): the four phases in their order, the open one in a
 * frame with what fills it — the plan's tasks for Plan and Code, the subagents' outcomes for the
 * review and the demo —, the others on one line; the comings and goings counted (« ⟳2 »).
 */
export function TicketWay({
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
    <nav className="flex flex-col gap-3 px-5 pt-5 pb-3">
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
                      {/* Its outcome, unless it's only the frame a handed-back report comes in. */}
                      {c.result && !/^\[Subagent hand-back\]/i.test(c.result) && <span className="pl-[18px] text-ui text-foreground/85">{c.result}</span>}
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
    </nav>
  )
}
