// A flow deliverable open (docs/design/canvas.md, « Diagrams »): its Mermaid source drawn on a sheet the person moves
// around as on the design canvas, its source in the side panel (flowPanel.tsx).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Code, Loader2, TriangleAlert, ZoomFit, ZoomIn, ZoomOut } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import type { Panel } from '@/components/shell/place'
import { useGitWatch } from '@/lib/gitWatch'
import { seen, type Box } from '@/components/canvas/camera'
import { useCamera } from '@/components/canvas/useCamera'
import { nodeBox, nodeIdOf, nodesOf } from './drawFlow'
import { FlowDrawing, useDrawnFlow } from './flowDrawing'
import { FlowMap, type MapHandle } from './flowMap'
import { flowKey, flowState, readFlow, setFlow, useFlowState } from './flowStore'
import './flow.css'

/** A text that settles: the newest after `ms` without change. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const wait = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(wait)
  }, [value, ms])
  return settled
}

/**
 * The drawing follows the source as it is typed (a beat after the last key); a source that doesn't parse keeps the
 * last good drawing, the error said above it and in the panel. A click on a node centres it and shows its lines in the
 * source; the source's cursor rings its node here. Fitted to the view on open; ⇧1 or ⌘0 fit again.
 */
export function FlowView({ project, slug, file, title, onPanel }: { project: string; slug: string; file: string; title: string; onPanel: (p: Panel | null) => void }): React.JSX.Element {
  const key = flowKey(project, file)
  useGitWatch(project, () => void readFlow(key, slug, file))
  const state = useFlowState(key)
  const { drawn, error } = useDrawnFlow(useSettled(state.text, 180))
  useEffect(() => setFlow(key, { error, drawn: !!drawn }), [key, error, drawn])

  // The source opens beside with the flow, and goes with it.
  const panel: Panel = useMemo(() => ({ kind: 'flow', project, slug, file, title }), [project, slug, file, title])
  useEffect(() => {
    onPanel(panel)
    return () => {
      if (flowState(key).panel) onPanel(null)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  // Its title, read from the source once it is: the panel's head follows.
  useEffect(() => {
    if (flowState(key).panel) onPanel(panel)
  }, [title]) // eslint-disable-line react-hooks/exhaustive-deps

  const sheet = useMemo<Box | null>(() => (drawn ? { x: 0, y: 0, width: drawn.width, height: drawn.height } : null), [drawn])
  const zoomText = useRef<HTMLSpanElement | null>(null)
  const map = useRef<MapHandle | null>(null)
  const camera = useCamera({
    key: `flow:${key}`,
    bounds: sheet,
    metaZero: 'fit',
    remember: false,
    onPaint: (c) => {
      if (zoomText.current) zoomText.current.textContent = `${Math.round(c.z * 100)} %`
      camera.root.current?.classList.toggle('flow-far', c.z < 0.5)
      map.current?.paint(c, camera.view.current)
    },
  })
  const { root, world, fly, show, zoomBy, dragged } = camera

  // The drawing's nodes, found on it once it is in the page; the ring on the one looked at.
  const nodes = useRef(new Map<string, SVGGElement>())
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const boxOf = (id: string | null): Box | null => {
    const g = id ? nodes.current.get(id) : undefined
    return g ? nodeBox(g) : null
  }
  const looked = state.cursor ?? state.focus?.id ?? null
  const ring = useMemo(() => (svg ? boxOf(looked) : null), [looked, svg]) // eslint-disable-line react-hooks/exhaustive-deps

  /** The camera brought onto a node at a reading zoom; `ifAway`: left alone while the node is well in view. */
  const centre = useCallback(
    (b: Box, ifAway = false) => {
      const c = camera.cam.current
      const v = camera.view.current
      const area = seen(c, v)
      if (ifAway && b.x > area.x && b.y > area.y && b.x + b.width < area.x + area.width && b.y + b.height < area.y + area.height) return
      const z = Math.max(c.z, 0.8)
      fly({ x: v.width / 2 - (b.x + b.width / 2) * z, y: v.height / 2 - (b.y + b.height / 2) * z, z })
    },
    [fly], // eslint-disable-line react-hooks/exhaustive-deps
  )
  // The cursor moved in the source onto a node out of view: the camera goes to it.
  useEffect(() => {
    if (state.cursor && ring) centre(ring, true)
  }, [state.cursor]) // eslint-disable-line react-hooks/exhaustive-deps

  const onClick = (e: React.MouseEvent): void => {
    if (dragged.current || (e.target as HTMLElement).closest('button')) return
    const g = (e.target as Element).closest?.('g.node')
    const id = g && nodeIdOf(g)
    if (!id) return setFlow(key, { focus: null, cursor: null })
    setFlow(key, { focus: { id, n: (flowState(key).focus?.n ?? 0) + 1 }, cursor: id })
    const b = boxOf(id)
    if (b) centre(b)
    if (!flowState(key).panel) onPanel(panel)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (camera.onKey(e)) return
    if (e.key === 'Escape') setFlow(key, { focus: null, cursor: null })
  }
  const toggle = state.panel ? t('canvas.flow.hideSource') : t('canvas.flow.showSource')

  return (
    <div
      ref={root}
      tabIndex={0}
      className="flow-view relative min-h-0 flex-1 touch-none overflow-hidden bg-base-lowest outline-none select-none"
      {...camera.gestures}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {!drawn && (
        <div className="absolute inset-0 flex flex-col">
          {error ? (
            <EmptyState icon={TriangleAlert}>{t('canvas.flow.unreadable', { error: error.message.split('\n')[0] })}</EmptyState>
          ) : (
            <EmptyState icon={Loader2}>{t('canvas.flow.drawing')}</EmptyState>
          )}
        </div>
      )}
      <div ref={world} className="canvas-world">
        {drawn && (
          <div className="flow-sheet absolute overflow-hidden rounded-card shadow-float" style={{ width: drawn.width, height: drawn.height }}>
            <FlowDrawing
              drawn={drawn}
              onDrawn={(el) => {
                nodes.current = nodesOf(el)
                setSvg(el)
              }}
            />
          </div>
        )}
        {ring && <div className="flow-ring pointer-events-none absolute" style={{ left: ring.x - 6, top: ring.y - 6, width: ring.width + 12, height: ring.height + 12 }} />}
      </div>
      {error && drawn && (
        <div className="absolute top-3 left-3 flex max-w-xl items-start gap-2 rounded-control border border-subtle bg-surface-high px-3 py-2 text-sm text-default shadow-float">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger-text" />
          <span>{error.line ? t('canvas.flow.broken', { line: error.line }) : t('canvas.flow.brokenNoLine')}</span>
        </div>
      )}
      {svg && sheet && <FlowMap ref={map} svg={svg} sheet={sheet} camera={camera.cam} view={camera.view} onMove={camera.move} />}
      {drawn && (
        <div className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-control border border-subtle bg-surface-high p-1 shadow-float">
          <Button variant="quiet" size="icon-sm" title={t('canvas.zoomOut')} aria-label={t('canvas.zoomOut')} onClick={() => zoomBy(1 / 1.5)}>
            <ZoomOut />
          </Button>
          <span ref={zoomText} className="w-12 text-center font-mono text-xs text-muted tabular-nums" />
          <Button variant="quiet" size="icon-sm" title={t('canvas.zoomIn')} aria-label={t('canvas.zoomIn')} onClick={() => zoomBy(1.5)}>
            <ZoomIn />
          </Button>
          <Button variant="quiet" size="icon-sm" title={`${t('canvas.fit')} (⌘0)`} aria-label={t('canvas.fit')} onClick={() => show(sheet)}>
            <ZoomFit />
          </Button>
          <span className="mx-0.5 h-4 w-px bg-border-subtle" />
          <Button variant="quiet" size="icon-sm" title={toggle} aria-label={toggle} aria-pressed={state.panel} onClick={() => onPanel(state.panel ? null : panel)}>
            <Code />
          </Button>
        </div>
      )}
    </div>
  )
}
