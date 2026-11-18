// A setup's column: its workflow's phases, lit from the step its session declared.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Step } from '../../../../shared/flow'
import { stateAt, type FlowState } from '../../../../shared/flowAt'
import { t } from '../../../../shared/i18n'
import { Pressable } from '@/components/ui/pressable'
import { ChevronRight } from '@/components/ui/icons'
import { stillMotion } from '@/components/ui/scene'
import './flowColumn.css'

/** The workflows read once, kept while Jarvis runs: a column drawn again shows its flow at once. */
let known: Step[] | null = null

/** A workflow by its name, read from Jarvis's skills (null until read, or when there is none). */
export function useFlow(name: string): Step | null {
  const [flow, setFlow] = useState<Step | null>(() => known?.find((f) => f.id === name) ?? null)
  useEffect(() => {
    if (!name) return setFlow(null)
    let alive = true
    void window.atelier.workflows().then((w) => {
      known = w?.flows ?? known
      if (alive) setFlow(w?.flows.find((f) => f.id === name) ?? null)
    })
    return () => {
      alive = false
    }
  }, [name])
  return flow
}

/** How long the column holds still once drawn: what was already done is simply there, only what passes after draws itself. */
const SETTLE_MS = 700

/**
 * The phases of the workflow down the left, in the scenes' vocabulary (Theo, 2026-11-18: the whole add-project journey
 * one piece): on the scene's ground, a thin bar of how far the workflow is; each phase a number and its name, its steps
 * hanging on a thread under it. The step at work lit — the strong ink, a soft light behind it, its dot breathing —, a
 * question waiting on it amber, the only colour; a passed step draws its check as it passes; the ones to come quiet,
 * hollow. The column follows the step at work into view. The gates where the person picks the way on aren't drawn: at
 * one, the step before it waits. A step done per item shows its items under it while it runs, and folds into its title
 * and their count once done. A click on a phase folds it.
 */
export function FlowColumn({ flow, at, each, waiting, over = false, passed = [] }: { flow: Step; at: string; each?: { step: string; items: string[]; at: string }; waiting: boolean; over?: boolean; passed?: string[] }): React.JSX.Element {
  // Every phase open with its steps (Theo, 2026-11-03: « afficher par défaut les étapes et les sous-étapes »); a click folds one.
  const [folded, setFolded] = useState<Set<string>>(new Set())
  const toggle = (id: string): void => setFolded((f) => (f.has(id) ? new Set([...f].filter((x) => x !== id)) : new Set([...f, id])))
  const nav = useRef<HTMLElement>(null)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [])
  // The step at work kept in sight as the session moves on.
  useEffect(() => {
    nav.current?.querySelector('[data-now]')?.scrollIntoView({ block: 'nearest', behavior: settled && !stillMotion() ? 'smooth' : 'auto' })
  }, [at])
  const phases = shownPhases(flow, passed)
  // How far the workflow is: its steps passed, against all it will go through here.
  const leaves = phases.flatMap((p) => leavesOf(p, p.id, '').filter((l) => !l.gate && !passed.includes(l.path)))
  const done = over ? leaves.length : leaves.filter((l) => stateAt(flow, l.path, at) === 'done').length
  return (
    <nav ref={nav} aria-label={t('assistant.steps')} data-settled={settled || undefined} className="flow-col flex w-72 shrink-0 flex-col overflow-y-auto border-r border-subtle">
      <header className="flex flex-col gap-2 px-5 pt-5 pb-4">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">{flow.title}</span>
          <span className="font-mono text-xs text-faint tabular-nums">
            {done}/{leaves.length}
          </span>
        </span>
        <span className="flow-bar" aria-hidden>
          <i style={{ transform: `scaleX(${leaves.length ? done / leaves.length : 0})` }} />
        </span>
      </header>
      <ol className="flex flex-col gap-1 px-3 pb-4">
        {phases.map((phase, i) => {
          const state = stateAt(flow, phase.id, at, over)
          const open = !folded.has(phase.id)
          const head = (
            <>
              <PhaseMark n={i + 1} state={state} />
              <span className={cn('min-w-0 flex-1 truncate text-sm', state === 'current' ? 'font-medium text-strong' : state === 'done' ? 'text-muted' : 'text-subtle')}>{phase.title}</span>
              {state === 'current' && waiting && <span className="shrink-0 text-xs text-warning-text">{t('assistant.flow.waiting')}</span>}
              {phase.steps.length > 0 && <ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-faint transition-transform duration-120', open && 'rotate-90')} />}
            </>
          )
          return (
            <li key={phase.id} className="flex flex-col" data-state={state}>
              {phase.steps.length > 0 ? (
                <Pressable onClick={() => toggle(phase.id)} aria-expanded={open} className="flow-phase">
                  {head}
                </Pressable>
              ) : (
                <span className="flow-phase">{head}</span>
              )}
              {open && phase.steps.length > 0 && <StepThread flow={flow} phase={phase} at={at} each={each} waiting={waiting} over={over} passed={passed} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** A phase's mark: its number; the one at work lit; a passed one its check, drawn as it passes. */
function PhaseMark({ n, state }: { n: number; state: FlowState }): React.JSX.Element {
  return (
    <span className="flow-num" data-state={state} aria-label={state === 'done' ? t('assistant.done') : undefined}>
      {state === 'done' ? <Tick /> : n}
    </span>
  )
}

/** A check drawing its stroke (flowColumn.css); whole at once while the column settles, and under reduced motion. */
function Tick(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="flow-tick">
      <path d="M3.5 8.5l3 3L12.5 5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The phases the column shows: one whose every step the session passed (no code to read, nothing to build) is left out. */
export function shownPhases(flow: Step, passed: string[]): Step[] {
  return flow.steps.filter((phase) => !leavesOf(phase, phase.id, '').every((l) => passed.includes(l.path)))
}

/**
 * A phase's steps, the ones with no steps of their own, each under the block it belongs to. A gate — the person choosing
 * the way on (`next` with choices: « does the brief suit you? ») — is flagged: it is no work.
 */
function leavesOf(s: Step, path: string, block: string): { path: string; title: string; block: string; gate: boolean }[] {
  if (s.steps.length === 0) return [{ path, title: s.title, block, gate: s.next.length > 1 }]
  return s.steps.flatMap((c) => leavesOf(c, `${path}/${c.id}`, path.includes('/') ? block || s.title : ''))
}

/** A step's dot: a check once passed, lit at work (amber when a question waits there), hollow to come. */
function StepDot({ state, waiting, small = false }: { state: FlowState; waiting: boolean; small?: boolean }): React.JSX.Element {
  return (
    <span className="flow-dot" data-state={state} data-waiting={(state === 'current' && waiting) || undefined} data-small={small || undefined} aria-hidden>
      {state === 'done' ? <Tick /> : <i />}
    </span>
  )
}

const words = (state: FlowState): string => (state === 'current' ? 'font-medium text-strong' : state === 'done' ? 'text-muted' : 'text-faint')

/** The steps under a phase, on its thread. */
function StepThread({ flow, phase, at, each, waiting, over, passed }: { flow: Step; phase: Step; at: string; each?: { step: string; items: string[]; at: string }; waiting: boolean; over: boolean; passed: string[] }): React.JSX.Element {
  const all = leavesOf(phase, phase.id, '').filter((l) => !passed.includes(l.path))
  const atGate = all.find((l) => l.path === at)?.gate === true
  const leaves = all.filter((l) => !l.gate)
  const before = atGate ? [...all.slice(0, all.findIndex((l) => l.path === at))].reverse().find((l) => !l.gate)?.path : undefined
  return (
    <ul aria-label={phase.title} className="flow-thread">
      {leaves.map((l) => {
        const state: FlowState = over ? 'done' : l.path === before ? 'current' : stateAt(flow, l.path, at)
        const items = each && each.step === l.path ? each.items : []
        return (
          <li key={l.path} className="flow-step" data-state={state} data-now={state === 'current' || undefined}>
            <span className="flow-step-row">
              <StepDot state={state} waiting={waiting} />
              <span className={cn('min-w-0 flex-1 text-sm', words(state))}>
                {l.title}
                {/* Once done, a step done per item keeps only their count. */}
                {items.length > 0 && state !== 'current' && <span className="text-faint"> · {items.length}</span>}
              </span>
            </span>
            {/* While it runs, its items under it, the one at work lit (Theo, 2026-11-03). */}
            {items.length > 0 && state === 'current' && (
              <ul className="flex flex-col gap-1 pt-1 pb-1 pl-6">
                {items.map((item, k) => {
                  const here = items.indexOf(each!.at)
                  const s: FlowState = item === each!.at ? 'current' : here >= 0 && k < here ? 'done' : 'todo'
                  return (
                    <li key={item} className="flex items-center gap-2">
                      <StepDot state={s} waiting={waiting} small />
                      <span className={cn('text-xs', words(s))}>{item}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** The column's place while its workflow isn't known yet: empty, never the chapters of before. */
export function BlankColumn(): React.JSX.Element {
  return <nav aria-hidden className="flow-col w-72 shrink-0 border-r border-subtle" />
}
