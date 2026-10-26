import { createContext, useContext, useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { codeComponents } from '@/components/design/code'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'
import { Segments } from '@/components/design/settings'
import { Dot } from './ChatThread'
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
 * boxes ticking as the builder goes, and what only the builder needs. One mono line on top says where it stands;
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
      <div className="flex h-8 shrink-0 items-center gap-3 px-4">
        <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]">
          {done === plan.tasks.length ? t('planView.allDone', { count: plan.tasks.length }) : t('planView.progress', { done, total: plan.tasks.length })}
        </span>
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
        <div className="px-4 py-2">{document}</div>
      ) : (
        <>
          <ol className="flex flex-col">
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
          </ol>
          {writing && <Writing />}

          {plan.brief && (
            <Collapsible open={briefOpen} onOpenChange={setBriefOpen} className="flex flex-col px-4 pt-2">
              <CollapsibleTrigger className="flex h-7 items-center gap-2 self-start font-mono text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
                <span className="w-2 text-[var(--bureau-ink-faint)]" aria-hidden>{briefOpen ? '−' : '+'}</span>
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
 * A task of the list: its number in mono, its glyph — a check once done, a dot while at work, nothing before —, its
 * title; its count at the right. Opened, under it: what you'll see, its boxes, what only the builder needs.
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
    <li id={`plan-task-${x.n}`} className={cn('animate-[apparait_.35s_ease-out] scroll-mt-4', glow && 'anim-tache-faite')}>
      <Collapsible open={open} onOpenChange={toggle}>
        <CollapsibleTrigger className="bureau-rang flex w-full items-center gap-2.5 px-4 py-1.5 text-left" data-on={current ? '' : undefined}>
          <span className="w-5 shrink-0 font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{x.n}.</span>
          <span className="grid w-3 shrink-0 place-items-center font-mono text-small" aria-hidden>
            {done ? <span className="text-state-success-text">✓</span> : current ? <Dot state="active" /> : null}
          </span>
          <span className={cn('min-w-0 flex-1 text-body', done ? 'text-[var(--bureau-ink-muted)]' : current ? 'font-medium text-[var(--strong-foreground)]' : 'text-[var(--reading-foreground)]')}>
            {x.title.charAt(0).toUpperCase() + x.title.slice(1)}
          </span>
          <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">
            {x.done}/{x.total}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="flex max-w-[70ch] flex-col gap-2 pr-4 pb-3 pl-[56px] text-body">
            {x.shows && <Md text={x.shows} className="plat text-body text-[var(--bureau-ink-muted)] [&_p]:my-0" />}
            {blocked && <p className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('planView.blockedBy', { tasks: x.blockedBy })}</p>}
            {x.files && <p className="font-mono text-small text-[var(--bureau-ink-faint)]">{x.files.replace(/`/g, '')}</p>}
            {x.notes && <Md text={x.notes} className="plat text-body text-[var(--bureau-ink-muted)] [&_p]:my-0.5" />}
            {x.steps.length > 0 && (
              <ul className="flex flex-col gap-1">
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
    <p className="flex h-7 items-center gap-2 px-4 font-mono text-small text-[var(--bureau-ink-muted)]">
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
      <CollapsibleTrigger className="flex h-6 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
        <span className="w-2 text-[var(--bureau-ink-faint)]" aria-hidden>{open ? '−' : '+'}</span>
        {t('planView.builder')}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Md text={text} className="border-l border-[var(--bureau-filet)] pl-3 text-body text-[var(--bureau-ink-muted)] [&_pre]:my-1.5" />
      </CollapsibleContent>
    </Collapsible>
  )
}

/** A step, read-only: its glyph — a check once ticked, a dot before —, its text; a code block stays code. */
function StepLine({ step }: { step: PlanStep }): React.JSX.Element {
  const text = step.label && step.text ? `**${step.label}** — ${step.text}` : step.label ? `**${step.label}**` : step.text
  return (
    <li className="grid grid-cols-[12px_minmax(0,1fr)] gap-x-2.5">
      <span role="img" aria-label={step.checked ? t('planView.state.done') : t('planView.state.todo')} className={cn('mt-[3px] font-mono text-small leading-none', step.checked ? 'text-state-success-text' : 'text-[var(--bureau-ink-faint)]', step.checked && 'anim-coche')} key={step.checked ? 'on' : 'off'}>
        {step.checked ? '✓' : '·'}
      </span>
      <Md text={text} className={cn('plat text-body text-[var(--reading-foreground)] [&_p]:my-0 [&_pre]:my-1.5', step.checked && 'text-[var(--bureau-ink-muted)] line-through decoration-[var(--bureau-ink-faint)]')} />
    </li>
  )
}
