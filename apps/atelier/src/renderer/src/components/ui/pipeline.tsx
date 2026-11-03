import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"
import { BellFill, CheckBold, CircleDashedFill, XCircleFill, type LucideIcon } from "@/components/ui/icons"
import "./skin.css"

/** Where a stage of a pipeline is: passed, at work, waiting on you, waiting on the outside, failed, to come — or `step`, a stage
 * described rather than run (a workflow's step on the skills page): its own glyph on a neutral disc. */
export type PipelineState = "done" | "running" | "waiting" | "external" | "failed" | "todo" | "step"

export type PipelineNode = {
  id: string
  /** its name, under its disc */
  label: string
  state: PipelineState
  /** its own glyph (a filled one), shown at work and to come; a state's glyph otherwise */
  icon: LucideIcon
  /** a few words of its state, in its colour: 'in progress · 2 min', 'your yes' */
  status?: string
  /** what shows it got there, one muted line: '8 tests passed', a commit */
  proof?: string
  /** a gesture under it: the button that gives the yes it waits for */
  action?: React.ReactNode
  /** what opens under it once chosen: its proof, its commit, its links */
  detail?: React.ReactNode
}

const DISC: Record<PipelineState, string> = {
  done: "bg-success/18 text-success-text",
  // A phase at work: the release's colour, its band of light crossing the disc (skin.css).
  running: "skin-tint skin-sweep bg-phase-release/22 text-phase-release",
  waiting: "bg-warning/18 text-warning-text",
  external: "bg-text-faint/18 text-muted",
  failed: "bg-danger/18 text-danger-text",
  // Not reached: the field's ground under a dashed rule.
  todo: "border border-dashed border-normal bg-input text-faint",
  step: "bg-text-faint/18 text-muted",
}
const STATUS: Record<PipelineState, string> = {
  done: "text-success-text",
  running: "text-phase-release",
  waiting: "text-warning-text",
  external: "text-muted",
  failed: "text-danger-text",
  todo: "text-faint",
  step: "text-muted",
}
const GLYPH: Partial<Record<PipelineState, LucideIcon>> = { done: CheckBold, waiting: BellFill, external: CircleDashedFill, failed: XCircleFill }

/**
 * A pipeline drawn as a path, top to bottom (Theo, 2026-10-29: side by side, long names and commits ran over each
 * other): each stage a row, its flat 40 px disc with a filled glyph — a check on green passed, its own glyph in the
 * release's colour with a band of light crossing it at work, a bell on amber when it waits on your yes, a cross on red
 * failed, dashed and pale to come —, beside it its name, its state in a few words in its colour, its proof in grey and
 * the gesture it waits for, all free to wrap; the discs joined down a line that is green once the stage above passed.
 * With `onSelect` a stage is pressable, `selected` lit, its `detail` open under it.
 */
function Pipeline({ nodes, selected = null, onSelect, label, className }: { nodes: PipelineNode[]; selected?: string | null; onSelect?: (id: string) => void; label: string; className?: string }): React.JSX.Element {
  return (
    <ol data-slot="pipeline" aria-label={label} className={cn("flex flex-col", className)}>
      {nodes.map((n, k) => {
        const Glyph = GLYPH[n.state] ?? n.icon
        const next = nodes[k + 1]
        const body = (
          <>
            <span data-skin={n.state === "running" ? "release" : undefined} className={cn("grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-120", DISC[n.state])}>
              <Glyph className="size-5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5 text-left">
              <span className={cn("text-sm font-medium break-words", n.state === "todo" ? "text-muted" : "text-default")}>{n.label}</span>
              {n.status && <span className={cn("text-xs font-medium", STATUS[n.state])}>{n.status}</span>}
              {n.proof && <span className="text-xs break-all text-subtle">{n.proof}</span>}
            </span>
          </>
        )
        return (
          <li key={n.id} data-state={n.state} className="relative flex min-w-0 flex-col pb-2">
            {next && (
              // From under this disc to the next one, with a breath on both ends: green once this stage passed.
              <span aria-hidden data-done={n.state === "done" || undefined} className={cn("absolute top-13 -bottom-1 left-7 w-0.5 -translate-x-1/2 rounded-full", n.state === "done" ? "bg-success/60" : "bg-text-strong/12")} />
            )}
            {onSelect ? (
              <Pressable
                aria-pressed={selected === n.id}
                onClick={() => onSelect(n.id)}
                className={cn("flex w-full min-w-0 items-start gap-3 rounded-card px-2 py-2 transition-colors duration-120 hover:bg-hover", selected === n.id && "bg-hover")}
              >
                {body}
              </Pressable>
            ) : (
              <div className="flex w-full min-w-0 items-start gap-3 px-2 py-2">{body}</div>
            )}
            {n.action && <div className="pl-15">{n.action}</div>}
            {selected === n.id && n.detail && <div className="anim-appear pt-1 pr-2 pl-15">{n.detail}</div>}
          </li>
        )
      })}
    </ol>
  )
}

/** A stage's disc alone, as the pipeline draws it: for a line of its own (a setup's column, its steps under it). */
function PipelineDisc({ state, icon }: { state: PipelineState; icon: LucideIcon }): React.JSX.Element {
  const Glyph = GLYPH[state] ?? icon
  return (
    <span data-skin={state === "running" ? "release" : undefined} className={cn("relative grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-120", DISC[state])}>
      <Glyph className="size-5" aria-hidden />
    </span>
  )
}

export { Pipeline, PipelineDisc }
