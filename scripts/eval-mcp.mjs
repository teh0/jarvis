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
import { execFileSync } from 'node:child_process'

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

/** A plan's file: a mission's ticket's (« LAR-2 » → PLAN-2.md), else the ticket session's. */
const planFile = (a) => (a.ticket ? `PLAN-${/(\d+)\s*$/.exec(String(a.ticket))?.[1]}.md` : 'PLAN.md')

function call(name, a) {
  switch (name) {
    case 'ticket_read': {
      // A mission's ticket, by its id (« LAR-2 » is ticket 2 here): its file and its plan's.
      const n = /(\d+)\s*$/.exec(String(a.ticket ?? ''))?.[1]
      if (n) return `${read(`TICKET-${n}.md`) || '(the ticket is empty)'}${read(`PLAN-${n}.md`) ? `\n\n# Plan\n\n${read(`PLAN-${n}.md`)}` : ''}`
      const plan = read('PLAN.md')
      return `${read('TICKET.md')}${plan ? `\n\n# Plan\n\n${plan}` : ''}`
    }
    case 'ticket_write':
      if (a.ticket) return 'Written.'
      writeFileSync(at('TICKET.md'), `${a.body.trim()}\n`)
      return 'Written.'
    case 'plan_write':
      writeFileSync(at(planFile(a)), `${a.plan.trim()}\n`)
      return 'Plan written.'
    case 'plan_section':
      writeFileSync(at(planFile(a)), withSection(read(planFile(a)), a.section))
      return 'Section written.'
    case 'plan_check': {
      const next = ticked(read(planFile(a)), a.task, a.box)
      if (!next) return `No open box « ${a.box} » in task ${a.task}.`
      writeFileSync(at(planFile(a)), next)
      return 'Ticked.'
    }
    case 'ask':
      if (a.wait === false) return 'Asked: the card waits for the person; their answer will wake you.'
      return answers()
    case 'demo_plan':
      // As the real tool: an empty scenario is refused, never written over the last one.
      if (!(a.steps ?? []).length) return 'Refused: at least one step.'
      writeFileSync(at(a.ticket ? `DEMO-${/(\d+)\s*$/.exec(String(a.ticket))?.[1]}.md` : 'DEMO.md'), (a.steps ?? []).map((s, i) => `${i + 1}. [${s.surface ?? ''}] ${s.action} → ${s.expected}`).join('\n') + '\n')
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
        brief: a.brief ?? field(/^## Brief\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
        status: a.status ?? field(/^\*\*Statut\*\* : (.*)$/m),
        decisions: a.decisions ?? field(/^## Décisions\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
        learned: a.learned ?? field(/^## Appris\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
      }
      const rest = /^## Tickets[\s\S]*/m.exec(old)?.[0] ?? ''
      writeFileSync(at('MISSION.md'), `# Mission : ${m.title}\n\n**Statut** : ${m.status}\n\n## Brief\n${m.brief}\n\n## Décisions\n${m.decisions}\n\n## Appris\n${m.learned}\n\n${rest}`.trimEnd() + '\n')
      // At the go, as Jarvis does: the mission gets a branch of its own (here in the project's folder, the case's
      // only copy), which every step works on.
      const was = field(/^\*\*Statut\*\* : (.*)$/m)
      if (a.status === 'running' && !/running|en cours/.test(was)) {
        try {
          const g = (...args) => execFileSync('git', ['-C', CWD, ...args], { encoding: 'utf8' }).trim()
          const base = g('rev-parse', '--abbrev-ref', 'HEAD')
          g('switch', '-c', 'mission/1')
          return `On screen: the mission map. Its branch: mission/1, from ${base}, checked out here: every step works on it — name it in each step's brief.`
        } catch {
          /* a branch already there: as it was */
        }
      }
      return 'On screen: the mission map.'
    }
    case 'mission_read':
      return read('MISSION.md') || 'This session carries no mission yet.'
    case 'mission_ticket': {
      // One ticket of the map, kept in MISSION.md's « ## Tickets » for the judge, matched by position;
      // a precise one also in TICKET-<position>.md, as the steps read it.
      const n = Number(a.position)
      if (!n) return 'mission_ticket needs a position (from 1).'
      const old = read('MISSION.md')
      const head = old.includes('## Tickets') ? old.slice(0, old.indexOf('## Tickets')) : `${old.trimEnd()}\n\n`
      const blocks = new Map()
      for (const m of (/^## Tickets\n([\s\S]*)/m.exec(old)?.[1] ?? '').matchAll(/^### (\d+)\. (.*?)(?: — (.*))?\n([\s\S]*?)(?=^### \d+\.|$(?![\s\S]))/gm))
        blocks.set(Number(m[1]), { title: m[2].trim(), state: (m[3] ?? '').trim(), body: m[4].trim() })
      const was = blocks.get(n) ?? { title: '', state: '', body: '' }
      const status = a.status === 'waiting' && a.wait_text ? `waiting (${a.wait_kind ?? ''} : ${a.wait_text})` : a.status === 'dropped' && a.drop_reason ? `dropped (${a.drop_reason})` : a.status
      const parts = was.state.split(' · ')
      const detail = a.detail ?? (parts.length > 1 ? parts[0] : '')
      const before = parts[parts.length - 1]
      const state = [status ?? before.split(', étape')[0], a.step ? `étape : ${a.step}` : /étape : \S+/.exec(before)?.[0]].filter(Boolean).join(', ')
      blocks.set(n, { title: a.title ?? was.title, state: [detail, state].filter(Boolean).join(' · ') || was.state, body: a.body ?? was.body })
      const tickets = [...blocks.entries()].sort((x, y) => x[0] - y[0]).map(([k, t]) => `### ${k}. ${t.title} — ${t.state}\n${t.body}`).join('\n\n')
      writeFileSync(at('MISSION.md'), `${head}## Tickets\n\n${tickets}\n`)
      if (a.detail === 'precise' && a.body) writeFileSync(at(`TICKET-${n}.md`), `${a.body}\n`)
      return `On screen: ticket ${n} (LAR-${n}).`
    }
    case 'device': {
      // As Jarvis does (main/devices.ts): serve-sim streams a simulator, and its identifier comes back. Always the
      // evals' own simulator (EVAL_SIM_UDID), named: one already running for the person's work is never taken.
      if (a.platform === 'android') return 'No Android emulator in this test: say so, and check on iOS.'
      const udid = process.env.EVAL_SIM_UDID || '79715D4A-849F-4D4A-B783-B054EC5A18C4'
      try {
        const out = execFileSync('npx', ['-y', 'serve-sim@0.1.47', '--detach', '-q', '--port', '3190', udid], { encoding: 'utf8', timeout: 180000 })
        const line = out.split('\n').reverse().find((l) => l.trim().startsWith('{'))
        const device = (line && JSON.parse(line).device) || udid
        return `The device is on screen, in Jarvis's tool area beside the conversation. Its identifier: ${device}. Pass it to axe or adb.`
      } catch (e) {
        return `The device didn't start: ${String(e.message ?? e).split('\n')[0]}`
      }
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
