/**
 * A flow deliverable's source (docs/design/canvas.md, « Diagrams »): a Mermaid flowchart (`.mmd`) whose leading `%%`
 * comment block holds its context — `%% key: value`, a value going on over the lines indented under it. Mermaid and
 * GitHub ignore those lines; Jarvis's flow view reads them and shows them beside the drawing. Pure: what the view and
 * its source panel need of the text — the context, where each node is written, which node a line speaks of.
 */

export type FlowField = { key: string; value: string }
export type FlowContext = { title?: string; fields: FlowField[] }

const FIELD = /^%%\s?([a-zA-Z][\w-]*)\s*:\s*(.*)$/
const MORE = /^%%\s{2,}(\S.*)$/

/** The leading comment block read: its `title`, then every other field in order. A front matter before it is passed over. */
export function flowContext(source: string): FlowContext {
  const lines = source.split(/\r?\n/)
  let i = 0
  if (lines[0]?.trim() === '---') {
    const close = lines.findIndex((l, k) => k > 0 && l.trim() === '---')
    i = close > 0 ? close + 1 : 0
  }
  const fields: FlowField[] = []
  for (; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    if (!line.startsWith('%%')) break
    if (line.startsWith('%%{')) continue
    const field = FIELD.exec(line)
    const more = MORE.exec(lines[i].trimStart())
    if (more && !field && fields.length > 0) fields[fields.length - 1].value += ` ${more[1].trim()}`
    else if (field) fields.push({ key: field[1].toLowerCase(), value: field[2].trim() })
  }
  const title = fields.find((f) => f.key === 'title')?.value
  return { ...(title && { title }), fields: fields.filter((f) => f.key !== 'title' && f.value) }
}

/** A node written in the source: its id, its line (from 1), its columns on it, and whether it is given a shape there. */
export type NodeRef = { id: string; line: number; from: number; to: number; shaped: boolean }

/** Lines that name no node: the header, styles, classes, subgraphs' ends, comments. */
const NO_NODE = /^(?:%%|flowchart\b|graph\b|classDef\b|class\b|style\b|linkStyle\b|click\b|direction\b|end\b|accTitle\b|accDescr\b|title\b|---)/
const ID = /^[\p{L}\p{N}_]+(?:-(?![-.>=])[\p{L}\p{N}_]+)*/u
/** `-- text -->`, `-. text .->`, `== text ==>`: a link with its words inside it. */
const WORDED = /^[<xo]?(?:--|==|-\.)(?![->.=])[^|]*?(?:-->|==>|\.->|---|===|-\.-|--[xo]|==[xo])/
const LINK = /^[<xo]?(?:-{2,}|={2,}|-\.+-|~{3,})[>xo]?/
const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}', '>': ']' }

/** After a node's shape opening at `i`: its brackets balanced, quoted text passed over. */
function shapeEnd(s: string, i: number): number {
  const stack: string[] = []
  for (let k = i; k < s.length; k++) {
    const c = s[k]
    if (c === '"') {
      const close = s.indexOf('"', k + 1)
      if (close < 0) return s.length
      k = close
    } else if (k === i || ((c === '(' || c === '[' || c === '{') && stack.length > 0)) stack.push(OPEN[c] ?? ']')
    else if (c === stack[stack.length - 1]) {
      stack.pop()
      if (stack.length === 0) return k + 1
    }
  }
  return s.length
}

/** The nodes one statement names, left to right: `a --> b & c`, `a[A] -->|yes| b{B}`. */
function statement(s: string, at: number, line: number, out: NodeRef[]): void {
  let i = 0
  const space = (): void => {
    while (i < s.length && /\s/.test(s[i])) i++
  }
  for (;;) {
    space()
    const id = ID.exec(s.slice(i))
    if (!id) return
    const from = i
    i += id[0].length
    let shaped = false
    if (s[i] === '@' && s[i + 1] === '{') {
      i = shapeEnd(s, i + 1)
      shaped = true
    } else if (s[i] in OPEN) {
      i = shapeEnd(s, i)
      shaped = true
    }
    out.push({ id: id[0], line, from: at + from, to: at + from + id[0].length, shaped })
    const cls = /^:::[\w-]+/.exec(s.slice(i))
    if (cls) i += cls[0].length
    space()
    if (s[i] === '&') {
      i++
      continue
    }
    const link = WORDED.exec(s.slice(i)) ?? LINK.exec(s.slice(i))
    if (!link) return
    i += link[0].length
    space()
    if (s[i] === '|') {
      const close = s.indexOf('|', i + 1)
      i = close < 0 ? s.length : close + 1
    }
  }
}

/** Every node the source writes, in order; a subgraph's own name is not one. */
export function flowNodes(source: string): NodeRef[] {
  const out: NodeRef[] = []
  source.split(/\r?\n/).forEach((text, k) => {
    const lead = text.length - text.trimStart().length
    const line = text.trim()
    if (!line || NO_NODE.test(line) || /^subgraph\b/.test(line)) return
    let at = lead
    for (const part of text.slice(lead).split(';')) {
      statement(part, at, k + 1, out)
      at += part.length + 1
    }
  })
  return out
}

/** The lines that speak of a node: where it is shaped first, then every other line naming it, in order. */
export function linesOf(nodes: NodeRef[], id: string): number[] {
  const mine = nodes.filter((n) => n.id === id)
  const first = mine.find((n) => n.shaped)?.line
  const lines = [...new Set(mine.map((n) => n.line))]
  return first === undefined ? lines : [first, ...lines.filter((l) => l !== first)]
}

/** The node a cursor at (`line`, `column`) speaks of: the one under it, else the first of its line; null on a line without one. */
export function nodeAt(nodes: NodeRef[], line: number, column = 0): string | null {
  const here = nodes.filter((n) => n.line === line)
  return (here.find((n) => column >= n.from && column <= n.to) ?? here[0])?.id ?? null
}

/** The kinds of step the house style draws (shared/flowTheme.ts); a decision is a node shaped as a diamond. */
export const STEP_KINDS = ['entry', 'screen', 'state', 'decision', 'system', 'finish'] as const
export type StepKind = (typeof STEP_KINDS)[number]

/** How many steps of each kind the flow holds: by `class a,b kind` and `a:::kind`, decisions by their `{…}` shape. */
export function flowCounts(source: string): Record<StepKind, number> {
  const kinds = new Map<string, Set<string>>()
  const add = (kind: string, id: string): void => void kinds.set(kind, (kinds.get(kind) ?? new Set()).add(id))
  for (const m of source.matchAll(/^\s*class\s+([^\s]+)\s+([\w-]+)\s*;?\s*$/gm)) for (const id of m[1].split(',')) add(m[2], id.trim())
  for (const m of source.matchAll(/([\p{L}\p{N}_]+)(?:[[({>][^\n]*?)?:::([\w-]+)/gu)) add(m[2], m[1])
  for (const n of flowNodes(source)) {
    const line = source.split(/\r?\n/)[n.line - 1]
    if (n.shaped && line[n.to] === '{' && line[n.to + 1] !== '{') add('decision', n.id)
  }
  return Object.fromEntries(STEP_KINDS.map((k) => [k, kinds.get(k)?.size ?? 0])) as Record<StepKind, number>
}

/**
 * The file's line Mermaid means by its `line` in an error: it reads the text without its front matter, its comment
 * lines — with the blank lines just above each, which its pattern takes along — and the blank lines leading it, so
 * its count runs behind the file's.
 */
export function sourceLine(source: string, parsed: number): number {
  const lines = source.split(/\r?\n/)
  let i = 0
  if (lines[0]?.trim() === '---') {
    const close = lines.findIndex((l, k) => k > 0 && l.trim() === '---')
    if (close > 0) i = close + 1
  }
  const comment = (l: string | undefined): boolean => l !== undefined && /^\s*%%(?!\{)./.test(l)
  const kept: number[] = []
  for (; i < lines.length; i++) {
    if (comment(lines[i])) continue
    if (!lines[i].trim()) {
      let next = i + 1
      while (next < lines.length && !lines[next].trim()) next++
      if (kept.length === 0 || comment(lines[next])) continue
    }
    kept.push(i + 1)
  }
  return kept[parsed - 1] ?? parsed
}
