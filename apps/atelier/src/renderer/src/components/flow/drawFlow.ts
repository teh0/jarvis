// A flow's Mermaid source drawn in the house style (shared/flowTheme.ts): the SVG, its size, its nodes found again.
import { FLOW_INK, SCREEN_NUMBER, themed } from '../../../../shared/flowTheme'
import { sourceLine } from '../../../../shared/flowSource'
import { mermaidReady } from '@/components/content/diagram'

export type Drawn = { svg: string; width: number; height: number }
/** Why a source doesn't draw: Mermaid's words, and its line when it says one (from 1, the file's own numbering). */
export type FlowError = { message: string; line?: number }

let drawn = 0
/** The white margin around the drawing, part of it: the sheet of the view, the card's picture. */
const MARGIN = 48
/** The last drawings by source: the index, the canvas and the flow view draw the same file once. */
const memo = new Map<string, Promise<Drawn>>()

/** Mermaid's error as the person reads it: its first lines, its line number brought back to the file's. */
function errorOf(e: unknown, source: string): FlowError {
  let line: number | undefined
  const text = (e instanceof Error ? e.message : String(e)).trim().replace(/line (\d+)/i, (_, n: string) => `line ${(line = sourceLine(source, Number(n)))}`)
  return { message: text.split('\n').slice(0, 4).join('\n'), ...(line && { line }) }
}

/** The source drawn, or a `FlowError` thrown. ELK lays it out; the house dress is added to the drawing's own style. */
export function drawFlow(source: string): Promise<Drawn> {
  const known = memo.get(source)
  if (known) return known
  const made = (async (): Promise<Drawn> => {
    const m = await mermaidReady()
    const text = themed(source)
    try {
      await m.parse(text)
    } catch (e) {
      throw errorOf(e, source)
    }
    const id = `flow${++drawn}`
    try {
      const { svg } = await m.render(id, text)
      const box = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(svg)
      const [x, y, w, h] = box ? box.slice(1).map(Number) : [0, 0, 800, 600]
      const width = Math.ceil(w + MARGIN * 2)
      const height = Math.ceil(h + MARGIN * 2)
      const styled = svg.replace(/viewBox="[^"]*"/, `viewBox="${x - MARGIN} ${y - MARGIN} ${width} ${height}"`)
      return { svg: styled, width, height }
    } catch (e) {
      // Mermaid leaves its error drawing in the body.
      document.querySelectorAll(`body > #d${id}, body > #${id}`).forEach((n) => n.remove())
      throw errorOf(e, source)
    }
  })()
  memo.set(source, made)
  made.catch(() => memo.delete(source))
  if (memo.size > 24) memo.delete(memo.keys().next().value!)
  return made
}

/** A node's id in the source, read on its drawing (`data-id`, else Mermaid's `…flowchart-<id>-<n>`). */
export function nodeIdOf(el: Element): string | null {
  return el.getAttribute('data-id') ?? /flowchart-(.+)-\d+$/.exec(el.id)?.[1] ?? null
}

/** The drawing's nodes by their id in the source. */
export function nodesOf(svg: SVGSVGElement): Map<string, SVGGElement> {
  const out = new Map<string, SVGGElement>()
  for (const g of svg.querySelectorAll<SVGGElement>('g.node')) {
    const id = nodeIdOf(g)
    if (id && !out.has(id)) out.set(id, g)
  }
  return out
}

/** A node's box on its drawing, in the drawing's px from its corner (the sheet's): its shape through its transforms. */
export function nodeBox(g: SVGGraphicsElement): { x: number; y: number; width: number; height: number } | null {
  const m = g.getCTM()
  if (!m) return null
  const b = g.getBBox()
  const xs = [b.x, b.x + b.width].flatMap((x) => [b.y, b.y + b.height].map((y) => new DOMPoint(x, y).matrixTransform(m)))
  const left = Math.min(...xs.map((p) => p.x))
  const top = Math.min(...xs.map((p) => p.y))
  return { x: left, y: top, width: Math.max(...xs.map((p) => p.x)) - left, height: Math.max(...xs.map((p) => p.y)) - top }
}

const NS = 'http://www.w3.org/2000/svg'

/**
 * A drawing in the DOM given its last touches: sized to its own box, and each screen's number (`1.2 · Fiche refuge`)
 * taken out of its words onto the yellow tag at the box's corner, as on the boards — the file stays plain Mermaid.
 */
export function decorate(svg: SVGSVGElement, size: Drawn): void {
  svg.setAttribute('width', String(size.width))
  svg.setAttribute('height', String(size.height))
  svg.style.maxWidth = 'none'
  // The board's white, under the drawing and its margin (the dress can't reach the drawing's own element).
  svg.style.backgroundColor = FLOW_INK.ground
  for (const node of svg.querySelectorAll<SVGGElement>('g.node.screen, g.node.state, g.node.ref')) {
    if (node.querySelector('.flow-tag')) continue
    const label = node.querySelector('.nodeLabel')
    const first = label && document.createTreeWalker(label, NodeFilter.SHOW_TEXT).nextNode()
    const number = first && SCREEN_NUMBER.exec(first.textContent ?? '')
    const shape = node.querySelector<SVGGraphicsElement>(':scope > rect, :scope > path, :scope > polygon, :scope > g.label-container, :scope > g.basic')
    if (!first || !number || !shape) continue
    first.textContent = (first.textContent ?? '').slice(number[0].length)
    const box = shape.getBBox()
    const width = 8 + number[1].length * 6
    const tag = document.createElementNS(NS, 'g')
    tag.setAttribute('class', 'flow-tag')
    tag.setAttribute('transform', `translate(${box.x + 1.25} ${box.y + 1.25})`)
    const rect = document.createElementNS(NS, 'rect')
    rect.setAttribute('width', String(width))
    rect.setAttribute('height', '14')
    const text = document.createElementNS(NS, 'text')
    text.setAttribute('x', String(width / 2))
    text.setAttribute('y', '10.5')
    text.setAttribute('text-anchor', 'middle')
    text.textContent = number[1]
    tag.append(rect, text)
    node.appendChild(tag)
  }
}
