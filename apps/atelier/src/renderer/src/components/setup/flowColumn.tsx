// A setup's column: its workflow's phases, lit from the step its session declared.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Step } from '../../../../shared/flow'
import { stateAt, titlesUnder } from '../../../../shared/flowAt'
import { t } from '../../../../shared/i18n'
import { FlagFill, PackageFill, PlayCircleFill } from '@/components/ui/icons'
import { PipelineDisc, type PipelineState } from '@/components/ui/pipeline'
import { Pressable } from '@/components/ui/pressable'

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
 * The phases of the workflow down the left, as one timeline (Theo, 2026-11-03: « une seule ligne continue, un rond plus
 * gros pour la partie principale »): one line from top to bottom, each phase on it as the pipeline's large disc — lit at
 * work, amber while a question waits, checked once done —, and under every phase (one clicked folds) its steps as
 * small dots on the same line, their names aligned with the phases'; the gates where the person picks the way on
 * aren't drawn — at one, the step before it waits —; a step done per item lists its items under it.
 */
export function FlowColumn({ flow, at, each, waiting }: { flow: Step; at: string; each?: { items: string[]; at: string }; waiting: boolean }): React.JSX.Element {
  // Every phase open with its steps (Theo, 2026-11-03: « afficher par défaut les étapes et les sous-étapes »); a click folds one.
  const [folded, setFolded] = useState<Set<string>>(new Set())
  const toggle = (id: string): void => setFolded((f) => (f.has(id) ? new Set([...f].filter((x) => x !== id)) : new Set([...f, id])))
  return (
    <nav aria-label={t('assistant.steps')} className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-subtle bg-base-low px-2 py-3">
      <ol aria-label={flow.title} className="relative flex flex-col">
        {/* The one line, through every disc and dot. */}
        <span aria-hidden className="absolute top-5 bottom-5 left-7 w-0.5 -translate-x-1/2 rounded-full bg-text-strong/12" />
        {flow.steps.map((phase) => {
          const state = stateAt(flow, phase.id, at)
          const look: PipelineState = state === 'done' ? 'done' : state === 'current' ? (waiting ? 'waiting' : 'running') : 'todo'
          const shown = !folded.has(phase.id) && phase.steps.length > 0
          return (
            <li key={phase.id} className="relative flex flex-col">
              <Pressable
                onClick={() => toggle(phase.id)}
                aria-expanded={phase.steps.length > 0 ? shown : undefined}
                className="flex min-w-0 items-center gap-3 rounded-card px-2 py-1.5 text-left transition-colors duration-120 hover:bg-hover"
              >
                <PipelineDisc state={look} icon={phase.steps.length > 0 ? PackageFill : phase.by === 'jarvis' ? FlagFill : PlayCircleFill} />
                <span className="flex min-w-0 flex-col">
                  <span className={cn('text-sm font-medium', look === 'todo' ? 'text-muted' : 'text-default')}>{phase.title}</span>
                  {state === 'current' && !shown && (
                    <span className={cn('truncate text-xs font-medium', waiting ? 'text-warning-text' : 'text-phase-release')}>
                      {titlesUnder(flow, at).join(' · ') || t(waiting ? 'assistant.flow.waiting' : 'assistant.flow.running')}
                    </span>
                  )}
                </span>
              </Pressable>
              {shown && <StepTimeline flow={flow} phase={phase} at={at} each={each} waiting={waiting} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * A phase's steps, the ones with no steps of their own, each under the block it belongs to. A gate — the person choosing
 * the way on (`next` with choices: « does the brief suit you? ») — is flagged: it is no work.
 */
function leavesOf(s: Step, path: string, block: string): { path: string; title: string; block: string; gate: boolean }[] {
  if (s.steps.length === 0) return [{ path, title: s.title, block, gate: s.next.length > 1 }]
  return s.steps.flatMap((c) => leavesOf(c, `${path}/${c.id}`, path.includes('/') ? block || s.title : ''))
}

/** A small dot on the line, centred under the phases' discs: done, at work (amber while it waits), or to come. */
function Dot({ state, waiting, small = false }: { state: string; waiting: boolean; small?: boolean }): React.JSX.Element {
  return (
    <span className="grid w-10 shrink-0 place-items-center" aria-hidden>
      <span
        className={cn(
          'rounded-full ring-4 ring-bg-base-low',
          small ? 'size-1.5' : 'size-2.5',
          state === 'done' ? 'bg-success' : state === 'current' ? (waiting ? 'bg-warning' : 'bg-accent') : small ? 'bg-text-faint/60' : 'border border-normal bg-base-low',
        )}
      />
    </span>
  )
}

/** The steps under a phase, on the phases' own line. */
function StepTimeline({ flow, phase, at, each, waiting }: { flow: Step; phase: Step; at: string; each?: { items: string[]; at: string }; waiting: boolean }): React.JSX.Element {
  const all = leavesOf(phase, phase.id, '')
  const atGate = all.find((l) => l.path === at)?.gate === true
  const leaves = all.filter((l) => !l.gate)
  const before = atGate ? [...all.slice(0, all.findIndex((l) => l.path === at))].reverse().find((l) => !l.gate)?.path : undefined
  return (
    <ol className="flex flex-col py-1">
      {leaves.map((l, k) => {
        const state = l.path === before ? 'current' : stateAt(flow, l.path, at)
        const head = l.block && l.block !== leaves[k - 1]?.block
        return (
          <li key={l.path} className="flex flex-col">
            {head && <span className="pt-1.5 pb-0.5 pl-15 text-xs font-medium text-muted">{l.block}</span>}
            <span className="flex min-h-7 items-center gap-3 px-2">
              <Dot state={state} waiting={waiting} />
              <span className={cn('min-w-0 truncate text-xs', state === 'current' ? 'font-medium text-default' : state === 'done' ? 'text-subtle' : 'text-faint')}>{l.title}</span>
            </span>
            {state === 'current' && l.path === at && each && each.items.length > 0 && (
              <ol className="flex flex-col">
                {each.items.map((item, i) => {
                  const k2 = each.items.indexOf(each.at)
                  const s2 = item === each.at ? 'current' : k2 >= 0 && i < k2 ? 'done' : 'todo'
                  return (
                    <li key={item} className="flex min-h-5 items-center gap-3 px-2">
                      <Dot state={s2} waiting={waiting} small />
                      <span className={cn('min-w-0 truncate pl-2 text-xs', s2 === 'current' ? 'text-default' : s2 === 'done' ? 'text-subtle' : 'text-faint')}>{item}</span>
                    </li>
                  )
                })}
              </ol>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** The column's place while its workflow isn't known yet: empty, never the chapters of before. */
export function BlankColumn(): React.JSX.Element {
  return <nav aria-hidden className="w-64 shrink-0 border-r border-subtle bg-base-low" />
}
