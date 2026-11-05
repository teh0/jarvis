// A setup's column: its workflow's phases, lit from the step its session declared.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Step } from '../../../../shared/flow'
import { stateAt, titlesUnder, type FlowState } from '../../../../shared/flowAt'
import { t } from '../../../../shared/i18n'
import { CheckBox, type CheckState } from '@/components/ui/check-list'
import { Timeline, TimelineStep, TreeBranch, TreeLeaf } from '@/components/ui/timeline'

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

/**
 * The phases of the workflow down the left, on the kit's timeline — the mission plan's own (Theo, 2026-11-03: « est-ce
 * qu'on n'a pas déjà un composant de timeline dans le kit ? »): each phase a numbered stage, checked once done, the one
 * at work lit; under it, its steps hang on a branch, each with its box — ticked, at work, waiting on the person (amber),
 * or to come. The gates where the person picks the way on aren't drawn: at one, the step before it waits. A step done
 * per item shows its items under it while it runs, and folds into its title and their count once done. A click on a
 * phase folds it.
 */
export function FlowColumn({ flow, at, each, waiting, over = false, passed = [] }: { flow: Step; at: string; each?: { step: string; items: string[]; at: string }; waiting: boolean; over?: boolean; passed?: string[] }): React.JSX.Element {
  // Every phase open with its steps (Theo, 2026-11-03: « afficher par défaut les étapes et les sous-étapes »); a click folds one.
  const [folded, setFolded] = useState<Set<string>>(new Set())
  const toggle = (id: string): void => setFolded((f) => (f.has(id) ? new Set([...f].filter((x) => x !== id)) : new Set([...f, id])))
  return (
    <nav aria-label={t('assistant.steps')} className="flex w-72 shrink-0 flex-col overflow-y-auto border-r border-subtle bg-base-low pt-3 pb-user-bar-clear">
      <Timeline label={flow.title} className="px-3">
        {shownPhases(flow, passed).map((phase, i) => {
          const state = stateAt(flow, phase.id, at, over)
          const open = !folded.has(phase.id)
          return (
            <TimelineStep
              key={phase.id}
              n={i + 1}
              state={state}
              title={phase.title}
              summary={
                state === 'current' && waiting ? <span className="text-warning-text">{t('assistant.flow.waiting')}</span> : state === 'current' && !open ? titlesUnder(flow, at).join(' · ') : undefined
              }
              open={open}
              onToggle={phase.steps.length > 0 ? () => toggle(phase.id) : undefined}
            >
              {phase.steps.length > 0 && <StepBranch flow={flow} phase={phase} at={at} each={each} waiting={waiting} over={over} passed={passed} />}
            </TimelineStep>
          )
        })}
      </Timeline>
    </nav>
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

/** A step's box: ticked, at work, waiting on the person, or to come. */
const box = (state: FlowState, waiting: boolean): CheckState => (state === 'done' ? 'done' : state === 'current' ? (waiting ? 'blocked' : 'running') : 'todo')
const words = (state: FlowState): string => (state === 'current' ? 'font-medium text-default' : state === 'done' ? 'text-muted' : 'text-subtle')

/** The steps under a phase, on its branch. */
function StepBranch({ flow, phase, at, each, waiting, over, passed }: { flow: Step; phase: Step; at: string; each?: { step: string; items: string[]; at: string }; waiting: boolean; over: boolean; passed: string[] }): React.JSX.Element {
  const all = leavesOf(phase, phase.id, '').filter((l) => !passed.includes(l.path))
  const atGate = all.find((l) => l.path === at)?.gate === true
  const leaves = all.filter((l) => !l.gate)
  const before = atGate ? [...all.slice(0, all.findIndex((l) => l.path === at))].reverse().find((l) => !l.gate)?.path : undefined
  return (
    <TreeBranch label={phase.title}>
      {leaves.map((l) => {
        const state: FlowState = over ? 'done' : l.path === before ? 'current' : stateAt(flow, l.path, at)
        const items = each && each.step === l.path ? each.items : []
        return (
          <TreeLeaf key={l.path} done={state === 'done'} mark={<CheckBox state={box(state, waiting)} />}>
            <span className={cn('text-sm', words(state))}>
              {l.title}
              {/* Once done, a step done per item keeps only their count. */}
              {items.length > 0 && state !== 'current' && <span className="text-faint"> · {items.length}</span>}
            </span>
            {/* While it runs, its items under it, the one at work lit (Theo, 2026-11-03). */}
            {items.length > 0 && state === 'current' && (
              <ul className="flex flex-col gap-1 pt-1.5 pb-0.5">
                {items.map((item, k) => {
                  const here = items.indexOf(each!.at)
                  const s: FlowState = item === each!.at ? 'current' : here >= 0 && k < here ? 'done' : 'todo'
                  return (
                    <li key={item} className="flex items-center gap-inline">
                      <CheckBox size={12} state={box(s, waiting)} />
                      <span className={cn('text-xs', words(s))}>{item}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </TreeLeaf>
        )
      })}
    </TreeBranch>
  )
}

/** The column's place while its workflow isn't known yet: empty, never the chapters of before. */
export function BlankColumn(): React.JSX.Element {
  return <nav aria-hidden className="w-72 shrink-0 border-r border-subtle bg-base-low" />
}
