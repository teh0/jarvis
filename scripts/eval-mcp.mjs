#!/usr/bin/env node
// A stand-in for Jarvis's MCP server, for the skills' evals (scripts/eval-skill.mjs, `Tools: jarvis`).
//   node scripts/eval-mcp.mjs <project folder>
// The tools are the real ones — their names, descriptions and schemas read from the atelier's server,
// so a skill meets what it meets in Jarvis — but they act on files in the case's folder: the ticket in
// TICKET.md, its plan in PLAN.md, the test plan in DEMO.md. Every call is logged to .eval/calls.jsonl
// for the judge. `ask` answers with the case's « Answers: », round by round, or picks every recommendation.
import { Server } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js'
import { StdioServerTransport } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/types.js'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CWD = process.argv[2]
const at = (f) => join(CWD, f)
const read = (f) => (existsSync(at(f)) ? readFileSync(at(f), 'utf8') : '')
mkdirSync(at('.eval'), { recursive: true })

/** The real tools, read from the atelier's server: a literal array, evaluated as is. */
function realTools() {
  const src = readFileSync(join(ROOT, 'apps/atelier/src/mcp/server.mjs'), 'utf8')
  const start = src.indexOf('const TOOLS = [')
  const end = src.indexOf('\n]\n', start)
  return new Function(`return ${src.slice(start + 'const TOOLS = '.length, end + 2)}`)()
}

/** plan_section: a part replaced by its heading line, or added (a task after the last task). */
function withSection(plan, section) {
  const head = section.split('\n')[0].trim()
  const task = /^###\s+Task\s+(\d+)/i.exec(head)?.[1]
  const lines = plan.split('\n')
  const level = head.startsWith('### ') ? 3 : 2
  const i = lines.findIndex((l) => (task ? new RegExp(`^###\\s+Task\\s+${task}\\b`, 'i').test(l) : l.trim() === head))
  if (i === -1) return `${plan.trim()}\n\n${section.trim()}\n`.trimStart()
  let j = i + 1
  while (j < lines.length && !(lines[j].startsWith('## ') || (level === 3 && lines[j].startsWith('### ')))) j++
  return [...lines.slice(0, i), section.trim(), '', ...lines.slice(j)].join('\n').replace(/\n{3,}/g, '\n\n')
}

/** plan_check: the first open box of the task that starts with those words. */
function ticked(plan, task, box) {
  const lines = plan.split('\n')
  let inTask = false
  for (let k = 0; k < lines.length; k++) {
    if (/^###\s/.test(lines[k])) inTask = new RegExp(`^###\\s+Task\\s+${task}\\b`, 'i').test(lines[k])
    if (inTask && lines[k].startsWith('- [ ] ') && lines[k].slice(6).toLowerCase().startsWith(box.toLowerCase().slice(0, 12))) {
      lines[k] = lines[k].replace('- [ ] ', '- [x] ')
      return lines.join('\n')
    }
  }
  return null
}

/** The case's « Answers: », one round after another, split by `---`; past the last, every recommendation. */
let round = 0
const answers = () => {
  const rounds = read('.eval/answers.md').split(/^---$/m).map((r) => r.trim()).filter(Boolean)
  const said = rounds[round] ?? (rounds.length ? 'The person has nothing to add: take your recommendation on anything left.' : 'The person picked your recommended option on every question.')
  round++
  return said
}

function call(name, a) {
  switch (name) {
    case 'ticket_read': {
      const plan = read('PLAN.md')
      return `${read('TICKET.md')}${plan ? `\n\n# Plan\n\n${plan}` : ''}`
    }
    case 'ticket_write':
      if (a.ticket) return 'Written.'
      writeFileSync(at('TICKET.md'), `${a.body.trim()}\n`)
      return 'Written.'
    case 'plan_write':
      writeFileSync(at('PLAN.md'), `${a.plan.trim()}\n`)
      return 'Plan written.'
    case 'plan_section':
      writeFileSync(at('PLAN.md'), withSection(read('PLAN.md'), a.section))
      return 'Section written.'
    case 'plan_check': {
      const next = ticked(read('PLAN.md'), a.task, a.box)
      if (!next) return `No open box « ${a.box} » in task ${a.task}.`
      writeFileSync(at('PLAN.md'), next)
      return 'Ticked.'
    }
    case 'ask':
      if (a.wait === false) return 'Asked: the card waits for the person; their answer will wake you.'
      return answers()
    case 'demo_plan':
      // As the real tool: an empty scenario is refused, never written over the last one.
      if (!(a.steps ?? []).length) return 'Refused: at least one step.'
      writeFileSync(at('DEMO.md'), (a.steps ?? []).map((s, i) => `${i + 1}. [${s.surface ?? ''}] ${s.action} → ${s.expected}`).join('\n') + '\n')
      return 'Test plan written.'
    case 'secret_list':
      return 'No secret stored for this project.'
    case 'secret_request':
      return 'The person is away: no secret was given.'
    case 'board_read':
      return read('.eval/board.md') || 'The board holds only the ticket this session carries.'
    case 'ticket_create': {
      // A card added to the board the case gave, numbered after the last one.
      const board = read('.eval/board.md')
      const n = Math.max(0, ...[...board.matchAll(/n°(\d+)/g)].map((m) => Number(m[1]))) + 1
      const waits = Array.isArray(a.blocked_by) && a.blocked_by.length ? ` — waits on ${a.blocked_by.join(', ')}` : ''
      writeFileSync(at('.eval/board.md'), `${board}\n- n°${n} « ${a.title ?? (a.body ?? '').split('\n')[0]} » — ${a.start && !waits ? 'working' : 'ready'}${waits}\n`)
      return `Ticket n°${n} created${a.start ? ' and started' : ''}.`
    }
    case 'mission_write': {
      // The map Jarvis would draw, kept in MISSION.md for the judge: its head replaced, its tickets kept.
      const old = read('MISSION.md')
      const field = (re) => (re.exec(old)?.[1] ?? '').trim()
      const m = {
        title: a.title ?? field(/^# Mission : (.*)$/m),
        goal: a.goal ?? field(/^\*\*But\*\* : (.*)$/m),
        status: a.status ?? field(/^\*\*Statut\*\* : (.*)$/m),
        decisions: a.decisions ?? field(/^## Décisions\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
        learned: a.learned ?? field(/^## Appris\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
      }
      const rest = /^## Tickets[\s\S]*/m.exec(old)?.[0] ?? ''
      writeFileSync(at('MISSION.md'), `# Mission : ${m.title}\n\n**But** : ${m.goal}\n**Statut** : ${m.status}\n\n## Décisions\n${m.decisions}\n\n## Appris\n${m.learned}\n\n${rest}`.trimEnd() + '\n')
      return 'On screen: the mission map.'
    }
    case 'figma_current':
      return 'No Figma screen is open.'
    default:
      return 'Done.'
  }
}

const server = new Server({ name: 'atelier', version: 'eval' }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: realTools() }))
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: a = {} } = req.params
  appendFileSync(at('.eval/calls.jsonl'), `${JSON.stringify({ tool: name, input: a })}\n`)
  return { content: [{ type: 'text', text: call(name, a) }] }
})
await server.connect(new StdioServerTransport())
