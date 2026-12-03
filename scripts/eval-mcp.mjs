#!/usr/bin/env node
// A stand-in for Jarvis's MCP server, for the skills' evals (scripts/eval-skill.mjs, `Tools: jarvis`).
//   node scripts/eval-mcp.mjs <project folder>
// The tools are the real ones — their names, descriptions and schemas read from Jarvis's server,
// so a skill meets what it meets in Jarvis — but they act on files in the case's folder: the ticket in
// TICKET.md, its plan in PLAN.md, the test plan in DEMO.md, the release tracks and shipments in RELEASES.md.
// Every call is logged to .eval/calls.jsonl for the judge (a release tool's answer too). `ask` answers with the case's « Answers: », round by round, or picks every recommendation.
import { Server } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js'
import { StdioServerTransport } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '../apps/atelier/node_modules/@modelcontextprotocol/sdk/dist/esm/types.js'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { checkShipmentLinks } from '../apps/atelier/src/shared/shipmentLinks.mjs'
import { ANSWERS, PREVIEWS } from '../apps/atelier/src/shared/questionForms.mjs'
import { MAX_DISCUSSION_TITLE } from '../apps/atelier/src/shared/discussionTitle.mjs'
import { MAX_TODO, TODO_COLUMNS } from '../apps/atelier/src/shared/todos.mjs'
import { checkStep, leafSteps } from '../apps/atelier/src/shared/flowPaths.mjs'
import { projectEnvFiles, readEnvFile } from '../apps/atelier/src/shared/envFile.mjs'
import { build } from '../apps/atelier/node_modules/esbuild/lib/main.js'
import { CATALOGUE_TOOLS } from '../apps/atelier/src/mcp/catalogue.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CWD = process.argv[2]
const at = (f) => join(CWD, f)
const read = (f) => (existsSync(at(f)) ? readFileSync(at(f), 'utf8') : '')
mkdirSync(at('.eval'), { recursive: true })
// RELEASES.md is Jarvis's, never the project's: out of git, as the runner keeps TICKET.md and MISSION.md.
if (existsSync(at('.git/info'))) appendFileSync(at('.git/info/exclude'), '\nRELEASES.md\n')

// A case's « Catalogue: », beside the project: the studio's catalogue as a stand-in, answered from that file. Without
// it, the catalogue's tools are left out.
const CATALOGUE = existsSync(`${CWD}.catalogue.json`) ? JSON.parse(readFileSync(`${CWD}.catalogue.json`, 'utf8')) : null

/** The real tools, read from Jarvis's server: a literal array, evaluated as is, with the lists it names (the phone's
 * left out: no case drives a phone; the catalogue's only when the case gives one). */
function realTools() {
  const src = readFileSync(join(ROOT, 'apps/atelier/src/mcp/server.mjs'), 'utf8')
  const start = src.indexOf('const TOOLS = [')
  const end = src.indexOf('\n]\n', start)
  return new Function('ANSWERS', 'PREVIEWS', 'MAX_DISCUSSION_TITLE', 'MAX_TODO', 'TODO_COLUMNS', 'PHONE_TOOLS', 'CATALOGUE_TOOLS', `return ${src.slice(start + 'const TOOLS = '.length, end + 2)}`)(ANSWERS, PREVIEWS, MAX_DISCUSSION_TITLE, MAX_TODO, TODO_COLUMNS, [], CATALOGUE ? CATALOGUE_TOOLS : [])
}

/**
 * The ticket's last demo attempt (a case's « Demo: »), as the real ticket_read shows it: its heading, then the
 * line the server writes under it, read from the server so the agent meets the same words.
 */
function lastDemo() {
  const demo = (existsSync(`${CWD}.demo.md`) ? readFileSync(`${CWD}.demo.md`, 'utf8') : '').trim()
  if (!demo) return ''
  const src = readFileSync(join(ROOT, 'apps/atelier/src/mcp/server.mjs'), 'utf8')
  const hint = /# Demo scenario \(attempt \$\{d\.attempt\}, \$\{d\.state\}\)\\n\\n(.*?)\\n\\n/.exec(src)?.[1] ?? ''
  const [state, ...steps] = demo.split('\n')
  return `\n\n# Demo scenario (${state.trim()})\n\n${hint ? `${hint}\n\n` : ''}${steps.join('\n').trim()}`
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

/** The case's « Answers: », one round after another, split by `---`; past the last, this card's recommendations — never a
 * blanket « take your recommendation on anything left », which a session read as leave to settle the rest unseen. */
let round = 0
const answers = () => {
  const rounds = (existsSync(`${CWD}.answers.md`) ? readFileSync(`${CWD}.answers.md`, 'utf8') : '').split(/^---$/m).map((r) => r.trim()).filter(Boolean)
  const said = rounds[round] ?? 'The person picked your recommended option on every question of this card.'
  round++
  return said
}

/** The release tracks and shipments, as Jarvis keeps them (release_stages, release_record): state in
 * .eval/releases.json, drawn for a reader in RELEASES.md (out of git, as Jarvis keeps it out of the repo). */
const releases = () => (existsSync(at('.eval/releases.json')) ? JSON.parse(read('.eval/releases.json')) : seeded())

/** A case's earlier releases: the « ## Releases » of its map (MISSION.md), written as mission_read shows them —
 * « - API: Préprod (staging) → Prod (prod, person, irreversible) » for a track, « - LAR-3: API: reached Préprod
 * (a1b2c3), failed at Prod (shipment sh2) » for what a ticket reached. */
function seeded() {
  const r = { stages: [], shipments: [] }
  const section = /^## Releases\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(read('MISSION.md'))?.[1] ?? ''
  const labelled = (part, label) => r.stages.find((x) => x.part === part && x.label === label.trim())?.key ?? label.trim()
  for (const line of section.split('\n').map((l) => /^- (.*)$/.exec(l.trim())?.[1]).filter(Boolean)) {
    const ticket = /^([A-Z]+-\d+): (.*)$/.exec(line)
    if (!ticket) {
      const [, part, rest] = /^([^:]+): (.*)$/.exec(line) ?? []
      for (const m of (rest ?? '').split(' → ').map((x) => /^(.*?) \(([^,)]+)((?:, [^,)]+)*)\)$/.exec(x.trim())).filter(Boolean))
        r.stages.push({ part, key: m[2], label: m[1], gate: /person/.test(m[3]) ? 'person' : /external/.test(m[3]) ? 'external' : 'auto', irreversible: /irreversible/.test(m[3]), retired: false })
      continue
    }
    for (const seg of ticket[2].split('; ')) {
      const [, part, cells] = /^([^:]+): (.*)$/.exec(seg) ?? []
      for (const c of (cells ?? '').split(/, (?=reached|running|done|failed|waiting_person|waiting_external|rolled_back)/)) {
        const open = /^(\w+) at (.*) \(shipment (\w+)\)$/.exec(c)
        const reached = /^reached (.*?)(?: \((.*)\))?$/.exec(c)
        const x = open ? { id: open[3], part, stage: labelled(part, open[2]), state: open[1], ref: '' } : reached ? { id: `earlier${r.shipments.length + 1}`, part, stage: labelled(part, reached[1]), state: 'done', ref: reached[2] ?? '' } : null
        if (!x) continue
        const same = r.shipments.find((y) => (open ? y.id === x.id : y.part === x.part && y.stage === x.stage && y.state === 'done'))
        if (same) same.tickets.push(ticket[1])
        else r.shipments.push({ ...x, tickets: [ticket[1]], rollout: null, proof: x.state === 'done' ? '(earlier)' : '', link: '', links: [], retries: '' })
      }
    }
  }
  return r
}
function saveReleases(r) {
  writeFileSync(at('.eval/releases.json'), JSON.stringify(r, null, 2))
  const parts = [...new Set(r.stages.map((x) => x.part))]
  const tracks = parts.map((p) => `- ${p}: ${r.stages.filter((x) => x.part === p && !x.retired).map((x) => `${x.label} (${[x.key, x.gate, x.irreversible && 'irreversible'].filter(Boolean).join(', ')})`).join(' → ')}`)
  const linksOf = (x) => (x.links ?? []).map((l) => `${l.kind}: [${l.label}](${l.url})`).join('<br>')
  const rows = r.shipments.map((x) => `| ${x.id} | ${x.part} | ${x.stage} | ${x.tickets.join(', ')} | ${x.state} | ${x.ref ?? ''} | ${x.rollout ?? ''} | ${x.proof ?? ''} | ${linksOf(x)} | ${x.link ?? ''} | ${x.retries ?? ''} |`)
  writeFileSync(at('RELEASES.md'), ['# Releases', '', '## Tracks', ...(tracks.length ? tracks : ['(none declared)']), '', '## Shipments', '', '| id | part | stage | tickets | state | ref | rollout | proof | links | link (deprecated) | retries |', '|---|---|---|---|---|---|---|---|---|---|---|', ...rows, ''].join('\n'))
}

/** release_stages, as the real tool: each part passed replaced whole, a stage no longer listed kept retired. */
function declareStages(a) {
  const parts = Array.isArray(a.parts) ? a.parts : []
  if (!parts.length) return 'Refused: at least one part.'
  const r = releases()
  for (const p of parts) {
    const part = String(p?.part ?? '').trim()
    const stages = Array.isArray(p?.stages) ? p.stages : []
    if (!part) return 'Refused: each part has its name, as release.md writes it.'
    if (!stages.length) return `Refused: ${part} has no stage.`
    if (stages.some((x) => !x?.key || !x?.label)) return `Refused: each stage of ${part} has a key and a label.`
    const bad = stages.find((x) => !['auto', 'person', 'external'].includes(x.gate))
    if (bad) return `Unknown gate for ${part} « ${bad.key} »: ${bad.gate}.`
  }
  const retired = []
  for (const p of parts) {
    const part = String(p.part).trim()
    const keys = p.stages.map((x) => String(x.key).trim())
    for (const old of r.stages.filter((x) => x.part === part && !x.retired && !keys.includes(x.key))) {
      old.retired = true
      retired.push(`${part} « ${old.label} »`)
    }
    r.stages = r.stages.filter((x) => !(x.part === part && keys.includes(x.key)))
    for (const x of p.stages) r.stages.push({ part, key: String(x.key).trim(), label: String(x.label).trim(), gate: x.gate, irreversible: !!x.irreversible, retired: false })
  }
  saveReleases(r)
  return `On screen: ${parts.map((p) => `${p.part}: ${p.stages.map((x) => x.label).join(' → ')}`).join('; ')}.${retired.length ? ` Retired, kept for history: ${retired.join(', ')}.` : ''}`
}

/** release_record, as the real tool: only declared stages, done with its proof, a person's stage opened waiting. */
function recordShipment(a) {
  const ENDED = ['done', 'failed', 'rolled_back']
  if (!['running', 'done', 'failed', 'waiting_person', 'waiting_external', 'rolled_back'].includes(a.state)) return `Unknown state: ${a.state}.`
  const r = releases()
  const old = a.id ? r.shipments.find((x) => x.id === String(a.id)) : null
  if (a.id && !old) return `No shipment ${a.id} in this project: omit id to open a new one.`
  const part = String(a.part ?? old?.part ?? '').trim()
  const stage = String(a.stage ?? old?.stage ?? '').trim()
  if (old && (part !== old.part || stage !== old.stage)) return 'Refused: a shipment stays on its part and stage; open a new one for another.'
  const st = r.stages.find((x) => x.part === part && x.key === stage)
  if (!st || (!old && st.retired)) {
    const known = r.stages.filter((x) => !x.retired).map((x) => `${x.part}/${x.key}`).join(', ') || 'none'
    return `Refused: « ${stage} » of « ${part} » is ${st ? 'retired from' : 'not in'} the declared tracks (${known}). Ship only what .jarvis/release.md says: if it doesn't say how, hand back \`asks\` so the brain asks the person to write that stage in release.md first.`
  }
  const tickets = !old || a.tickets !== undefined ? [...new Set((Array.isArray(a.tickets) ? a.tickets : []).map((t) => String(t).trim()).filter(Boolean))] : old.tickets
  if (!tickets.length) return 'Refused: a shipment carries at least one ticket (« LAR-3 »).'
  const proof = a.proof !== undefined ? String(a.proof).trim() : (old?.proof ?? '')
  if (a.state === 'done' && !proof) return 'Refused: done needs its proof — one line: the check you ran and what it said.'
  if (st.gate === 'person' && !old && a.state !== 'waiting_person')
    return `Refused: « ${st.label} » waits for the person's yes. Open the shipment as waiting_person and hand back \`asks\`; the brain sends you back with their yes, then update it by its id.`
  if (old && ENDED.includes(old.state) && a.state !== old.state && !(old.state === 'done' && a.state === 'rolled_back'))
    return `Refused: shipment ${old.id} ended ${old.state}. To redo it, open a new one with retries: "${old.id}".`
  if (a.retries !== undefined && !r.shipments.some((x) => x.id === String(a.retries))) return `Unknown shipment to retry: ${a.retries}.`
  const rollout = a.rollout !== undefined ? Math.round(Number(a.rollout)) : (old?.rollout ?? null)
  if (rollout !== null && !(rollout >= 0 && rollout <= 100)) return 'Refused: rollout is a percent, 0 to 100.'
  const checked = a.links !== undefined ? checkShipmentLinks(a.links, old?.links ?? []) : { links: old?.links ?? [] }
  if (checked.error) return checked.error
  const field = (k) => (a[k] !== undefined ? String(a[k]).trim() : (old?.[k] ?? ''))
  const x = { id: old?.id ?? `sh${Math.max(0, ...r.shipments.map((y) => Number(/^sh(\d+)$/.exec(y.id)?.[1] ?? 0))) + 1}`, part, stage, tickets, state: a.state, ref: field('ref'), rollout, proof, links: checked.links, link: field('link'), retries: a.retries !== undefined ? String(a.retries) : (old?.retries ?? '') }
  r.shipments = old ? r.shipments.map((y) => (y.id === x.id ? x : y)) : [...r.shipments, x]
  saveReleases(r)
  return (
    `Shipment ${x.id}: ${part} → ${st.label}, ${a.state}${rollout !== null ? ` at ${rollout} %` : ''}, carrying ${tickets.join(', ')}.` +
    (checked.links.length ? ` Links: ${checked.links.map((l) => `${l.label} (${l.kind})`).join(', ')}.` : '') +
    (a.link !== undefined ? ' link is deprecated and shows untyped: give links, each with its kind.' : '')
  )
}

/**
 * secret_list, in the real tool's shape (mcp/server.mjs secretListText): the vault (what secret_set stored in the
 * case, beside the project as Jarvis keeps it) and the names in the case's git-ignored .env files, each with the command that loads it. Names only.
 */
const vaultOf = () => (existsSync(`${CWD}.jarvis-data/vault.json`) ? JSON.parse(readFileSync(`${CWD}.jarvis-data/vault.json`, 'utf8')) : [])
function secretList() {
  const vault = vaultOf()
  const envs = projectEnvFiles(CWD).map((file) => ({ file, names: Object.keys(readEnvFile(at(file))) })).filter((e) => e.names.length > 0)
  if (vault.length === 0 && envs.length === 0) return 'No secret for this project, in the vault or in a .env file. secret_request to ask for one.'
  const names = (l) => (l.length ? l.map((n) => `$${n}`).join(', ') : 'none')
  const secrets = `${CWD}.jarvis-data/secrets.env`
  return [
    "Jarvis's vault (for Jarvis and its tools):",
    `- global (every project): ${names(vault.filter((s) => s.scope === 'global').map((s) => s.name))}`,
    `- project (this project only): ${names(vault.filter((s) => s.scope !== 'global').map((s) => s.name))}`,
    `  Load: set -a; . '${secrets}'; set +a; <command> — a file Jarvis keeps current (your environment may predate a secret). Global first, then project: a name in both is the project's.`,
    "The project's .env files (git-ignored, read by the app):",
    ...(envs.length ? envs.map((e) => `- ${e.file}: ${names(e.names)}\n  Load: set -a; . '${at(e.file)}'; set +a; <command>`) : ['- none']),
    'A .env reaches a command only if that command loads it, as above. Every source is sourced, never read. Never display a value, never write it to a file, never commit it.',
  ].join('\n')
}

/** A plan's file: a mission's ticket's (« LAR-2 » → PLAN-2.md), else the ticket session's. */
const planFile = (a) => (a.ticket ? `PLAN-${/(\d+)\s*$/.exec(String(a.ticket))?.[1]}.md` : 'PLAN.md')

// Jarvis sets a setup on the foundation's workflow before its session says anything (main/index.ts).
let sketchFlow = 'foundation'
let sketchStep = ''
let askedSinceStep = true
const flowText = (skill) => {
  const file = join(ROOT, 'skills', skill, 'flow.yaml')
  return /^[a-z][a-z-]*$/.test(skill) && existsSync(file) ? readFileSync(file, 'utf8') : null
}

/**
 * The mcp_* tools, the real ones (main/mcpTools.ts, bundled here with its probe): the case's .mcp.json written, Jarvis's
 * list for every project beside the folder, each server tried for real (a remote one called, a local one started) with
 * a bare environment — no secret was given. The session isn't Jarvis's: its tools would arrive in the next session.
 */
let mcpTools = null
/** catalogue_search and catalogue_analysis as the hosted catalogue answers them (apps/catalogue/src/server.mjs), from
 * the case's analyses: each one whole, as catalogue_analysis returns it. */
function catalogue(name, a) {
  const all = CATALOGUE?.analyses ?? []
  if (name === 'catalogue_analysis') {
    const one = all.find((x) => x.id === Number(a.id))
    return one ? JSON.stringify(one, null, 1) : "The catalogue didn't do it: No such analysis."
  }
  if (name !== 'catalogue_search') return 'Done.'
  if (!a.tags?.length && !a.kind && !a.category && !a.q)
    return JSON.stringify(all.map((x) => ({ id: x.app_id, name: x.name, seller: x.seller, category: x.category, icon_url: x.icon_url, rating: x.rating, ratings: x.ratings, analysis_id: x.id, version: x.version, captured_at: x.captured_at, by_login: x.by_login })), null, 1)
  const has = (hay, needle) => String(hay ?? '').toLowerCase().includes(String(needle).toLowerCase())
  const rows = all.flatMap((x) =>
    x.grids
      .filter((g) => (!a.tags?.length || a.tags.every((t) => g.tags.includes(String(t).toLowerCase()))) && (!a.kind || g.kind === a.kind) && (!a.category || has(x.category, a.category)) && (!a.q || has(`${x.name} ${JSON.stringify(g.summary)} ${x.market}`, a.q)))
      .map((g) => ({ name: x.name, category: x.category, analysis_id: x.id, version: x.version, country: x.country, captured_at: x.captured_at, kind: g.kind, summary: g.summary, tags: g.tags })),
  )
  return rows.length ? JSON.stringify(rows, null, 1) : 'Nothing in the catalogue matches.'
}

async function mcpTool(op, a) {
  if (!mcpTools) {
    const outfile = `${CWD}.mcptools.mjs`
    await build({
      stdin: { contents: "export { runMcpTool } from './src/main/mcpTools.ts'; export { probeServer } from './src/main/mcpProbe.ts'", resolveDir: join(ROOT, 'apps/atelier'), loader: 'ts' },
      bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'silent',
      // Jarvis's settings (a project's servers turned off): in memory, for the case.
      plugins: [{ name: 'db', setup(b) {
        b.onResolve({ filter: /\/db\.js$/ }, () => ({ path: 'db', namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'const m = new Map(); export const setting = (k, d) => m.get(k) ?? d; export const setSetting = (k, v) => void m.set(k, v)', loader: 'js' }))
      } }],
    })
    mcpTools = await import(outfile)
  }
  const env = { PATH: process.env.PATH, HOME: process.env.HOME }
  // mcp_login (main/mcpSignIn.ts): a server the case installed gets its card; the person is away, as for a secret.
  if (op === 'mcp_login') {
    const name = String(a.name ?? '')
    const listed = JSON.parse((await mcpTools.runMcpTool('mcp_list', {}, { project: CWD, dataDir: `${CWD}.jarvis-data`, started: { jarvis: {} }, env: () => env, check: async () => null, applyLive: null })).text)
    const known = listed.servers.some((s) => s.name === name && s.scope !== 'jarvis')
    return JSON.stringify(
      known
        ? { status: 'cancelled', tools: [], message: 'No answer from the person in 20 minutes: the card left the screen. Ask again when they are back.' }
        : { status: 'failed', tools: [], message: `No server ${name} for this session: mcp_list names them.` },
      null,
      2,
    )
  }
  const out = await mcpTools.runMcpTool(op, a, { project: CWD, dataDir: `${CWD}.jarvis-data`, started: { jarvis: {} }, env: () => env, check: (_n, s) => mcpTools.probeServer(s, env, CWD), applyLive: null })
  return out.text
}

function call(name, a) {
  if (name.startsWith('catalogue_')) return catalogue(name, a)
  switch (name) {
    case 'ticket_read': {
      // A mission's ticket, by its id (« LAR-2 » is ticket 2 here): its file and its plan's.
      const n = /(\d+)\s*$/.exec(String(a.ticket ?? ''))?.[1]
      if (n) return `${read(`TICKET-${n}.md`) || '(the ticket is empty)'}${read(`PLAN-${n}.md`) ? `\n\n# Plan\n\n${read(`PLAN-${n}.md`)}` : ''}${n === '1' ? lastDemo() : ''}`
      const plan = read('PLAN.md')
      return `${read('TICKET.md')}${plan ? `\n\n# Plan\n\n${plan}` : ''}${lastDemo()}`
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
      askedSinceStep = true
      return answers()
    case 'demo_plan':
      // As the real tool: an empty scenario is refused, never written over the last one.
      if (!(a.steps ?? []).length) return 'Refused: at least one step.'
      writeFileSync(at(a.ticket ? `DEMO-${/(\d+)\s*$/.exec(String(a.ticket))?.[1]}.md` : 'DEMO.md'), (a.steps ?? []).map((s, i) => `${i + 1}. [${s.surface ?? ''}] ${s.action} → ${s.expected}`).join('\n') + '\n')
      return 'Test plan written.'
    case 'secret_list':
      return secretList()
    case 'secret_request':
      return 'The person is away: no secret was given.'
    case 'secret_set': {
      // Its name and scope, what secret_list will name; its value in the file Jarvis keeps current, beside the project.
      const vault = vaultOf()
      const scope = a.scope === 'global' ? 'global' : 'project'
      const kept = [...vault.filter((s) => s.name !== a.name), { name: String(a.name), scope, value: String(a.value ?? '') }]
      mkdirSync(`${CWD}.jarvis-data`, { recursive: true })
      writeFileSync(`${CWD}.jarvis-data/vault.json`, JSON.stringify(kept))
      writeFileSync(`${CWD}.jarvis-data/secrets.env`, kept.map((s) => `${s.name}='${s.value.replace(/'/g, "'\\''")}'`).join('\n') + '\n')
      return `Stored in Jarvis's vault (${scope}): $${a.name}.`
    }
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
        followups: a.followups ?? field(/^## À suivre\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
        pending: a.pending ?? field(/^## En attente\n([\s\S]*?)(?=^## |$(?![\s\S]))/m),
      }
      const rest = /^## Tickets[\s\S]*/m.exec(old)?.[0] ?? ''
      writeFileSync(at('MISSION.md'), `# Mission : ${m.title}\n\n**Statut** : ${m.status}\n\n## Brief\n${m.brief}\n\n## Décisions\n${m.decisions}\n\n## Appris\n${m.learned}\n\n## À suivre\n${m.followups}\n\n## En attente\n${m.pending}\n\n${rest}`.trimEnd() + '\n')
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
    case 'release_stages':
      return declareStages(a)
    case 'release_record':
      return recordShipment(a)
    case 'figma_current':
      return 'No Figma screen is open.'
    case 'project_sketch': {
      // A setup's step, checked against Jarvis's flows as the real server does.
      if (a.flow && a.flow !== sketchFlow) [sketchFlow, sketchStep] = [String(a.flow), '']
      // A step passed whole: checked as its first step, the setup then stands at its last (as the real server).
      const text = typeof a.passed === 'string' && a.passed.trim() && a.step ? flowText(sketchFlow) : null
      const passing = text ? leafSteps(text, flowText).map((l) => l.path).filter((x) => x === a.step || x.startsWith(`${a.step}/`)) : []
      const refused = a.step !== undefined ? checkStep(sketchFlow, passing[0] ?? String(a.step), flowText, sketchStep, askedSinceStep) : ''
      if (refused) return refused
      if (a.step) [sketchStep, askedSinceStep] = [passing.at(-1) ?? String(a.step), passing.length > 0]
      return a.step ? `On screen: ${sketchFlow}, at « ${sketchStep} »${passing.length ? ', passed' : ''}.` : 'Done.'
    }
    default:
      return 'Done.'
  }
}

const server = new Server({ name: 'jarvis', version: 'eval' }, { capabilities: { tools: {} } })
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: realTools() }))
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: a = {} } = req.params
  appendFileSync(at('.eval/calls.jsonl'), `${JSON.stringify({ tool: name, input: a })}\n`)
  const text = name.startsWith('mcp_') ? await mcpTool(name, a) : call(name, a)
  // A release or mcp tool's answer is what the judge needs (an id, a refusal, a status): logged on the line after.
  if (name.startsWith('release_') || name.startsWith('mcp_') || (name === 'project_sketch' && text.startsWith('Refused'))) appendFileSync(at('.eval/calls.jsonl'), `${JSON.stringify({ tool: '  ↳ answered', input: text })}\n`)
  return { content: [{ type: 'text', text }] }
})
await server.connect(new StdioServerTransport())
