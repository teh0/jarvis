// A flow drawn: the SVG put in the page and given its last touches (drawFlow.ts), whole, or fitted to its box.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { decorate, drawFlow, type Drawn, type FlowError } from './drawFlow'

/**
 * The drawing at its own size (`fit` false: the flow view's camera scales it), or scaled into its box, centred (a
 * card of the index, a frame of the canvas). `onDrawn` hands over the SVG once in the page.
 */
export function FlowDrawing({ drawn, fit, className, onDrawn }: { drawn: Drawn; fit?: boolean; className?: string; onDrawn?: (svg: SVGSVGElement) => void }): React.JSX.Element {
  const box = useRef<HTMLDivElement | null>(null)
  const told = useRef(onDrawn)
  told.current = onDrawn
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.innerHTML = drawn.svg
    const svg = el.querySelector('svg')
    if (!svg) return
    decorate(svg, drawn)
    if (fit) {
      svg.setAttribute('width', '100%')
      svg.setAttribute('height', '100%')
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    }
    told.current?.(svg)
  }, [drawn, fit])
  return <div ref={box} className={cn(fit && 'size-full [&>svg]:block', className)} />
}

/** A source drawn, kept while a newer one is drawn; its error when the newest doesn't draw. */
export function useDrawnFlow(source: string | null): { drawn: Drawn | null; error: FlowError | null } {
  const [state, setState] = useState<{ drawn: Drawn | null; error: FlowError | null }>({ drawn: null, error: null })
  useEffect(() => {
    if (source === null) return
    let live = true
    drawFlow(source).then(
      (drawn) => live && setState({ drawn, error: null }),
      (error: FlowError) => live && setState((s) => ({ drawn: s.drawn, error })),
    )
    return () => {
      live = false
    }
  }, [source])
  return state
}

/** A `.mmd` of the project's design as a picture, read again when its `stamp` changes: the index's card, a frame of the canvas. */
export function FlowThumb({ slug, file, stamp, className }: { slug: string; file: string; stamp: string; className?: string }): React.JSX.Element | null {
  const [source, setSource] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    window.atelier
      .designRead(slug, file)
      .then((text) => live && setSource(text))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [slug, file, stamp])
  const { drawn } = useDrawnFlow(source)
  return drawn ? <FlowDrawing drawn={drawn} fit className={className} /> : null
}
