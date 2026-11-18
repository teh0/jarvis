import { createContext, useContext, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/content/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { ChevronRight } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { StepTimeline } from '@/components/ui/step-timeline'
import { firstSentence, isCommitStep, parsePlan, stepLead, type PlanTask } from '../../../../shared/planTasks'
import type { Mark, TimelineStage } from '../../../../shared/stepTimeline'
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
 * scroll. The tasks on the step timeline every place shares — where it stands in its head, the task at work open, the
 * step at work its card, a step clicked shows its detail —; what the plan says (its choices, its files, why) folded
 * under them. A plan without tasks yet (still being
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
  const [picked, setPicked] = useState<string | null>(null)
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
  const stages = planStages(plan.tasks)
  return (
    <div className="mx-auto flex w-full max-w-[80ch] min-w-0 flex-col gap-2 px-6 pt-4 pb-10">
      <StepTimeline
        stages={stages}
        label={t('planView.tasks')}
        title={current < 0 ? t('planView.allDone', { count: all }) : t('planView.at', { n: current + 1, total: all })}
        selected={picked}
        onSelect={(id) => setPicked(id || null)}
        detail={(id) => <PlanStepDetail text={details(plan.tasks).get(id) ?? ''} />}
        body={(stage) => <TaskBody x={plan.tasks.find((x) => taskId(x) === stage.id)!} state={stage.state} />}
        text={(s) => <PlanInline text={s} />}
        reveal={focus ? { id: `task-${focus.n}`, at: focus.at } : null}
      />
      {writing && <PlanWriting />}
      {page && <FullPlan text={page} />}
    </div>
  )
}

const taskId = (x: PlanTask): string => `task-${x.n}`

/**
 * The plan's tasks on the step timeline (langage.md, 'The step timeline'): a task a stage, its steps under it — its
 * words first, the commit last with its hash once done —, the first one left undone at work.
 */
export function planStages(tasks: PlanTask[]): TimelineStage[] {
  const current = tasks.findIndex((x) => x.state !== 'done')
  return tasks.map((x, i) => {
    const state: Mark = x.state === 'done' ? 'done' : i === current ? 'current' : 'todo'
    const steps = [...x.steps.filter((s) => !isCommitStep(s)), ...x.steps.filter(isCommitStep)]
    const at = state === 'current' ? steps.findIndex((s) => !s.checked) : -1
    return {
      id: taskId(x),
      title: capitalize(x.title),
      state,
      steps: steps.map((s, k) => {
        const hash = isCommitStep(s) && s.checked ? /\b[0-9a-f]{7,40}\b/.exec(s.text)?.[0]?.slice(0, 7) : undefined
        return { id: `${taskId(x)}/${k}`, title: isCommitStep(s) ? t('planView.commit') : stepLead(s).lead, state: s.checked ? 'done' : k === at ? 'current' : 'todo', fact: hash }
      }),
    }
  })
}

/** Each step's technical detail (routes, fields, what the builder noted), by its id on the timeline. */
function details(tasks: PlanTask[]): Map<string, string> {
  return new Map(tasks.flatMap((x) => [...x.steps.filter((s) => !isCommitStep(s)), ...x.steps.filter(isCommitStep)].map((s, k) => [`${taskId(x)}/${k}`, isCommitStep(s) ? '' : stepLead(s).detail] as const)))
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

/** What an open task says above its steps: what you'll see, what it waits for, its files and notes, the builder's part folded. */
function TaskBody({ x, state }: { x: PlanTask; state: Mark }): React.JSX.Element | null {
  const blocked = state === 'todo' && x.blockedBy && !/^(none|aucune?|rien)\.?$/i.test(x.blockedBy.trim())
  if (!x.shows && !blocked && !x.files && !x.notes && !x.builder) return null
  return (
    <div className="flex max-w-[72ch] flex-col gap-1 pb-1 pl-5.5">
      {x.shows && <PlanInline text={capitalize(firstSentence(x.shows))} className={cn('text-sm', state === 'done' ? 'text-faint' : 'text-subtle')} />}
      {blocked && <p className="text-xs text-subtle">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
      {x.files && <p className="font-mono text-xs text-subtle">{x.files.replace(/`/g, '')}</p>}
      {x.notes && <Md text={x.notes} className="soft-code text-xs text-subtle [&_p]:my-0.5" />}
      {x.builder && <Builder text={x.builder} />}
    </div>
  )
}

/** A step's technical detail, on its card. */
function PlanStepDetail({ text }: { text: string }): React.JSX.Element | null {
  return text ? <Md text={text} className="soft-code pl-5.5 text-xs text-subtle [&_p]:my-1 [&_pre]:my-1.5" /> : null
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
