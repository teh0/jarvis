import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { changedStages, freshlyDone, isOpen, railTarget, stageCount, statesOf, totalCount, type Mark, type TimelineLeaf, type TimelineStage } from '../../../../shared/stepTimeline'
import { ChevronRight, Person } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { stillMotion } from '@/components/ui/scene'
import '@/components/ui/shimmer.css'
import './step-timeline.css'

/** How long the timeline holds still once drawn: what was already done is simply there, only what passes after moves. */
const SETTLE_MS = 700

export type StepTimelineProps = {
  stages: TimelineStage[]
  /** what the list is, for a screen reader */
  label: string
  /** the head's title, with how far and its bar; none without it */
  title?: React.ReactNode
  /** steps described rather than run (a workflow read in the settings): all open, no progress, the rail plain */
  map?: boolean
  /** a question waits at the step at work: its card amber, « t'attend » on its stage */
  waiting?: boolean
  /** one line of what Jarvis does right now on the step at work */
  now?: string
  /** a step picked: its card, in the place of the step at work's */
  selected?: string | null
  /** a step clicked: its id, '' when its card is clicked again (none picked) */
  onSelect?: (id: string) => void
  /** what a step's card shows under its title (who does it, its detail) */
  detail?: (id: string) => React.ReactNode
  /** what an open stage shows above its steps (a task's sentence, its notes) */
  body?: (stage: TimelineStage) => React.ReactNode
  /** how a title reads (a plan's Markdown); as written without it */
  text?: (s: string) => React.ReactNode
  /** a stage asked for: opened, scrolled to, lit once — each time `at` changes */
  reveal?: { id: string; at: number } | null
  /** keep the step at work in sight as it moves on */
  follow?: boolean
  className?: string
}

/**
 * One step timeline for every place that shows steps (Theo, 2026-11-18: « on peut faire mieux en termes d'affichage de
 * la timeline d'étapes »): the stages down one rail, solid and lit up to where we are, dotted after, its light sliding
 * down as a step ends. A finished stage folds into one line with its check and its count, a click reopens it; the one at
 * work open; those to come quiet and folded. The step at work is a small card: its items as chips, one line of what I
 * do, amber only when a question waits there. A person's step has its small person mark. The flow declares, this draws.
 */
export function StepTimeline({ stages, label, title, map = false, waiting = false, now, selected = null, onSelect, detail, body, text = (s) => s, reveal, follow = false, className }: StepTimelineProps): React.JSX.Element {
  const [toggled, setToggled] = useState<Map<string, boolean>>(new Map())
  const [settled, setSettled] = useState(false)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [lit, setLit] = useState<string | null>(null)
  const before = useRef(statesOf(stages))
  const list = useRef<HTMLOListElement>(null)
  const rail = useRef<HTMLSpanElement>(null)
  const open = (s: TimelineStage): boolean => isOpen(s, toggled, map)
  const target = map ? 'start' : railTarget(stages, open)
  const shape = stages.map((s) => `${s.id}:${s.state}:${open(s) ? 1 : 0}`).join(' ')

  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [])
  // What just finished draws its check; a stage whose state changed forgets the fold set on it.
  useEffect(() => {
    const done = freshlyDone(before.current, stages)
    const changed = changedStages(before.current, stages)
    before.current = statesOf(stages)
    if (changed.length) setToggled((m) => new Map([...m].filter(([id]) => !changed.includes(id))))
    if (done.size === 0) return
    setFresh(done)
    const timer = setTimeout(() => setFresh(new Set()), 1200)
    return () => clearTimeout(timer)
  }, [stages.map((s) => `${s.id}:${s.state}:${s.steps.map((l) => l.state).join('')}`).join(' ')])
  // A stage asked for: opened, scrolled to, lit a moment.
  useEffect(() => {
    if (!reveal) return
    setToggled((m) => new Map(m).set(reveal.id, true))
    setLit(reveal.id)
    const scroll = setTimeout(() => list.current?.querySelector(`[data-stage="${CSS.escape(reveal.id)}"]`)?.scrollIntoView({ block: 'start', behavior: stillMotion() ? 'auto' : 'smooth' }), 120)
    const off = setTimeout(() => setLit(null), 1600)
    return () => {
      clearTimeout(scroll)
      clearTimeout(off)
    }
  }, [reveal?.at])
  useEffect(() => {
    if (follow) list.current?.querySelector('[data-now]')?.scrollIntoView({ block: 'nearest', behavior: settled && !stillMotion() ? 'smooth' : 'auto' })
  }, [target])
  // The rail: from the first mark to the last, its light down to the step at work. Measured, never guessed.
  useLayoutEffect(() => {
    const ol = list.current
    const line = rail.current
    if (!ol || !line) return
    const draw = (): void => {
      const box = ol.getBoundingClientRect()
      const centre = (el: Element): number => {
        const r = el.getBoundingClientRect()
        return r.top - box.top + r.height / 2
      }
      const marks = [...ol.querySelectorAll('[data-rail]')].map(centre)
      if (marks.length === 0) return
      const top = Math.min(...marks)
      const bottom = Math.max(...marks)
      const at = ol.querySelector(`[data-rail="${CSS.escape(target)}"]`)
      const reach = target === 'end' ? bottom : target === 'start' || !at ? top : centre(at)
      line.style.top = `${top}px`
      line.style.height = `${Math.max(bottom - top, 0)}px`
      line.style.setProperty('--fill', String(bottom > top ? (reach - top) / (bottom - top) : 0))
    }
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(ol)
    return () => watch.disconnect()
  }, [target, shape])

  const all = totalCount(stages)
  return (
    <nav aria-label={label} data-settled={settled || undefined} data-map={map || undefined} className={cn('step-tl', className)}>
      {title && (
        <header className="flex flex-col gap-2 pb-3">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-strong">{title}</span>
            {!map && (
              <span className="font-mono text-xs text-faint tabular-nums">
                {all.done}/{all.total}
              </span>
            )}
          </span>
          {!map && (
            <span className="step-tl-bar" aria-hidden>
              <i style={{ transform: `scaleX(${all.total ? all.done / all.total : 0})` }} />
            </span>
          )}
        </header>
      )}
      <ol ref={list} className="step-tl-stages">
        <span ref={rail} className="step-tl-rail" aria-hidden>
          <i />
        </span>
        {stages.map((stage) => (
          <StageRow
            key={stage.id}
            stage={stage}
            open={open(stage)}
            onToggle={() => setToggled((m) => new Map(m).set(stage.id, !open(stage)))}
            map={map}
            waiting={waiting}
            now={now}
            selected={selected}
            onSelect={onSelect}
            detail={detail}
            body={body}
            text={text}
            fresh={fresh}
            lit={lit === stage.id}
          />
        ))}
      </ol>
    </nav>
  )
}

type Shared = Pick<StepTimelineProps, 'map' | 'waiting' | 'now' | 'selected' | 'onSelect' | 'detail' | 'body'> & { text: (s: string) => React.ReactNode; fresh: Set<string> }

/** A stage: its head on the rail — its mark, its name, its count —, then, open, its steps hanging beside the rail. */
function StageRow({ stage, open, onToggle, lit, ...shared }: Shared & { stage: TimelineStage; open: boolean; onToggle: () => void; lit: boolean }): React.JSX.Element {
  const { map, waiting, selected, onSelect, text, fresh } = shared
  const own = stage.steps.length === 0
  const count = stageCount(stage)
  const asks = !map && !!waiting && stage.state === 'current'
  // A stage without steps is a step itself: its card under its head when it is at work or picked.
  const carded = own && (selected === stage.id || (!map && selected === null && stage.state === 'current'))
  const head = (
    <>
      <StageMark id={stage.id} state={map ? 'todo' : stage.state} waiting={asks} fresh={fresh.has(stage.id)} />
      <span className={cn('min-w-0 flex-1 truncate text-sm', tone(map ? 'todo' : stage.state, map, true), stage.state === 'current' && !map && 'font-medium')}>{text(stage.title)}</span>
      {stage.human && <HumanMark />}
      {asks && <span className="shrink-0 text-xs text-warning-text">{t('stepTimeline.waiting')}</span>}
      {!own && (
        <span className="shrink-0 font-mono text-xs text-faint tabular-nums">{map ? t('stepTimeline.steps', { count: count.total }) : `${count.done}/${count.total}`}</span>
      )}
      {own && stage.fact && <span className="shrink-0 truncate font-mono text-xs text-faint">{stage.fact}</span>}
      {!own && <ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-faint transition-transform duration-120', open && 'rotate-90')} />}
    </>
  )
  const pressable = !own || onSelect
  return (
    <li data-stage={stage.id} data-state={stage.state} data-lit={lit || undefined} data-now={(!map && stage.state === 'current' && (own || !open)) || undefined} className="step-tl-stage">
      {pressable ? (
        <Pressable onClick={own ? () => onSelect?.(selected === stage.id ? '' : stage.id) : onToggle} aria-expanded={own ? undefined : open} aria-current={stage.state === 'current' && !map ? 'step' : undefined} className="step-tl-head">
          {head}
        </Pressable>
      ) : (
        <span className="step-tl-head" aria-current={stage.state === 'current' && !map ? 'step' : undefined}>
          {head}
        </span>
      )}
      {carded && <StepCard leaf={stage} bare {...shared} />}
      {open && !own && (
        <div className="step-tl-body">
          {shared.body?.(stage)}
          <ul aria-label={stage.title} className="flex flex-col">
            {stage.steps.map((leaf, k) => (
              <Leaf key={leaf.id} leaf={leaf} groupStart={!!leaf.group && leaf.group !== stage.steps[k - 1]?.group} {...shared} />
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

/** A step under its stage: a plain line, or its card when it is at work or picked. */
function Leaf({ leaf, groupStart, ...shared }: Shared & { leaf: TimelineLeaf; groupStart: boolean }): React.JSX.Element {
  const { map, selected, onSelect, text, fresh } = shared
  const carded = selected === leaf.id || (!map && selected === null && leaf.state === 'current')
  const state = map ? 'todo' : leaf.state
  const line = (
    <>
      <LeafMark id={leaf.id} state={state} fresh={fresh.has(leaf.id)} />
      <span className={cn('min-w-0 flex-1 text-sm', tone(state, map))}>
        {text(leaf.title)}
        {/* Once off its card, a step done per item keeps only their count. */}
        {leaf.items && leaf.items.length > 0 && <span className="text-faint"> · {leaf.items.length}</span>}
      </span>
      {leaf.human && <HumanMark />}
      {leaf.fact && <span className="shrink-0 truncate font-mono text-xs text-faint">{leaf.fact}</span>}
    </>
  )
  return (
    <>
      {groupStart && <li className="step-tl-group text-xs text-faint">{leaf.group}</li>}
      {carded ? (
        <StepCard leaf={leaf} {...shared} />
      ) : (
        <li data-state={state} className="step-tl-leaf">
          {onSelect ? (
            <Pressable onClick={() => onSelect(leaf.id)} className="step-tl-line">
              {line}
            </Pressable>
          ) : (
            <span className="step-tl-line">{line}</span>
          )}
        </li>
      )}
    </>
  )
}

/** What a card shows of a step — or of a stage without steps, a step itself. */
type CardStep = Omit<TimelineLeaf, 'group'>

/**
 * The step at work (or picked) as a small card: its mark and name, its items as chips (✓ done, ◌ at work, ○ to come),
 * one line of what I do right now, what the host adds under it; amber only when a question waits there. `bare`: a
 * stage's own card, under its head — no title again.
 */
function StepCard({ leaf, bare = false, map, waiting, now, selected, onSelect, detail, text, fresh }: Shared & { leaf: CardStep; bare?: boolean }): React.JSX.Element {
  const working = !map && leaf.state === 'current'
  const asks = working && !!waiting
  const more = detail?.(leaf.id)
  const Tag = bare ? 'div' : 'li'
  return (
    <Tag data-now={(working && !bare) || undefined} data-waiting={asks || undefined} data-state={leaf.state} className={cn('step-tl-card', bare && 'step-tl-card-bare')}>
      {!bare &&
        (onSelect ? (
          <Pressable onClick={() => onSelect(selected === leaf.id ? '' : leaf.id)} aria-expanded className="step-tl-line">
            <CardTitle leaf={leaf} map={map} asks={asks} text={text} fresh={fresh} />
          </Pressable>
        ) : (
          <span className="step-tl-line">
            <CardTitle leaf={leaf} map={map} asks={asks} text={text} fresh={fresh} />
          </span>
        ))}
      {leaf.items && leaf.items.length > 0 && (
        <ul aria-label={leaf.title} className="flex flex-wrap gap-1.5">
          {leaf.items.map((item) => (
            <li key={item.label} data-state={item.state} className="step-tl-chip">
              <ChipMark state={item.state} />
              <span className="truncate">{item.label}</span>
            </li>
          ))}
        </ul>
      )}
      {working && now && <p className="shimmer-text truncate text-xs">{now}</p>}
      {more && <div className="min-w-0">{more}</div>}
    </Tag>
  )
}

function CardTitle({ leaf, map, asks, text, fresh }: { leaf: CardStep; map?: boolean; asks: boolean; text: (s: string) => React.ReactNode; fresh: Set<string> }): React.JSX.Element {
  const state = map ? 'todo' : leaf.state
  return (
    <>
      <LeafMark id={leaf.id} state={state} waiting={asks} fresh={fresh.has(leaf.id)} />
      <span className={cn('min-w-0 flex-1 text-sm', state === 'current' ? 'font-medium text-strong' : tone(state, map))}>{text(leaf.title)}</span>
      {leaf.human && <HumanMark />}
      {leaf.fact && <span className="shrink-0 truncate font-mono text-xs text-faint">{leaf.fact}</span>}
    </>
  )
}

/** The words' ink by state: at work strong, done grey, a step to come pale (a stage to come grey); a described step in the reading ink. */
const tone = (state: Mark, map?: boolean, stage = false): string => (map ? 'text-default' : state === 'current' ? 'text-strong' : state === 'done' || stage ? 'text-muted' : 'text-faint')

/** A person does this step: a small person, its word for a screen reader. */
function HumanMark(): React.JSX.Element {
  return <Person className="size-3.5 shrink-0 text-muted" role="img" aria-label={t('stepTimeline.human')} />
}

/** A stage's mark on the rail: a check once done, lit at work (amber when a question waits), hollow to come. */
function StageMark({ id, state, waiting, fresh }: { id: string; state: Mark; waiting: boolean; fresh: boolean }): React.JSX.Element {
  return (
    <span data-rail={id} data-state={state} data-waiting={waiting || undefined} data-fresh={fresh || undefined} className="step-tl-mark" role="img" aria-label={t(`stepTimeline.state.${state}`)}>
      {state === 'done' ? <Tick /> : <i />}
    </span>
  )
}

/** A step's mark, beside the rail. */
function LeafMark({ id, state, waiting = false, fresh }: { id: string; state: Mark; waiting?: boolean; fresh: boolean }): React.JSX.Element {
  return (
    <span data-rail={id} data-state={state} data-waiting={waiting || undefined} data-fresh={fresh || undefined} className="step-tl-dot" role="img" aria-label={t(`stepTimeline.state.${state}`)}>
      {state === 'done' ? <Tick /> : <i />}
    </span>
  )
}

/** An item's mark on its chip: a check done, a dashed ring turning at work, a hollow ring to come. */
function ChipMark({ state }: { state: Mark }): React.JSX.Element {
  return (
    <span data-state={state} className="step-tl-chip-mark" role="img" aria-label={t(`stepTimeline.state.${state}`)}>
      {state === 'done' ? <Tick /> : <i />}
    </span>
  )
}

/** A check drawing its stroke when its step has just ended (step-timeline.css); whole otherwise. */
function Tick(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="step-tl-tick">
      <path d="M3.5 8.5l3 3L12.5 5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
