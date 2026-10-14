import { useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, ChevronRight } from 'lucide-react'
import { cn } from 'cn'
import { StateIcon, type StateName } from '@/components/design/state'
import { RowGroup, Segments } from '@/components/design/settings'
import { parsePlan, type PlanStep, type PlanTask, type PlanTaskState } from '../../shared/planTasks'
import { t } from '../../shared/i18n'

/** A task's state, in the closed vocabulary: pending, half done, done. */
const TASK_STATE: Record<PlanTaskState, { state: StateName; label: string }> = {
  todo: { state: 'pending', label: t('planView.state.todo') },
  inProgress: { state: 'inProgress', label: t('planView.state.inProgress') },
  done: { state: 'done', label: t('planView.state.done') },
}

/** Markdown at the document's typography (`.doc`). */
function Md({ text, className }: { text: string; className?: string }): React.JSX.Element {
  return (
    <div className={cn('doc', className)}>
      <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown>
    </div>
  )
}

/**
 * The Plan tab: the plan's tasks, ticked by `implement` as it goes, so the
 * implementation's progress reads at a glance — on the model of the demo's
 * scenario. Above them, the brief, foldable; « Texte » shows the plan as written.
 * A plan without tasks (a verdict, missing information) stays a document.
 */
export default function PlanView({ text, document }: { text: string; document: React.ReactNode }): React.JSX.Element {
  const plan = parsePlan(text)
  const [mode, setMode] = useState<'tasks' | 'text'>('tasks')
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const [briefOpen, setBriefOpen] = useState<boolean | null>(null)
  if (plan.tasks.length === 0) return <>{document}</>

  const done = plan.tasks.filter((x) => x.state === 'done').length
  const started = plan.tasks.some((x) => x.done > 0)
  // Open by default: the task being worked on; before any box is ticked, every task (the plan is being read).
  const current = plan.tasks.findIndex((x) => x.state !== 'done')
  const isOpen = (x: PlanTask, i: number): boolean => open[i] ?? (x.state !== 'done' && (i === current || !started))
  const showBrief = briefOpen ?? !started

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-8 items-center gap-3">
        <span className="whitespace-nowrap text-ui font-medium">
          {t('planView.tasks')} <span className="text-muted-foreground">·</span>{' '}
          <span className="font-mono tabular-nums">
            {done}/{plan.tasks.length}
          </span>
        </span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted-foreground/15">
          <div
            className="h-full rounded-full bg-foreground/60 transition-[width] duration-500"
            style={{ width: `${(done / plan.tasks.length) * 100}%` }}
          />
        </div>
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
          {plan.brief && (
            <section>
              <button
                onClick={() => setBriefOpen(!showBrief)}
                aria-expanded={showBrief}
                className="flex h-8 w-full items-center gap-2 text-left text-note font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className={cn('size-3.5 text-trait transition-transform', showBrief && 'rotate-90')} />
                {t('planView.brief')}
              </button>
              {showBrief && <Md text={plan.brief} className="pb-2 pl-[22px]" />}
            </section>
          )}

          <RowGroup>
            {plan.tasks.map((x, i) => (
              <TaskRow key={i} x={x} open={isOpen(x, i)} toggle={() => setOpen((o) => ({ ...o, [i]: !isOpen(x, i) }))} />
            ))}
          </RowGroup>

          {plan.after && <Md text={plan.after} />}
        </>
      )}
    </div>
  )
}

/** A task: one 32 px row (state, number, title, its count), which opens on its files and its steps. */
function TaskRow({ x, open, toggle }: { x: PlanTask; open: boolean; toggle: () => void }): React.JSX.Element {
  const s = TASK_STATE[x.state]
  return (
    <div className={cn(open && 'bg-accent/20')}>
      <button
        onClick={toggle}
        aria-expanded={open}
        className="grid h-8 w-full grid-cols-[14px_14px_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 text-left hover:bg-accent/50"
      >
        <ChevronRight className={cn('size-3.5 text-trait transition-transform', open && 'rotate-90')} />
        <span title={s.label} className="flex">
          <StateIcon state={s.state} muted />
        </span>
        <span className={cn('truncate text-ui', x.state === 'done' && 'text-muted-foreground')} title={x.title}>
          <span className="text-muted-foreground">{t('planView.task', { n: x.n })}</span>
          {x.title && <span className="text-muted-foreground"> · </span>}
          {x.title}
        </span>
        <span className="font-mono text-note tabular-nums text-muted-foreground">
          {x.done}/{x.total}
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-2 pb-3 pl-[calc(12px+14px+10px+14px+10px)] pr-3">
          {x.shows && <p className="text-ui">{x.shows}</p>}
          {x.blockedBy && !/^(none|aucune?)\.?$/i.test(x.blockedBy) && (
            <p className="text-note text-muted-foreground">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>
          )}
          {x.files && <p className="font-mono text-note text-muted-foreground">{x.files.replace(/`/g, '')}</p>}
          {x.notes && <Md text={x.notes} className="text-ui text-muted-foreground [&_p]:my-0.5" />}
          {x.steps.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {x.steps.map((step, k) => (
                <StepLine key={k} step={step} />
              ))}
            </ul>
          )}
          {x.builder && <Builder text={x.builder} />}
        </div>
      )}
    </div>
  )
}

/** What only the builder needs (files, tests, commands): folded, the person opens it if curious. */
function Builder({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex h-7 items-center gap-1.5 text-note text-muted-foreground hover:text-foreground"
      >
        <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
        {t('planView.builder')}
      </button>
      {open && <Md text={text} className="pl-[18px] text-ui text-muted-foreground [&_pre]:my-1.5" />}
    </div>
  )
}

/** A step, read-only: its box, its name in bold, its detail (a code block stays code). */
function StepLine({ step }: { step: PlanStep }): React.JSX.Element {
  const text = step.label ? `**${step.label}**${step.text ? ` — ${step.text}` : ''}` : step.text
  return (
    <li className="grid grid-cols-[14px_minmax(0,1fr)] gap-x-2.5">
      <span
        role="img"
        aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}
        className={cn(
          'mt-[4px] flex size-3.5 items-center justify-center rounded-[3px] border',
          step.checked ? 'border-transparent bg-foreground/60 text-background' : 'border-muted-foreground/40',
        )}
      >
        {step.checked && <Check className="size-2.5" strokeWidth={3} />}
      </span>
      <Md text={text} className={cn('text-ui [&_p]:my-0 [&_pre]:my-1.5', step.checked && 'text-muted-foreground')} />
    </li>
  )
}
