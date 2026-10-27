import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { PlainTabs } from '@/components/design/plainTabs'
import { ChevronRight } from '@/components/design/icons'
import { Dot } from './ChatThread'
import { CheckBox, CheckList, CheckRow } from '@/components/design/checkList'
import { parsePlan, type PlanStep, type PlanTask, type PlanTaskState } from '../../shared/planTasks'
import { t } from '../../shared/i18n'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/** A task to show when the plan opens (a click on its landing, on a ticket's page): scrolled to, opened, lit once. */
export const PlanFocus = createContext<{ n: number; at: number } | null>(null)

/** Markdown at the document's typography (`.doc`). */
function Md({ text, className }: { text: string; className?: string }): React.JSX.Element {
  return (
    <div className={cn('doc', className)}>
      <Markdown remarkPlugins={[remarkGfm]} components={codeComponents}>{text}</Markdown>
    </div>
  )
}

/**
 * The Plan tab (langage.md, « Jarvis OS »): the tasks as a numbered plain list — the one at work in the strong ink,
 * a done one grey with a check glyph, the rest in the reading ink —, each opening on a click on what it shows, its
 * boxes ticking as the builder goes, and what only the builder needs. One grey line on top says where it stands;
 * « Texte » shows the plan as written. A plan without tasks (a verdict, missing information) stays a document.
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
  const focus = useContext(PlanFocus)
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
  // The task asked for: the list, opened on it, scrolled to it, lit a moment — each time it's asked (`at`), the same
  // task again included.
  const [lit, setLit] = useState<number | null>(null)
  useEffect(() => {
    if (!focus) return
    setMode('tasks')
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
      <>
        {document}
        {writing && <Writing />}
      </>
    )

  const done = plan.tasks.filter((x) => x.state === 'done').length
  const current = plan.tasks.findIndex((x) => x.state !== 'done')

  return (
    <div className="flex flex-col py-1">
      <div className="flex h-10 shrink-0 items-center gap-3 px-4">
        <span className="min-w-0 flex-1 truncate text-small text-[var(--shell-card-meta)]">
          {done === plan.tasks.length ? t('planView.allDone', { count: plan.tasks.length }) : t('planView.progress', { done, total: plan.tasks.length })}
        </span>
        <PlainTabs
          label={t('planView.view')}
          current={mode}
          onPick={setMode}
          tabs={[
            { id: 'tasks', name: t('planView.tasks') },
            { id: 'text', name: t('planView.asText') },
          ]}
        />
      </div>

      {mode === 'text' ? (
        <div className="px-4 py-2">{document}</div>
      ) : (
        <>
          <CheckList className="mx-1">
            {plan.tasks.map((x, i) => (
              <TaskRow
                key={x.n}
                x={x}
                current={i === current}
                glow={justDone.has(x.n) || x.n === lit}
                open={open[x.n] ?? i === current}
                toggle={() => setOpen((o) => ({ ...o, [x.n]: !(o[x.n] ?? i === current) }))}
              />
            ))}
          </CheckList>
          {writing && <Writing />}

          {plan.brief && (
            <Collapsible open={briefOpen} onOpenChange={setBriefOpen} className="flex flex-col px-4 pt-2">
              <CollapsibleTrigger className="flex h-7 items-center gap-1.5 self-start text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
                <ChevronRight className={cn('size-3.5 transition-transform duration-120', briefOpen && 'rotate-90')} aria-hidden />
                {t('planView.brief')}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Md text={plan.brief} className="max-w-[70ch] pb-3" />
              </CollapsibleContent>
            </Collapsible>
          )}
          {plan.after && <Md text={plan.after} className="max-w-[70ch] px-4 pb-4" />}
        </>
      )}
    </div>
  )
}

/**
 * A task of the list, as every list of a ticket (`CheckRow`, Theo, 2026-10-26: « une case cochée ferait l'affaire »):
 * its box — ticked once done, a blue square at work, hollow before —, its title, its steps' count in mono at the right.
 * Opened, under it: what you'll see, its steps as smaller boxes, what only the builder needs.
 */
function TaskRow({
  x,
  current,
  glow,
  open,
  toggle,
}: {
  x: PlanTask
  current: boolean
  glow: boolean
  open: boolean
  toggle: () => void
}): React.JSX.Element {
  const done = x.state === 'done'
  const blocked = x.blockedBy && !/^(none|aucune?|rien)\.?$/i.test(x.blockedBy.trim())
  return (
    <CheckRow
      id={`plan-task-${x.n}`}
      className={cn('animate-[apparait_.35s_ease-out] scroll-mt-4', glow && 'anim-tache-faite')}
      state={done ? 'done' : current ? 'running' : 'todo'}
      fact={`${x.done}/${x.total}`}
      open={open}
      onToggle={toggle}
      detail={
        <>
          {x.shows && <Md text={x.shows} className="plat text-body text-[var(--bureau-ink-muted)] [&_p]:my-0" />}
          {blocked && <p className="text-small text-[var(--shell-card-meta)]">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
          {x.files && <p className="font-mono text-small text-[var(--shell-card-meta)]">{x.files.replace(/`/g, '')}</p>}
          {x.notes && <Md text={x.notes} className="plat text-body text-[var(--bureau-ink-muted)] [&_p]:my-0.5" />}
          {x.steps.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {x.steps.map((step, k) => (
                <StepLine key={k} step={step} />
              ))}
            </ul>
          )}
          {x.builder && <Builder text={x.builder} />}
        </>
      }
    >
      {x.title.charAt(0).toUpperCase() + x.title.slice(1)}
    </CheckRow>
  )
}

/** The plan's subagent is at work: the next part is on its way. */
function Writing(): React.JSX.Element {
  return (
    <p className="flex h-7 items-center gap-2 px-4 text-small text-[var(--shell-card-meta)]">
      <Dot state="active" className="animate-pulse motion-reduce:animate-none" />
      {t('planView.writing')}
    </p>
  )
}

/** What only the builder needs (files, tests, commands): folded, the person opens it if curious. */
function Builder({ text }: { text: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex h-6 items-center gap-1.5 text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
        <ChevronRight className={cn('size-3.5 transition-transform duration-120', open && 'rotate-90')} aria-hidden />
        {t('planView.builder')}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Md text={text} className="mt-1 rounded-control bg-shell-side px-3 py-2 text-body text-[var(--shell-card-meta)] [&_pre]:my-1.5" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A step, read-only: a smaller box — ticked once done —, its text; a code block stays code. */
function StepLine({ step }: { step: PlanStep }): React.JSX.Element {
  const text = step.label && step.text ? `**${step.label}** — ${step.text}` : step.label ? `**${step.label}**` : step.text
  return (
    <li className="grid grid-cols-[12px_minmax(0,1fr)] gap-x-2.5" aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}>
      <CheckBox state={step.checked ? 'done' : 'todo'} size={12} className={cn('mt-[3px]', step.checked && 'anim-coche')} />
      <Md text={text} className={cn('plat text-body text-[var(--reading-foreground)] [&_p]:my-0 [&_pre]:my-1.5', step.checked && 'text-[var(--bureau-ink-muted)]')} />
    </li>
  )
}
