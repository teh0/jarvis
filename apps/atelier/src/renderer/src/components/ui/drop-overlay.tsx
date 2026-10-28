import * as React from "react"
import { cn } from "cn"
import { FilePlusFill } from "@/components/ui/icons"
import "./drop-overlay.css"

/** Whether a drag carries files (not a text, nor a link dragged from a page). */
const carriesFiles = (e: { dataTransfer: DataTransfer | null }): boolean => [...(e.dataTransfer?.types ?? [])].includes("Files")

/**
 * A pane that takes files dropped anywhere on it, as Discord's: while files are dragged over it the pane dims under
 * the scrim, a dashed frame inside its edges, and a lifted card in its middle says what a drop does — the accent's
 * file glyph floating, `title`, then `hint` in grey and `note` (what it takes) smaller. It fades in and out (at once under reduced motion); the enters
 * and leaves of what it holds are counted, so crossing a child never makes it blink. Text and links dragged are left
 * alone. Escape, leaving the window or a drop hides it; a drop hands its files to `onFiles`.
 */
function DropOverlay({
  onFiles,
  title,
  hint,
  note,
  className,
  children,
}: {
  onFiles: (files: File[]) => void
  title: string
  hint?: string
  /** what it takes, smaller under the hint */
  note?: string
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  const [over, setOver] = React.useState(false)
  const depth = React.useRef(0)
  const hide = React.useCallback(() => {
    depth.current = 0
    setOver(false)
  }, [])
  React.useEffect(() => {
    if (!over) return
    const key = (e: KeyboardEvent): void => void (e.key === "Escape" && hide())
    // Out of the window: a leave with nowhere to go.
    const out = (e: DragEvent): void => void (e.relatedTarget === null && hide())
    window.addEventListener("keydown", key)
    window.addEventListener("blur", hide)
    window.addEventListener("dragend", hide)
    window.addEventListener("drop", hide)
    document.addEventListener("dragleave", out)
    return () => {
      window.removeEventListener("keydown", key)
      window.removeEventListener("blur", hide)
      window.removeEventListener("dragend", hide)
      window.removeEventListener("drop", hide)
      document.removeEventListener("dragleave", out)
    }
  }, [over, hide])
  return (
    <div
      data-slot="drop-overlay"
      className={cn("relative", className)}
      onDragEnter={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        depth.current += 1
        setOver(true)
      }}
      onDragOver={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "copy"
      }}
      onDragLeave={(e) => {
        if (!carriesFiles(e)) return
        depth.current = Math.max(0, depth.current - 1)
        if (depth.current === 0) setOver(false)
      }}
      onDrop={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        hide()
        const files = [...e.dataTransfer.files]
        if (files.length > 0) onFiles(files)
      }}
    >
      {children}
      <div
        aria-hidden={!over}
        data-state={over ? "open" : "closed"}
        className={cn(
          "pointer-events-none absolute inset-0 z-40 flex bg-scrim p-3 transition-opacity duration-150 motion-reduce:transition-none",
          over ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="flex flex-1 items-center justify-center rounded-card border-2 border-dashed border-strong">
          <div
            role={over ? "status" : undefined}
            className={cn(
              "relief-lifted flex max-w-sm flex-col items-center gap-2 rounded-card bg-surface-high px-10 pt-8 pb-7 text-center shadow-menu transition-transform duration-150 motion-reduce:transition-none",
              over ? "scale-100" : "scale-95",
            )}
          >
            {over && <FilePlusFill className="drop-float mb-2 size-12 text-accent" aria-hidden />}
            <p className="heading-md text-strong">{title}</p>
            {hint && <p className="text-sm text-muted">{hint}</p>}
            {note && <p className="mt-1 text-xs text-faint">{note}</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

export { DropOverlay }
