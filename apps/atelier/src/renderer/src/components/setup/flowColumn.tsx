// A setup's column: its workflow's phases, lit from the step its session declared.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { Step } from '../../../../shared/flow'
import { stateAt, titlesUnder } from '../../../../shared/flowAt'
import { t } from '../../../../shared/i18n'
import { FlagFill, PackageFill, PlayCircleFill } from '@/components/ui/icons'
import { Pipeline, type PipelineNode } from '@/components/ui/pipeline'

/** A workflow by its name, read from Jarvis's skills (null until read, or when there is none). */
export function useFlow(name: string): Step | null {
  const [flow, setFlow] = useState<Step | null>(null)
  useEffect(() => {
    if (!name) return setFlow(null)
    let alive = true
    void window.atelier.workflows().then((w) => alive && setFlow(w?.flows.find((f) => f.id === name) ?? null))
    return () => {
      alive = false
    }
  }, [name])
  return flow
}

/**
 * The phases of the workflow down the left (`create-project`, `import-project`), as the prototype settled them (Theo,
 * 2026-11-02): one line each, the one at work lit, amber while a question waits on the person; done ones checked, the
 * rest to come. Under the phase at work — or the one clicked — its steps as a small timeline (Theo, 2026-11-03: « un
 * découpage plus granulaire… une avancée en timeline »), grouped under the block they belong to.
 */
export function FlowColumn({ flow, at, each, waiting }: { flow: Step; at: string; each?: { items: string[]; at: string }; waiting: boolean }): React.JSX.Element {
  const current = flow.steps.find((s) => stateAt(flow, s.id, at) === 'current')?.id ?? null
  const [picked, setPicked] = useState<string | null>(null)
  const open = picked ?? current
  const node = (s: Step): PipelineNode => {
    const state = stateAt(flow, s.id, at)
    const under = state === 'current' ? titlesUnder(flow, at).join(' · ') : ''
    return {
      id: s.id,
      label: s.title,
      state: state === 'done' ? 'done' : state === 'current' ? (waiting ? 'waiting' : 'running') : 'todo',
      icon: s.steps.length > 0 ? PackageFill : s.by === 'jarvis' ? FlagFill : PlayCircleFill,
      status: state === 'current' && open !== s.id ? under || t(waiting ? 'assistant.flow.waiting' : 'assistant.flow.running') : undefined,
      detail: s.steps.length > 0 ? <StepTimeline flow={flow} phase={s} at={at} each={each} waiting={waiting} /> : undefined,
    }
  }
  return (
    <nav aria-label={t('assistant.steps')} className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-subtle bg-base-low px-2 py-3">
      <Pipeline label={flow.title} nodes={flow.steps.map(node)} selected={open} onSelect={(id) => setPicked(id === open ? '' : id)} />
    </nav>
  )
}

/**
 * A phase's steps, the ones with no steps of their own, each under the block it belongs to (« Le brief »). A gate —
 * the person choosing the way on (`next` with choices: « does the brief suit you? ») — is flagged: it is no work.
 */
function leavesOf(s: Step, path: string, block: string): { path: string; title: string; block: string; gate: boolean }[] {
  if (s.steps.length === 0) return [{ path, title: s.title, block, gate: s.next.length > 1 }]
  return s.steps.flatMap((c) => leavesOf(c, `${path}/${c.id}`, path.includes('/') ? block || s.title : ''))
}

/**
 * The timeline under a phase: a dot per step down a hairline — checked once done, lit at work (amber while it waits on
 * the person), hollow to come —, a block's name over its steps.
 */
function StepTimeline({ flow, phase, at, each, waiting }: { flow: Step; phase: Step; at: string; each?: { items: string[]; at: string }; waiting: boolean }): React.JSX.Element {
  // The gates aren't drawn (Theo, 2026-11-03: no « Ta validation du brief » in the timeline): at one, the step before it
  // shows as the one waiting on the person — the question itself is in the conversation.
  const all = leavesOf(phase, phase.id, '')
  const atGate = all.find((l) => l.path === at)?.gate === true
  const leaves = all.filter((l) => !l.gate)
  const before = atGate ? [...all.slice(0, all.findIndex((l) => l.path === at))].reverse().find((l) => !l.gate)?.path : undefined
  return (
    <ol className="flex flex-col pb-1">
      {leaves.map((l, k) => {
        const state = l.path === before ? 'current' : stateAt(flow, l.path, at)
        const head = l.block && l.block !== leaves[k - 1]?.block
        return (
          <li key={l.path} className="flex flex-col">
            {head && <span className={cn('pt-1.5 pb-1 text-xs font-medium', k > 0 && 'pt-2.5', 'text-muted')}>{l.block}</span>}
            <span className="relative flex min-h-6 items-center gap-2.5">
              {k < leaves.length - 1 && <span aria-hidden className={cn('absolute top-4 -bottom-1 left-1.25 w-px', state === 'done' ? 'bg-success/50' : 'bg-text-strong/12')} />}
              <span
                aria-hidden
                className={cn(
                  'relative grid size-2.5 shrink-0 place-items-center rounded-full',
                  state === 'done' ? 'bg-success/70' : state === 'current' ? (waiting ? 'bg-warning ring-3 ring-warning/25' : 'bg-accent ring-3 ring-accent/25') : 'border border-normal bg-base-low',
                )}
              />
              <span className={cn('min-w-0 truncate text-xs', state === 'current' ? 'font-medium text-default' : state === 'done' ? 'text-subtle' : 'text-faint')}>{l.title}</span>
            </span>
            {/* A step done per item (the subjects every app settles, the parts…): its items as the session listed them,
                the one at work lit, the ones before done. */}
            {state === 'current' && l.path === at && each && each.items.length > 0 && (
              <ol className="flex flex-col pb-1 pl-5">
                {each.items.map((item, i) => {
                  const k = each.items.indexOf(each.at)
                  const s2 = item === each.at ? 'current' : k >= 0 && i < k ? 'done' : 'todo'
                  return (
                    <li key={item} className="flex min-h-5 items-center gap-2">
                      <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', s2 === 'done' ? 'bg-success/70' : s2 === 'current' ? (waiting ? 'bg-warning' : 'bg-accent') : 'bg-text-faint/45')} />
                      <span className={cn('min-w-0 truncate text-xs', s2 === 'current' ? 'text-default' : s2 === 'done' ? 'text-subtle' : 'text-faint')}>{item}</span>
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

/**
 * The column before the project exists (Theo, 2026-11-03: two columns of different shapes): the same line of phases as
 * the setup's, the installer's own pages first — welcome, kind, then the place or the source — and, once the kind is
 * chosen, the phases of its workflow to come. One shape from the first page to the last.
 */
export function StartColumn({ pages, at, flow }: { pages: { id: string; label: string }[]; at: string; flow: Step | null }): React.JSX.Element {
  const k = pages.findIndex((p) => p.id === at)
  const nodes: PipelineNode[] = [
    ...pages.map((p, i) => ({ id: p.id, label: p.label, state: (i < k ? 'done' : i === k ? 'running' : 'todo') as PipelineNode['state'], icon: PlayCircleFill })),
    ...(flow?.steps ?? []).map((s) => ({ id: s.id, label: s.title, state: 'todo' as const, icon: s.steps.length > 0 ? PackageFill : PlayCircleFill })),
  ]
  return (
    <nav aria-label={t('assistant.steps')} className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-subtle bg-base-low px-2 py-3">
      <Pipeline label={flow?.title ?? t('desktop.addProject')} nodes={nodes} />
    </nav>
  )
}
