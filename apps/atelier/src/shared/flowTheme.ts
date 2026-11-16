/**
 * The house style of the flow deliverables (docs/design/canvas.md, « Diagrams »), in one place: a `.mmd` file only
 * says `class fiche screen`, Jarvis dresses it. Neutral as the boards' chrome — white, black ink, greys —, the
 * screens' numbers on a small yellow tag (the one accent, as on the HTML boards), decisions in diamonds, empty and
 * error states dashed, the system's steps in grey, entries and ends as pills; in a sitemap, a screen shown again
 * where it is also reached (`ref`) dashed and grey. Laid out by ELK, edges at right angles.
 * A file read elsewhere (GitHub) keeps its shapes and dashed links, without this dress.
 */

/** The board's colours: neutral on purpose, never the product's. */
export const FLOW_INK = {
  ground: '#ffffff',
  ink: '#0b0b0b',
  grey: '#6e6e6e',
  line: '#4a4a4a',
  soft: '#f1f1f1',
  cluster: '#f6f6f6',
  frame: '#e4e4e4',
  rule: '#b9b9b9',
  dashed: '#8d8d8d',
  accent: '#ffd400',
  accentInk: '#0d0e10',
} as const

const FONT = 'Figtree Variable, Helvetica Neue, Helvetica, Arial'

/** What each render is given (an `init` directive, so the chat's diagrams keep their own theme): the layout, the shapes' colours. */
const config = (): object => ({
  theme: 'base',
  themeCSS: CSS,
  look: 'classic',
  layout: 'elk',
  fontFamily: FONT,
  flowchart: { curve: 'rounded', padding: 14, nodeSpacing: 28, rankSpacing: 40, htmlLabels: true },
  elk: { nodePlacementStrategy: 'BRANDES_KOEPF', considerModelOrder: 'NODES_AND_EDGES', straightenEdges: true, lineHops: false },
  themeVariables: {
    darkMode: false,
    fontFamily: FONT,
    fontSize: '14px',
    background: FLOW_INK.ground,
    primaryColor: FLOW_INK.ground,
    primaryTextColor: FLOW_INK.ink,
    primaryBorderColor: FLOW_INK.ink,
    secondaryColor: FLOW_INK.soft,
    tertiaryColor: FLOW_INK.cluster,
    mainBkg: FLOW_INK.ground,
    nodeBorder: FLOW_INK.ink,
    nodeTextColor: FLOW_INK.ink,
    textColor: FLOW_INK.ink,
    titleColor: FLOW_INK.grey,
    lineColor: FLOW_INK.line,
    edgeLabelBackground: FLOW_INK.ground,
    clusterBkg: FLOW_INK.cluster,
    clusterBorder: FLOW_INK.cluster,
  },
})

/**
 * The source as it is drawn: the house config added as a directive at its end — anywhere is read, and its lines keep
 * their numbers, so a parse error points at the person's line.
 */
export const themed = (source: string): string => `${source.replace(/\s+$/, '')}\n%%{init: ${JSON.stringify(config())}}%%\n`

/** A colour as `rgb()`: a directive's text loses its `#` (and its `>`), so the dress below writes neither. */
const rgb = (hex: string): string => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

/**
 * The steps' dress: what each `class` of the source becomes. Given to Mermaid as `themeCSS`, so it scopes it to the
 * drawing and measures the labels in it — a box fits its words in their real size and weight.
 */
const CSS = ((): string => {
  const k = Object.fromEntries(Object.entries(FLOW_INK).map(([name, hex]) => [name, rgb(hex)])) as Record<keyof typeof FLOW_INK, string>
  const shape = (cls: string): string => ['rect', 'path', 'polygon', 'circle'].map((s) => `.node${cls} ${s}`).join(', ')
  return [
    `${shape('')} { fill: ${k.ground}; stroke: ${k.ink}; stroke-width: 1.25px; }`,
    `.nodeLabel, .nodeLabel p { color: ${k.ink}; font-weight: 600; font-size: 13px; line-height: 1.3; margin: 0; }`,
    `.nodeLabel small { display: block; color: ${k.grey}; font-weight: 400; font-size: 11.5px; line-height: 1.35; margin-top: 2px; }`,
    `${shape('.state')} { stroke-width: 1px; stroke-dasharray: 4 3; }`,
    `${shape('.ref')} { stroke: ${k.dashed}; stroke-width: 1px; stroke-dasharray: 4 3; }`,
    `.node.ref .nodeLabel, .node.ref .nodeLabel p { color: ${k.grey}; font-weight: 500; }`,
    `${shape('.system')} { fill: ${k.soft}; stroke: ${k.soft}; }`,
    `.node.system .nodeLabel, .node.system .nodeLabel p { font-weight: 500; }`,
    `${shape('.finish')} { fill: ${k.ink}; stroke: ${k.ink}; }`,
    `.node.finish .nodeLabel, .node.finish .nodeLabel p { color: ${k.ground}; }`,
    `.node.finish .nodeLabel small { color: ${k.rule}; }`,
    `.flowchart-link { stroke: ${k.line}; stroke-width: 1.25px; }`,
    `.flowchart-link.edge-pattern-dotted, .flowchart-link.edge-pattern-dashed { stroke: ${k.dashed}; stroke-dasharray: 4 3 !important; }`,
    `.edgeLabel, .edgeLabel p, .edgeLabel span { color: ${k.ink}; font-size: 12px; font-weight: 400; background-color: ${k.ground}; }`,
    `.edgeLabel rect, .labelBkg { fill: ${k.ground}; background-color: ${k.ground}; opacity: 1; }`,
    `.cluster rect { fill: ${k.cluster}; stroke: ${k.frame}; stroke-width: 1px; rx: 10px; ry: 10px; }`,
    `.cluster-label .nodeLabel, .cluster-label .nodeLabel p, .cluster-label span { color: ${k.grey}; font-weight: 500; font-size: 12px; }`,
    `.node .flow-tag rect { fill: ${k.accent}; stroke: none; }`,
    `.node.state .flow-tag rect, .node.ref .flow-tag rect { fill: ${k.soft}; }`,
    `.node .flow-tag text { fill: ${k.accentInk}; font: 600 9.5px ui-monospace, SF Mono, Menlo, monospace; }`,
  ].join('\n')
})()

/** A screen's number at the head of its label (`1.2 · Fiche refuge`): drawn as its tag, the words left in the box. */
export const SCREEN_NUMBER = /^\s*(\d+(?:\.\d+)+)\s*[·•:—–-]\s*/
