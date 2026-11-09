import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/content/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { ChevronRight, GitCommitFill } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { CheckBox } from '@/components/ui/check-list'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { Milestones } from '@/components/ui/progress'
import { Timeline, TimelineStep, TreeBranch, TreeLeaf, type TimelineStepState } from '@/components/ui/timeline'
import { firstSentence, isCommitStep, parsePlan, stepLead, type PlanStep, type PlanTask, type PlanTaskState } from '../../../../shared/planTasks'
import { t } from '../../../../shared/i18n'
import { capitalize } from '../../../../shared/format'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/** A task to show when the plan opens (a click on its landing, on a ticket's page): scrolled to, opened, lit once. */
export const PlanFocus = createContext<{ n: number; at: number } | null>(null)

/** The plan's words without their « # Plan » title: the tab already says it. */
const untitled = (md: string): string => md.replace(/^\s*#\s+Plan\s*\n/i, '').trim()

/** Markdown at the document's typography (`.doc`). */
function Md({ text, className }: { text: string; className?: string }): React.JSX.Element {
  return (
    <div className={cn('doc', className)}>
      <Markdown remarkPlugins={[remarkGfm]} components={codeComponents}>{text}</Markdown>
    </div>
  )
}

/**
 * The Plan tab (Theo, 2026-10-28: « une belle page »; 2026-11-09, choosing « les tâches d'abord » over the 11-04 page
 * with its checklist beside it, whose sticky column couldn't scroll and sent the wheel to the text): one column, one
 * scroll. Where it stands on top, a dot per task, then the tasks on the kit's timeline, numbered, only the one at work
 * open; what the plan says (its choices, its files, why) folded under them. A plan without tasks yet (still being
 * written, a verdict, missing information) is the page alone.
 */
export default function PlanView({
  text,
  writing = false,
}: {
  text: string
  /** the plan's subagent is writing it: the plan grows on screen, part by part */
  writing?: boolean
}): React.JSX.Element {
  const plan = parsePlan(text)
  const focus = useContext(PlanFocus)
  const [open, setOpen] = useState<Record<number, boolean>>({})
  // The tasks that just finished: they glow once.
  const before = useRef<Record<number, PlanTaskState>>({})
  const [justDone, setJustDone] = useState<Set<number>>(new Set())
  useEffect(() => {
    const now = new Set<number>()
    for (const x of plan.tasks) if (x.state === 'done' && before.current[x.n] && before.current[x.n] !== 'done') now.add(x.n)
    before.current = Object.fromEntries(plan.tasks.map((x) => [x.n, x.state]))
    if (now.size === 0) return
    setJustDone(now)
    const timer = setTimeout(() => setJustDone(new Set()), 1000)
    return () => clearTimeout(timer)
  }, [text])
  // The task asked for: opened, scrolled to, lit a moment — each time it's asked (`at`), the same task again included.
  const [lit, setLit] = useState<number | null>(null)
  useEffect(() => {
    if (!focus) return
    setOpen((o) => ({ ...o, [focus.n]: true }))
    setLit(focus.n)
    const scroll = setTimeout(() => window.document.getElementById(`plan-task-${focus.n}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250)
    const off = setTimeout(() => setLit(null), 1600)
    return () => {
      clearTimeout(scroll)
      clearTimeout(off)
    }
  }, [focus?.at])
  if (plan.tasks.length === 0)
    return (
      <div className="mx-auto w-full max-w-[72ch] px-6 pt-6 pb-10">
        <Md text={untitled(text)} className="doc-page" />
        {writing && <PlanWriting />}
      </div>
    )

  const current = plan.tasks.findIndex((x) => x.state !== 'done')
  const all = plan.tasks.length
  const page = untitled([plan.brief, plan.after].filter(Boolean).join('\n\n'))

  return (
    <div className="mx-auto flex w-full max-w-[80ch] min-w-0 flex-col gap-2 px-6 pt-4 pb-10">
      <h3 className="flex h-8 items-center heading-sm text-strong">
        {current < 0 ? t('planView.allDone', { count: all }) : t('planView.at', { n: current + 1, total: all })}
      </h3>
      <Milestones steps={plan.tasks.map((x, i) => (x.state === 'done' ? 'done' : i === current ? 'active' : 'todo'))} labels={plan.tasks.map((x) => x.title)} />
      <Timeline label={t('planView.tasks')} className="-ml-1 pt-2">
        {plan.tasks.map((x, i) => {
          const isOpen = open[x.n] ?? i === current
          return (
            <TaskStage
              key={x.n}
              x={x}
              state={x.state === 'done' ? 'done' : i === current ? 'current' : 'todo'}
              justDone={justDone.has(x.n)}
              lit={x.n === lit}
              open={isOpen}
              toggle={() => setOpen((o) => ({ ...o, [x.n]: !isOpen }))}
            />
          )
        })}
      </Timeline>
      {writing && <PlanWriting />}
      {page && <FullPlan text={page} />}
    </div>
  )
}

/** What the plan says beyond its tasks — its choices, its files, why —: folded under them, opened to read as a page. */
function FullPlan({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4 border-t border-subtle pt-3">
      <CollapsibleTrigger className="flex h-8 items-center gap-2 text-sm transition-colors duration-120 hover:text-default">
        <ChevronRight className={cn('size-4 text-subtle transition-transform duration-120', open && 'rotate-90')} aria-hidden />
        <span className="font-medium text-default">{t('planView.fullPlan')}</span>
        <span className="text-subtle">{t('planView.fullPlanHint')}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Md text={text} className="doc-page pt-2" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/**
 * A task on the plan's timeline (Theo, 2026-10-28: the page was 'indigestible', it should be 'a beautiful page'): its
 * numbered tile, its title, what you'll see in one sentence, how many of its steps are done. Opened — the one at work by
 * default —, its steps hang under it on a branch, each its words first and its technical detail folded; the commit
 * closes the branch; what only the builder needs stays folded at the end.
 */
function TaskStage({
  x,
  state,
  justDone,
  lit,
  open,
  toggle,
}: {
  x: PlanTask
  state: TimelineStepState
  justDone: boolean
  lit: boolean
  open: boolean
  toggle: () => void
}): React.JSX.Element {
  const blocked = state === 'todo' && x.blockedBy && !/^(none|aucune?|rien)\.?$/i.test(x.blockedBy.trim())
  const steps = x.steps.filter((s) => !isCommitStep(s))
  const commits = x.steps.filter(isCommitStep)
  return (
    <TimelineStep
      id={`plan-task-${x.n}`}
      className={cn('animate-[appear_.35s_ease-out] scroll-mt-4', lit && 'anim-task-done')}
      n={x.n}
      state={state}
      justDone={justDone}
      title={capitalize(x.title)}
      summary={x.shows ? <PlanInline text={capitalize(firstSentence(x.shows))} /> : undefined}
      trailing={
        x.total > 0 && (
          <Pill size="sm" tone={state === 'done' ? 'success' : state === 'current' ? 'active' : 'neutral'} className="tabular-nums">
            {x.done}/{x.total}
          </Pill>
        )
      }
      open={open}
      onToggle={toggle}
    >
      <div className="flex max-w-[72ch] flex-col gap-inline">
        {blocked && <p className="text-xs text-subtle">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
        {x.files && <p className="font-mono text-xs text-subtle">{x.files.replace(/`/g, '')}</p>}
        {x.notes && <Md text={x.notes} className="soft-code text-xs text-subtle [&_p]:my-0.5" />}
        {x.steps.length > 0 && (
          <TreeBranch label={x.title}>
            {steps.map((step, k) => (
              <StepLeaf key={k} step={step} />
            ))}
            {commits.map((step, k) => (
              <CommitLeaf key={k} step={step} />
            ))}
          </TreeBranch>
        )}
        {x.builder && <Builder text={x.builder} />}
      </div>
    </TimelineStep>
  )
}

/** One line of Markdown, without its paragraph: a task's sentence, a step's words. */
function PlanInline({ text, className }: { text: string; className?: string }): React.JSX.Element {
  return (
    <span className={cn('flat-code', className)}>
      <Markdown remarkPlugins={[remarkGfm]} components={{ ...codeComponents, p: ({ children }) => <>{children}</> }}>
        {text}
      </Markdown>
    </span>
  )
}

/** The plan's subagent is at work: the next part is on its way. */
function PlanWriting(): React.JSX.Element {
  return (
    <p className="flex h-7 items-center gap-2 px-4 text-xs text-subtle">
      <StateDot state="active" pulse />
      {t('planView.writing')}
    </p>
  )
}

/** What only the builder needs (files, tests, commands): folded, the person opens it if curious. */
function Builder({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex h-6 items-center gap-1.5 text-xs font-medium text-subtle transition-colors duration-120 hover:text-default">
        <ChevronRight className={cn('size-3.5 transition-transform duration-120', open && 'rotate-90')} aria-hidden />
        {t('planView.builder')}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Md text={text} className="mt-1 rounded-control bg-input px-3 py-2 text-sm text-subtle [&_pre]:my-1.5" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A step: its box, its words; its technical detail (routes, fields, what the builder noted) behind « Détail ». */
function StepLeaf({ step }: { step: PlanStep }): React.JSX.Element {
  const { lead, detail } = stepLead(step)
  const [open, setOpen] = useState(false)
  return (
    <TreeLeaf done={step.checked} mark={<CheckBox state={step.checked ? 'done' : 'todo'} className={cn(step.checked && 'anim-check')} />}>
      <div className="flex min-w-0 items-start gap-inline" aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}>
        <PlanInline text={lead} className={cn('min-w-0 flex-1 text-sm', step.checked ? 'text-muted' : 'text-default')} />
        {detail && (
          <Pressable onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cn('flex h-5 shrink-0 items-center gap-0.5 rounded-xs px-1 text-xs transition-colors duration-120 hover:text-default', open ? 'text-subtle' : 'text-faint group-hover/leaf:text-subtle')}>
            {t('planView.detail')}
            <ChevronRight className={cn('size-3 transition-transform duration-120', open && 'rotate-90')} aria-hidden />
          </Pressable>
        )}
      </div>
      {open && detail && <Md text={detail} className="soft-code pt-0.5 pb-1 text-xs text-subtle [&_p]:my-1 [&_pre]:my-1.5" />}
    </TreeLeaf>
  )
}

/** The commit that closes a task: last on its branch, set apart, its hash once done. */
function CommitLeaf({ step }: { step: PlanStep }): React.JSX.Element {
  const hash = /\b[0-9a-f]{7,40}\b/.exec(step.text)?.[0]
  return (
    <TreeLeaf apart done={step.checked} mark={<GitCommitFill className={cn('size-4', step.checked ? 'text-success-text' : 'text-subtle')} aria-hidden />}>
      <div className="flex items-center gap-inline" aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}>
        <span className={cn('text-sm', step.checked ? 'text-muted' : 'text-subtle')}>{t('planView.commit')}</span>
        {step.checked && hash && (
          <span className="font-mono text-xs text-subtle" title={step.text.replace(/`/g, '')}>
            {hash.slice(0, 7)}
          </span>
        )}
      </div>
    </TreeLeaf>
  )
}
