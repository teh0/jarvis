// A setup's column: its workflow's phases, lit from the step its session declared.
import { useEffect, useState } from 'react'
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
 * 2026-11-02): one line each, the one at work lit with the step inside it written under its name (« Brief · Les
 * domaines »), amber while a question waits on the person; done ones checked, the rest to come.
 */
export function FlowColumn({ flow, at, waiting }: { flow: Step; at: string; waiting: boolean }): React.JSX.Element {
  const node = (s: Step): PipelineNode => {
    const state = stateAt(flow, s.id, at)
    const under = state === 'current' ? titlesUnder(flow, at).join(' · ') : ''
    return {
      id: s.id,
      label: s.title,
      state: state === 'done' ? 'done' : state === 'current' ? (waiting ? 'waiting' : 'running') : 'todo',
      icon: s.steps.length > 0 ? PackageFill : s.by === 'jarvis' ? FlagFill : PlayCircleFill,
      status: state === 'current' ? under || t(waiting ? 'assistant.flow.waiting' : 'assistant.flow.running') : undefined,
    }
  }
  return (
    <nav aria-label={t('assistant.steps')} className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-subtle bg-base-low px-2 py-3">
      <Pipeline label={flow.title} nodes={flow.steps.map(node)} />
    </nav>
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
