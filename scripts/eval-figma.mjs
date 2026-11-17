#!/usr/bin/env node
// A stand-in for Framelink (figma-developer-mcp, as main/figmaAccounts.ts starts it: `--skip-image-downloads`), for the
// skills' evals (scripts/eval-skill.mjs, a case's `Figma: <file>`).
//   node scripts/eval-figma.mjs <project folder>
// It answers `get_figma_data` from `<project folder>.figma.json` — a Figma file as a tree of nodes, its named styles —
// in Framelink's own « tree » output (its NAME, GLOBAL_VARS, COMPONENTS, NODES), honouring `nodeId` and `depth`. Every
// call is logged to .eval/calls.jsonl for the judge. Variables are never in it: Figma's REST API gives them only on
// Enterprise plans, so Framelink doesn't either.
import { Server } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js'
import { StdioServerTransport } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/types.js'
import { stringify } from '../apps/atelier/node_modules/yaml/dist/index.js'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const CWD = process.argv[2]
const FILE = JSON.parse(readFileSync(`${CWD}.figma.json`, 'utf8'))
mkdirSync(join(CWD, '.eval'), { recursive: true })

// Framelink 0.13.2's own words and schema.
const TOOL = {
  name: 'get_figma_data',
  description: 'Get comprehensive Figma file data including layout, content, visuals, and component information',
  inputSchema: {
    type: 'object',
    properties: {
      fileKey: { type: 'string', description: 'The key of the Figma file to fetch, often found in a provided URL like figma.com/(file|design)/<fileKey>/...' },
      nodeId: { type: 'string', description: "The ID of the node to fetch, often found as URL parameter node-id=<nodeId>, always use if provided. Use format '1234:5678' for a standard node." },
      depth: { type: 'number', description: 'OPTIONAL. Do NOT use unless explicitly requested by the user. Controls how many levels deep to traverse the node tree.' },
    },
    required: ['fileKey'],
  },
  annotations: { readOnlyHint: true },
}

const find = (nodes, id) => {
  for (const n of nodes) {
    if (n.id === id) return n
    const inner = find(n.children ?? [], id)
    if (inner) return inner
  }
  return null
}

/** The tree as Framelink writes it: one line a node, its styles moved to GLOBAL_VARS (a named style by its name). */
function tree(name, roots, depth) {
  const vars = {}
  let raw = 0
  const ref = (v, prefix) => {
    if (typeof v === 'string' && FILE.styles?.[v] !== undefined) {
      vars[v] = FILE.styles[v]
      return v
    }
    // A value met twice is one variable, as Framelink dedupes them.
    const same = Object.keys(vars).find((k) => k.startsWith(`${prefix}_`) && JSON.stringify(vars[k]) === JSON.stringify(v))
    if (same) return same
    const id = `${prefix}_${(++raw).toString(36).toUpperCase().padStart(6, '0')}`
    vars[id] = v
    return id
  }
  const q = (s) => JSON.stringify(s)
  const lines = ['NODES:']
  const walk = (n, level) => {
    const parts = [`[${n.type}]`]
    if (n.name !== undefined) parts.push(q(n.name))
    parts.push(`#${n.id}`)
    if (n.layout) parts.push(`layout=${ref(n.layout, 'layout')}`)
    if (n.fills) parts.push(`fills=${ref(n.fills, 'fill')}`)
    if (n.strokes) parts.push(`strokes=${ref(n.strokes, 'stroke')}`)
    if (n.borderRadius) parts.push(`borderRadius=${n.borderRadius}`)
    if (n.componentId) parts.push(`componentId=${n.componentId}`)
    if (n.textStyle) parts.push(`textStyle=${ref(n.textStyle, 'style')}`)
    if (n.text !== undefined) parts.push(`text=${q(n.text)}`)
    lines.push(`${'  '.repeat(level)}${parts.join(' ')}`)
    if (depth === undefined || level + 1 < depth) for (const c of n.children ?? []) walk(c, level + 1)
  }
  for (const r of roots) walk(r, 0)
  const out = [`NAME: ${q(name)}`]
  if (Object.keys(vars).length) out.push(`\nGLOBAL_VARS:\n${stringify(vars).trimEnd()}`)
  if (Object.keys(FILE.components ?? {}).length) out.push(`COMPONENTS:\n${stringify(FILE.components).trimEnd()}`)
  out.push(lines.join('\n'))
  return out.join('\n')
}

function getFigmaData(a) {
  if (a.fileKey !== FILE.key)
    return `Error fetching file: Failed to make request to Figma API endpoint '/files/${a.fileKey}': Request failed with status 404: Not found`
  const id = a.nodeId ? String(a.nodeId).replace(/-/g, ':') : ''
  if (!id) return tree(FILE.name, FILE.document, a.depth)
  const node = find(FILE.document, id)
  if (!node)
    return `Error fetching file: Node ${id} was not found in the Figma file. Likely causes: (1) The source URL was a /proto/, /figjam/, /slides/, /board/, or /deck/ link — only /design/ and /file/ URLs are supported by the Figma REST API. (2) The node is inside a Figma branch. (3) The link is stale or the node was deleted. Ask the user for a fresh /design/ URL pointing to the specific frame.`
  return tree(FILE.name, [node], a.depth)
}

const server = new Server({ name: 'framelink', version: 'eval' }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [TOOL] }))
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: a = {} } = req.params
  appendFileSync(join(CWD, '.eval', 'calls.jsonl'), `${JSON.stringify({ tool: `figma:${name}`, input: a })}\n`)
  const text = name === 'get_figma_data' ? getFigmaData(a) : `Unknown tool ${name}`
  return { content: [{ type: 'text', text }], ...(text.startsWith('Error') && { isError: true }) }
})
await server.connect(new StdioServerTransport())
