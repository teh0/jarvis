import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import remarkGfm from 'remark-gfm'
import { ChevronRight, Eye } from '@/components/design/icons'
import { cn } from 'cn'
import { Segments } from '@/components/design/settings'
import { StateIcon } from '@/components/design/state'
import { PanelHead, RowCell } from '@/components/design/panel'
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
    <div className="flex flex-col">
      {/* The head every panel has (PanelHead): where it stands, one bar, the view. */}
      <PanelHead
        title={done === plan.tasks.length ? t('planView.allDone', { count: plan.tasks.length }) : t('planView.progress', { done, total: plan.tasks.length })}
        action={
          <Segments
            label={t('planView.view')}
            value={mode}
            onChoose={setMode}
            options={[
              { id: 'tasks', name: t('planView.tasks') },
              { id: 'text', name: t('planView.asText') },
            ]}
          />
        }
        parts={[
          { n: done, tone: 'done' },
          { n: plan.tasks.filter((x) => x.state === 'inProgress').length, tone: 'active' },
        ]}
        total={plan.tasks.length}
        meta={current >= 0 ? <span className="truncate">{t('planView.now', { n: plan.tasks[current].n, title: plan.tasks[current].title })}</span> : undefined}
      />

      {mode === 'text' ? (
        <div className="px-4 py-4">{document}</div>
      ) : (
        <>
          <ol className="flex flex-col py-1.5">
            {plan.tasks.map((x, i) => (
              <TaskCard
                key={x.n}
                x={x}
                current={i === current}
                glow={justDone.has(x.n) || x.n === lit}
                open={open[x.n] ?? x.state !== 'done'}
                toggle={() => setOpen((o) => ({ ...o, [x.n]: !(o[x.n] ?? x.state !== 'done') }))}
              />
            ))}
          </ol>
          {writing && <Writing />}

          {plan.brief && (
            <Collapsible asChild open={briefOpen} onOpenChange={setBriefOpen}>
              <section className="mx-4 mt-2 mb-4 border border-white/[0.08]">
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
          {plan.after && <Md text={plan.after} className="px-4 pb-4" />}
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
  // One layer only (Theo, 2026-10-17: « trop de couches qui s'emboîtent »): no card, no boxed
  // number, no path line — a task is a section, its state an icon, its boxes plain lines.
  return (
    // The same row as the Démo's (Theo, 2026-10-21: « uniformiser »): a small square, a quiet number, its title
    // in reading text — the one at work brighter, the done ones grey —, its count on the right.
    <li id={`plan-task-${x.n}`} className={cn('animate-[apparait_.35s_ease-out] scroll-mt-4', current && open && 'bg-white/[0.03]', glow && 'anim-tache-faite')}>
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-accent/40">
          <RowCell state={done ? 'done' : current ? 'active' : 'todo'} className="mt-[8px]" />
          <span className="w-6 shrink-0 pt-px font-mono text-note text-muted-foreground/60 tabular-nums">{x.n}</span>
          <span className={cn('min-w-0 flex-1 text-[14px] leading-[1.6]', done ? 'text-muted-foreground' : current ? 'font-medium text-[var(--texte-fort)]' : 'text-[var(--texte-lecture)]')}>
            {x.title.charAt(0).toUpperCase() + x.title.slice(1)}
          </span>
          <span className="shrink-0 pt-px font-mono text-note tabular-nums text-muted-foreground/70">
            {x.done}/{x.total}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex flex-col gap-3 pr-4 pb-3.5 pl-[58px]">
            {x.shows && (
              <p className="flex gap-2 text-ui text-muted-foreground">
                <Eye className="mt-[3px] size-3.5 shrink-0" />
                <Md text={x.shows} className="plat min-w-0 [&_p]:my-0" />
              </p>
            )}
            {blocked && <p className="text-note text-muted-foreground">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
            {x.files && <p className="font-mono text-note text-muted-foreground">{x.files.replace(/`/g, '')}</p>}
            {x.notes && <Md text={x.notes} className="plat text-ui text-muted-foreground [&_p]:my-0.5" />}
            {x.steps.length > 0 && (
              <ul className="flex flex-col gap-2.5">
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
    <li className="grid grid-cols-[7px_minmax(0,1fr)] gap-x-3">
      <span
        role="img"
        aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')}
        className={cn('mt-[7px] size-[7px] transition-colors', step.checked ? 'anim-coche bg-etat-succes' : 'bg-white/[0.18]')}
        key={step.checked ? 'on' : 'off'}
      />
      <Md text={text} className={cn('plat text-ui [&_p]:my-0 [&_pre]:my-1.5', step.checked && 'text-muted-foreground line-through decoration-muted-foreground/40')} />
    </li>
  )
}
