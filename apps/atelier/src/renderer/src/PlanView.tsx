import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import { Progress } from '@/components/ui/progress'
import remarkGfm from 'remark-gfm'
import { Check, ChevronRight, Eye } from '@/components/design/icons'
import { cn } from 'cn'
import { Segments } from '@/components/design/settings'
import { StateIcon } from '@/components/design/state'
import { parsePlan, type PlanStep, type PlanTask, type PlanTaskState } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/** Markdown at the document's typography (`.doc`). */
function Md({ text, className }: { text: string; className?: string }): React.JSX.Element {
  return (
    <div className={cn('doc', className)}>
      <Markdown remarkPlugins={[remarkGfm]} components={codeComponents}>{text}</Markdown>
    </div>
  )
}

/**
 * The Plan tab: the tasks as a path, one card each — what works when it's done, what you'll see,
 * its boxes ticking as the builder goes. The task at work stands out; a finished one folds into a
 * green line, once with a small glow. Above, the brief, folded; « Texte » shows the plan as written.
 * A plan without tasks (a verdict, missing information) stays a document.
 */
export default function PlanView({
  text,
  document,
  writing = false,
}: {
  text: string
  document: React.ReactNode
  /** the plan's subagent is writing it: the plan grows on screen, part by part */
  writing?: boolean
}): React.JSX.Element {
  const plan = parsePlan(text)
  const [mode, setMode] = useState<'tasks' | 'text'>('tasks')
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const [briefOpen, setBriefOpen] = useState(false)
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
  if (plan.tasks.length === 0)
    return (
      <>
        {document}
        {writing && <Writing />}
      </>
    )

  const done = plan.tasks.filter((x) => x.state === 'done').length
  const current = plan.tasks.findIndex((x) => x.state !== 'done')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-8 items-center gap-3">
        <span className="whitespace-nowrap text-ui font-medium">
          {t('planView.tasks')} <span className="text-muted-foreground">·</span>{' '}
          <span className="font-mono tabular-nums">
            {done}/{plan.tasks.length}
          </span>
        </span>
        <Progress value={(done / plan.tasks.length) * 100} tone="success" className="flex-1" />
        <Segments
          label={t('planView.view')}
          value={mode}
          onChoose={setMode}
          options={[
            { id: 'tasks', name: t('planView.tasks') },
            { id: 'text', name: t('planView.asText') },
          ]}
        />
      </div>

      {mode === 'text' ? (
        document
      ) : (
        <>
          <ol className="flex flex-col">
            {plan.tasks.map((x, i) => (
              <TaskCard
                key={x.n}
                x={x}
                current={i === current}
                last={i === plan.tasks.length - 1}
                glow={justDone.has(x.n)}
                open={open[x.n] ?? x.state !== 'done'}
                toggle={() => setOpen((o) => ({ ...o, [x.n]: !(o[x.n] ?? x.state !== 'done') }))}
              />
            ))}
          </ol>
          {writing && <Writing />}

          {plan.brief && (
            <Collapsible asChild open={briefOpen} onOpenChange={setBriefOpen}>
              <section className="rounded-lg border">
                <CollapsibleTrigger className="flex h-9 w-full items-center gap-2 px-3 text-left text-ui text-muted-foreground hover:text-foreground">
                  <ChevronRight className={cn('size-3.5 transition-transform', briefOpen && 'rotate-90')} />
                  {t('planView.brief')}
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <Md text={plan.brief} className="border-t px-4 pb-3" />
                </CollapsibleContent>
              </section>
            </Collapsible>
          )}
          {plan.after && <Md text={plan.after} />}
        </>
      )}
    </div>
  )
}

/**
 * A task on the path: its number on the line (a check once done), then its card — the title says
 * what works, « Tu verras » what you'll see, then its boxes, then what only the builder needs.
 */
function TaskCard({
  x,
  current,
  last,
  glow,
  open,
  toggle,
}: {
  x: PlanTask
  current: boolean
  last: boolean
  glow: boolean
  open: boolean
  toggle: () => void
}): React.JSX.Element {
  const done = x.state === 'done'
  const blocked = x.blockedBy && !/^(none|aucune?|rien)\.?$/i.test(x.blockedBy.trim())
  return (
    <li className="relative flex animate-[apparait_.35s_ease-out] gap-3 pb-3">
      {/* The path: a number, a line down to the next. */}
      <div className="flex w-7 shrink-0 flex-col items-center">
        <span
          className={cn(
            'z-10 flex size-7 items-center justify-center rounded-full border font-mono text-note tabular-nums',
            done
              ? 'border-transparent bg-etat-succes text-background'
              : current
                ? 'border-etat-actif bg-background text-etat-actif-texte'
                : 'bg-background text-muted-foreground',
            glow && 'anim-tache-faite',
          )}
        >
          {done ? <Check className={cn('size-3.5', glow && 'anim-coche')} strokeWidth={3} /> : x.n}
        </span>
        {!last && <span className={cn('-mb-3 w-px flex-1', done ? 'bg-etat-succes/50' : 'bg-border')} />}
      </div>

      <Collapsible
        open={open}
        onOpenChange={toggle}
        className={cn(
          'min-w-0 flex-1 rounded-lg border transition-colors',
          current ? 'border-etat-actif/40 bg-card shadow-sm' : done ? 'border-transparent' : 'bg-card',
        )}
      >
        <CollapsibleTrigger className="flex w-full items-start gap-3 px-3.5 pt-2.5 pb-2 text-left">
          <span className="min-w-0 flex-1">
            <span className={cn('block text-[15px] leading-[22px] font-medium', done && 'text-muted-foreground')}>
              {x.title.charAt(0).toUpperCase() + x.title.slice(1)}
            </span>
          </span>
          <span className="mt-0.5 shrink-0 font-mono text-note tabular-nums text-muted-foreground">
            {x.done}/{x.total}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex flex-col gap-3 px-3.5 pb-3">
            {x.shows && (
              <p className="flex gap-2 text-ui text-muted-foreground">
                <Eye className="mt-[3px] size-3.5 shrink-0" />
                <span>{x.shows}</span>
              </p>
            )}
            {blocked && <p className="text-note text-muted-foreground">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
            {x.files && <p className="font-mono text-note text-muted-foreground">{x.files.replace(/`/g, '')}</p>}
            {x.notes && <Md text={x.notes} className="text-ui text-muted-foreground [&_p]:my-0.5" />}
            {x.steps.length > 0 && (
              <ul className="flex flex-col gap-2">
                {x.steps.map((step, k) => (
                  <StepLine key={k} step={step} />
                ))}
              </ul>
            )}
            {x.builder && <Builder text={x.builder} />}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

/** The plan's subagent is at work: the next part is on its way. */
function Writing(): React.JSX.Element {
  return (
    <p className="flex items-center gap-2 py-2 text-note text-muted-foreground">
      <StateIcon state="active" muted size={12} />
      {t('planView.writing')}
    </p>
  )
}

/** What only the builder needs (files, tests, commands): folded, the person opens it if curious. */
function Builder({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex h-7 items-center gap-1.5 text-note text-muted-foreground hover:text-foreground">
        <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
        {t('planView.builder')}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Md text={text} className="pl-[18px] text-ui text-muted-foreground [&_pre]:my-1.5" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A step, read-only: its box (it pops when ticked), its text; a code block stays code. */
function StepLine({ step }: { step: PlanStep }): React.JSX.Element {
  const text = step.label && step.text ? `**${step.label}** — ${step.text}` : step.label ? `**${step.label}**` : step.text
  return (
    <li className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2.5">
      <span
        role="img"
        aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}
        className={cn(
          'mt-[3px] flex size-4 items-center justify-center rounded-[4px] border transition-colors',
          step.checked ? 'anim-coche border-transparent bg-etat-succes text-background' : 'border-muted-foreground/40',
        )}
        key={step.checked ? 'on' : 'off'}
      >
        {step.checked && <Check className="size-3" strokeWidth={3} />}
      </span>
      <Md text={text} className={cn('text-ui [&_p]:my-0 [&_pre]:my-1.5', step.checked && 'text-muted-foreground line-through decoration-muted-foreground/40')} />
    </li>
  )
}
