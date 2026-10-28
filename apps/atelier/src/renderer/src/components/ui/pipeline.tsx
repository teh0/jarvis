import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"
import { BellFill, CheckBold, CircleDashedFill, XCircleFill, type LucideIcon } from "@/components/ui/icons"
import "./skin.css"

/** Where a stage of a pipeline is: passed, at work, waiting on you, waiting on the outside, failed, to come. */
export type PipelineState = "done" | "running" | "waiting" | "external" | "failed" | "todo"

export type PipelineNode = {
  id: string
  /** its name, under its plate */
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
}

const PLATE: Record<PipelineState, string> = {
  done: "relief bg-success/18 text-success-text",
  // A phase at work: the release's colour, its band of light crossing the plate (skin.css).
  running: "relief skin-tint skin-sweep bg-phase-release/22 text-phase-release",
  waiting: "relief bg-warning/18 text-warning-text",
  external: "relief bg-text-faint/18 text-muted",
  failed: "relief bg-danger/18 text-danger-text",
  // Not reached: carved in, not yet raised.
  todo: "relief-sunken bg-input text-faint",
}
const STATUS: Record<PipelineState, string> = {
  done: "text-success-text",
  running: "text-phase-release",
  waiting: "text-warning-text",
  external: "text-muted",
  failed: "text-danger-text",
  todo: "text-faint",
}
const GLYPH: Partial<Record<PipelineState, LucideIcon>> = { done: CheckBold, waiting: BellFill, external: CircleDashedFill, failed: XCircleFill }

/**
 * A pipeline drawn as a path: its stages left to right, each a 40 px plate in the logo's relief with a filled glyph
 * — a check on green passed, its own glyph in the release's colour with a band of light crossing it at work, a bell on
 * amber when it waits on your yes, a cross on red failed, carved in and pale to come —, joined by a line that is
 * green once the stage before it passed. Under each plate its name, its state in a few words in its colour, its proof
 * in grey, and the gesture it waits for. With `onSelect` a stage is pressable (its details open beside the pipeline,
 * `selected` lit). Many stages scroll sideways rather than squeeze.
 */
function Pipeline({ nodes, selected = null, onSelect, label, className }: { nodes: PipelineNode[]; selected?: string | null; onSelect?: (id: string) => void; label: string; className?: string }): React.JSX.Element {
  return (
    <ol data-slot="pipeline" aria-label={label} className={cn("grid grid-flow-col overflow-x-auto pb-1", className)} style={{ gridAutoColumns: "minmax(128px, 1fr)" }}>
      {nodes.map((n, k) => {
        const Glyph = GLYPH[n.state] ?? n.icon
        const next = nodes[k + 1]
        const body = (
          <>
            <span data-skin={n.state === "running" ? "release" : undefined} className={cn("grid size-10 shrink-0 place-items-center rounded-card transition-colors duration-120", PLATE[n.state])}>
              <Glyph className="size-5" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col items-center gap-0.5 text-center">
              <span className={cn("line-clamp-2 text-sm font-medium", n.state === "todo" ? "text-muted" : "text-default")}>{n.label}</span>
              {n.status && <span className={cn("text-xs font-medium", STATUS[n.state])}>{n.status}</span>}
              {n.proof && <span className="line-clamp-2 text-xs text-subtle">{n.proof}</span>}
            </span>
          </>
        )
        return (
          <li key={n.id} data-state={n.state} className="relative flex min-w-0 flex-col items-center gap-2 px-2">
            {next && (
              // From this plate's edge to the next one's, through the gap: green once this stage passed.
              <span aria-hidden data-done={n.state === "done" || undefined} className={cn("absolute top-6 h-0.5 -translate-y-1/2 rounded-full", n.state === "done" ? "bg-success/60" : "bg-text-strong/12")} style={{ left: "calc(50% + 28px)", right: "calc(-50% + 28px)" }} />
            )}
            {onSelect ? (
              <Pressable
                aria-pressed={selected === n.id}
                onClick={() => onSelect(n.id)}
                className={cn("flex w-full min-w-0 flex-col items-center gap-2 rounded-card px-2 pt-1 pb-2 transition-colors duration-120 hover:bg-hover", selected === n.id && "bg-hover")}
              >
                {body}
              </Pressable>
            ) : (
              <div className="flex w-full min-w-0 flex-col items-center gap-2 px-2 pt-1 pb-2">{body}</div>
            )}
            {n.action}
          </li>
        )
      })}
    </ol>
  )
}

export { Pipeline }
