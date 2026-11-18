// A setup's column: its workflow on the step timeline, lit from the step its session declared.
import { useEffect, useState } from 'react'
import type { Step } from '../../../../shared/flow'
import { flowStages } from '../../../../shared/flowTimeline'
import { t } from '../../../../shared/i18n'
import { StepTimeline } from '@/components/ui/step-timeline'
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

/**
 * The workflow down the left of a setup, on the scene's ground: the step timeline (langage.md, 'The step timeline') —
 * the phases on one rail, the one at work open, the step at work a card with its items and what I do right now, amber
 * when a question waits there. It follows the step at work into view.
 */
export function FlowColumn({ flow, at, each, waiting, now, over = false, passed = [] }: { flow: Step; at: string; each?: { step: string; items: string[]; at: string }; waiting: boolean; /** what I do right now, while I work */ now?: string; over?: boolean; passed?: string[] }): React.JSX.Element {
  return (
    <div className="flow-col flex w-72 shrink-0 flex-col overflow-y-auto border-r border-subtle px-3 pt-5 pb-4">
      <StepTimeline stages={flowStages(flow, { at, passed, over, each })} label={t('assistant.steps')} title={flow.title} waiting={waiting} now={now} follow />
    </div>
  )
}

/** The column's place while its workflow isn't known yet: empty, never the chapters of before. */
export function BlankColumn(): React.JSX.Element {
  return <nav aria-hidden className="flow-col w-72 shrink-0 border-r border-subtle" />
}
