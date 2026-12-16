#!/usr/bin/env node
/**
 * Jarvis's MCP server (named `jarvis` for the sessions: its tools are `mcp__jarvis__…`).
 *
 * It gives a session Jarvis's tools: its mission's map and tickets, their plans and demos, the
 * screens it shows the person. A session only reaches its own mission's tickets: the session is
 * passed as an argument at launch, never chosen by the agent, and the rules are enforced here.
 *
 * It runs in a separate node process, launched by the session through its
 * .mcp.json. Hence no dependency on the atelier: it only shares the SQLite
 * database, and the few rules of shared/ written in plain JavaScript for it
 * (shared/*.mjs).
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'
import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync, readdirSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { homedir } from 'node:os'
// The one rule for a shipment's links, shared with the screen (bundled with this file by build:mcp).
import { checkShipmentLinks, shipmentLinksOf } from '../shared/shipmentLinks.mjs'
import { ANSWERS, missingShown, PREVIEWS } from '../shared/questionForms.mjs'
import { checkDone, checkStep, leafSteps } from '../shared/flowPaths.mjs'
import { fileURLToPath } from 'node:url'
import { baseBranchOf } from '../shared/foundationBase.mjs'
import { linkEnvs } from '../shared/envLinks.mjs'
import { envFileTarget, projectEnvFiles, readEnvFile } from '../shared/envFile.mjs'
import { GLOBAL, scopeOf } from '../shared/vault.mjs'
import { seal, SEAL_KEY_SETTING } from '../shared/sealed.mjs'
import { committedAfterCode, tickBox } from '../shared/planBoxes.mjs'
import { checkGalleryItem, insertGalleryItem, MAX_GALLERY_BYTES } from '../shared/gallery.mjs'
import { checkDiscussionTitle, discussionTitle, MAX_DISCUSSION_TITLE } from '../shared/discussionTitle.mjs'
import { insertTodo, MAX_TODO, TODO_COLUMNS } from '../shared/todos.mjs'
import { PHONE_TOOL_NAMES, PHONE_TOOLS, phoneTools } from './phone.mjs'
import { CATALOGUE_TOOL_NAMES, CATALOGUE_TOOLS, catalogueTools } from './catalogue.mjs'

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? '' : (process.argv[i + 1] ?? '')
}

/** The session's folder id (`discussion-<project>`): its questions, its requests to the screen. */
const TICKET = arg('ticket')
const PHASE = arg('phase') || 'discussion'
const SESSION = arg('session')
const DB_PATH = arg('db')
/** A discussion's project (its repo path). */
const PROJECT = arg('project')

const WORKTREES = arg('worktrees')
if (!TICKET || !DB_PATH) {
  console.error("atelier-mcp : --ticket et --db sont requis")
  process.exit(2)
}

const db = new DatabaseSync(DB_PATH)

/** Whether an `ask` was answered since the setup's last step was declared: a gate is left only once the person chose. A
 *  session that restarts starts asked, so it's never stuck. */
let askedSinceStep = true

/** Jarvis's skills, where their flow.yaml are: the plugin beside the bundled server, else the repo around src/mcp. */
const SKILLS = [join(dirname(fileURLToPath(import.meta.url)), '..', 'plugin', 'skills'), join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'skills')].find((d) => existsSync(d)) ?? ''
const flowText = (skill) => {
  const file = join(SKILLS, skill, 'flow.yaml')
  return SKILLS && /^[a-z][a-z-]*$/.test(skill) && existsSync(file) ? readFileSync(file, 'utf8') : null
}


const now = () => new Date().toISOString()

/** The ticket as it reads: its request, then its plan. */
function renderTicket(id) {
  const t = db.prepare('select body, plan from ticket where id = ?').get(id) ?? null
  if (!t) return "This ticket doesn't exist."
  /* The plan lives apart from the request (its own tab), but whoever reads the
     ticket reads both: the request first, then the plan. */
  const body = t.plan?.trim() ? `${t.body || ''}\n\n# Plan\n\n${t.plan.trim()}\n` : t.body
  return body || ''
}


/** A ticket of the session's project, from « BAS-2 » or « 2 »; null if the board has none. */
const projectTicket = (ref) => {
  const home = PROJECT
  const n = Number(/(\d+)\s*$/.exec(String(ref ?? '').trim())?.[1] ?? NaN)
  if (!home || !Number.isFinite(n)) return null
  return db.prepare('select * from ticket where project = ? and number = ?').get(home, n) ?? null
}

/** The shipments carrying a ticket of this mission, each with every ticket it carries, oldest first. */
const shipmentsOfMission = (mission) =>
  db
    .prepare('select distinct s.* from release_shipment s join release_shipment_ticket st on st.shipment = s.id join ticket t on t.id = st.ticket where t.mission = ? order by s.started_at')
    .all(mission)
    .map((s) => ({ ...s, tickets: db.prepare('select ticket from release_shipment_ticket where shipment = ?').all(s.id).map((x) => x.ticket) }))

/**
 * A ticket at each stage of a part: the latest shipment of that stage carrying it, by its last change then its
 * start (shared/releases.ts releaseCells, which this process can't import).
 */
const releaseCellsOf = (shipments, ticket, part) => {
  const latest = new Map()
  const sorted = shipments
    .filter((s) => s.part === part && s.tickets.includes(ticket))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at) || b.started_at.localeCompare(a.started_at))
  for (const s of sorted) if (!latest.has(s.stage)) latest.set(s.stage, s)
  return latest
}

/** A ticket's PRs, one per repo it touches (the pull_request table), in the order they were opened. */
const prsOf = (id) => db.prepare('select * from pull_request where ticket = ? order by opened_at').all(id)

/** A folder's GitHub repo, `owner/name`, from its `origin`; '' when it has none (main/db.ts githubRepoOf). */
const githubRepoOf = (folder) => {
  try {
    const url = execFileSync('git', ['-C', folder, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return /github\.com[:/](.+?)(?:\.git)?$/.exec(url)?.[1] ?? ''
  } catch {
    return ''
  }
}

/** A request for the screen: Jarvis's main process reads it within a second (verdict table). */
const screenRequest = (step, note) =>
  db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
    TICKET, SESSION, step, 'requested', note, now(),
  )

/** Where Claude Code keeps a session's transcript, as main/transcript.ts finds it; null before it's written. */
const transcriptOf = (session) => {
  for (const home of [process.env.CLAUDE_CONFIG_DIR, join(homedir(), '.claude')].filter(Boolean)) {
    try {
      for (const d of readdirSync(join(home, 'projects'))) {
        const p = join(home, 'projects', d, `${session}.jsonl`)
        if (existsSync(p)) return p
      }
    } catch {
      /* no projects folder */
    }
  }
  return null
}

/** The titles the project's other discussions show (missions aside): the one each was given, else its transcript's. */
const otherTitles = () =>
  db
    .prepare('select session, title from discussion where project = ? and session != ? and session not in (select session from mission) order by created_at')
    .all(PROJECT, SESSION)
    .map((r) => {
      if (r.title) return r.title
      const path = transcriptOf(r.session)
      try {
        return path ? discussionTitle(readFileSync(path, 'utf8').split('\n')) : ''
      } catch {
        return ''
      }
    })
    .filter(Boolean)

/** "BAS-12": same derivation as shared/format.ts (shortId). */
const displayIdOf = (t) => {
  if (!t.number) return t.id
  const name = db.prepare('select name from project where path = ?').get(t.project)?.name ?? t.project.split('/').pop() ?? ''
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean)
  const raw = words.length === 0 ? 'TCK' : words.length >= 3 ? words.slice(0, 3).map((m) => m[0]).join('') : words.join('')
  return `${raw.slice(0, 3).toUpperCase()}-${t.number}`
}

/** The demo THIS session is running: the one carrying its id, otherwise the ticket's running one. */
const runningDemo = (ticket) =>
  (SESSION ? db.prepare("select * from demo where ticket = ? and session = ? and state = 'running'").get(ticket, SESSION) : null) ??
  db.prepare("select * from demo where ticket = ? and state = 'running' order by id desc limit 1").get(ticket) ??
  null

/**
 * In a mission's session, the ticket of that mission a tool names (« LAR-3 »): its steps run in subagents of the
 * brain's session, which carries no ticket of its own. Null elsewhere, or for a ticket of another mission.
 */
const missionTicketOf = (ref) => {
  if (!ref || !SESSION) return null
  const t = projectTicket(ref)
  const m = db.prepare('select id from mission where session = ?').get(SESSION)
  return t && m && t.mission === m.id ? t : null
}

const textResult = (s, isError = false) => ({ content: [{ type: 'text', text: s }], isError })

/**
 * Ask the human a question and WAIT for the answer.
 *
 * The `PreToolUse` hook could already divert `AskUserQuestion` to the
 * interface, but it has only one channel to answer: the reason for a DENIAL.
 * So the agent got the user's answer as a red error — it worked, it read
 * badly, and it taught the model that a useful tool fails.
 *
 * Here it's our own tool: it returns a normal answer. The handshake stays the
 * same — a file dropped, a file awaited — so the interface has nothing to
 * change.
 */
const FOLDER = arg('folder')
/**
 * Every secret of the project, kept current by Jarvis (main/secrets.ts liveSecretsFiles): the session's own environment
 * dates from its start, so a secret given since reaches its commands — and its subagents' — only through this file.
 */
const SECRETS_FILE = join(FOLDER, 'secrets.env')
const SOURCE_SECRETS = `set -a; . '${SECRETS_FILE}'; set +a; <command>`
/** The command that loads one of the project's .env files: the app's variables reach a command only this way. */
const loadEnv = (project, file) => `set -a; . '${join(project, file)}'; set +a; <command>`

/**
 * What secret_list says: every name this project's commands can use, never a value — Jarvis's vault (what reaches
 * this project: the global secrets it didn't switch off, its own), then its git-ignored .env files, each source with
 * the command that loads it, and the precedence (main/secrets.ts envFor).
 */
function secretListText(project) {
  const vault = db
    .prepare("select scope, name from secret where (scope = 'project' and project = ?) or (scope = 'global' and name not in (select name from secret_off where project = ?)) order by name")
    .all(project, project)
  const envs = projectEnvFiles(project)
    .map((file) => ({ file, names: Object.keys(readEnvFile(join(project, file))) }))
    .filter((e) => e.names.length > 0)
  if (vault.length === 0 && envs.length === 0) return 'No secret for this project, in the vault or in a .env file. secret_request to ask for one.'
  const names = (l) => l.map((n) => `$${n}`).join(', ')
  const global = vault.filter((r) => r.scope === GLOBAL).map((r) => r.name)
  const own = vault.filter((r) => r.scope !== GLOBAL).map((r) => r.name)
  return [
    "Jarvis's vault (for Jarvis and its tools):",
    `- global (every project): ${global.length ? names(global) : 'none'}`,
    `- project (this project only): ${own.length ? names(own) : 'none'}`,
    `  Load: ${SOURCE_SECRETS} — a file Jarvis keeps current (your environment may predate a secret). Global first, then project: a name in both is the project's.`,
    "The project's .env files (git-ignored, read by the app):",
    ...(envs.length ? envs.map((e) => `- ${e.file}: ${names(e.names)}\n  Load: ${loadEnv(project, e.file)}`) : ['- none']),
    'A .env reaches a command only if that command loads it, as above. Every source is sourced, never read. Never display a value, never write it to a file, never commit it.',
  ].join('\n')
}

const waitForAnswer = async (qid) => {
  const q = join(FOLDER, `ask-${qid}.json`)
  const r = join(FOLDER, `ask-${qid}.reply`)
  // An hour per call: we're waiting for a human, not a machine. Unanswered, the card stays on their screen.
  for (let i = 0; i < 7200; i += 1) {
    if (existsSync(r)) {
      const raw = readFileSync(r, 'utf8')
      rmSync(q, { force: true })
      rmSync(r, { force: true })
      try {
        // The interface writes the shape the hook expected; extract the text from it.
        const d = JSON.parse(raw)
        return d?.hookSpecificOutput?.permissionDecisionReason ?? raw
      } catch {
        return raw
      }
    }
    await new Promise((f) => setTimeout(f, 500))
  }
  return null
}

/**
 * The card already waiting for these same questions, asked again: the same card, not a second. One left unanswered
 * an hour went kept (`keepCard`); asked again, it's waited on once more, so it goes back to being awaited.
 */
const waitingCard = (input) => {
  let names = []
  try {
    names = readdirSync(FOLDER).filter((n) => /^ask-.+\.json$/.test(n))
  } catch {
    return null
  }
  for (const n of names) {
    try {
      const d = JSON.parse(readFileSync(join(FOLDER, n), 'utf8'))
      if (d.session_id !== SESSION || (d.later && !d.unanswered) || JSON.stringify(d.tool_input?.questions) !== JSON.stringify(input.questions)) continue
      if (d.later) writeFileSync(join(FOLDER, n), JSON.stringify({ ...d, later: undefined, unanswered: undefined }), 'utf8')
      return n.slice(4, -5)
    } catch {
      /* half written */
    }
  }
  return null
}

/**
 * A card unanswered within the hour becomes a kept one: it stays on the person's screen, and their answer, whenever it
 * comes, goes back to the session as a message (main/keptAnswers.ts). Seen on 2026-11-04: answered later, waited on by
 * nobody, it was lost, and the person had to say it again in the chat.
 */
const keepCard = (qid) => {
  const q = join(FOLDER, `ask-${qid}.json`)
  try {
    writeFileSync(q, JSON.stringify({ ...JSON.parse(readFileSync(q, 'utf8')), later: true, unanswered: true }), 'utf8')
  } catch {
    /* answered and gone meanwhile */
  }
}

/** A heading's key: a task by its number, a part by its words. */
const sectionKey = (line) => {
  const m = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line)
  if (!m) return null
  const task = /^\S+\s+(\d+)\s*[:\-–—]/.exec(m[2])
  return { level: m[1].length, key: task ? `task:${task[1]}` : `part:${m[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()}` }
}

/**
 * The plan with one part written in: the part under the same heading (or the same task number)
 * replaced, up to the next heading of its level or higher; a new part added at the end, a new task
 * after the last task. Code blocks are not read as headings.
 */
/**
 * The project's sketch with what its setup session just declared (shared/sketch.ts reads it): only
 * the fields passed change; the product merges field by field; stakes and parts are matched by
 * their label or name, and `removed: true` takes one off; tree and todo are replaced whole.
 */
/** One workflow since 2026-11-05: a setup begun on one of the two it replaced goes on in it, its steps the same. */
const workflowOf = (flow) => (['create-project', 'import-project'].includes(flow) ? 'foundation' : flow)

export function mergeSketch(stored, a) {
  let p = {}
  try {
    p = stored ? JSON.parse(stored) : {}
  } catch {
    p = {}
  }
  const out = { product: {}, stakes: [], parts: [], tree: [], todo: [], ...p }
  if (a.product) out.product = { ...out.product, ...a.product }
  const byKey = (current, incoming, key) => {
    let next = current
    for (const item of incoming ?? []) {
      const { removed, ...rest } = item
      if (removed) {
        next = next.filter((x) => x[key] !== item[key])
        continue
      }
      const i = next.findIndex((x) => x[key] === item[key])
      next = i >= 0 ? next.map((x, k) => (k === i ? { ...x, ...rest } : x)) : [...next, rest]
    }
    return next
  }
  out.stakes = byKey(out.stakes, a.stakes, 'label')
  out.parts = byKey(out.parts, a.parts, 'name')
  if (a.tree) out.tree = a.tree
  if (a.todo) out.todo = a.todo
  if (a.apply) out.apply = { ...out.apply, ...a.apply }
  if (typeof a.flow === 'string') out.flow = a.flow
  out.flow = workflowOf(out.flow)
  // A step done per item keeps its list — the step it belongs to, its items, the one at work —, kept once the step is
  // over so the screen still shows them done; the next step listed replaces it.
  // The flow over, as the session declared it; another step entered after reopens it — the same one, said again
  // (a resumed session saying where it stands), doesn't.
  out.done = a.done === true || (out.done === true && (typeof a.step !== 'string' || a.step === out.step))
  if (typeof a.step === 'string') out.step = a.step
  // The steps passed, left out of the screen: a step entered again for real isn't passed anymore.
  out.passed = [...new Set([...(out.passed ?? []).filter((x) => x !== a.step), ...(a.passedSteps ?? [])])]
  if (Array.isArray(a.items)) out.each = { step: out.step, items: a.items.map(String), at: '' }
  if (typeof a.item === 'string' && out.each) out.each = { ...out.each, at: a.item }
  return out
}

function mergeSection(plan, section) {
  const lines = plan.replace(/\r\n?/g, '\n').split('\n')
  const mine = sectionKey(section.split('\n')[0])
  const heads = []
  let fence = false
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence
    if (fence) return
    const k = sectionKey(l)
    if (k) heads.push({ i, ...k })
  })
  // A part ends at the next heading of its level or higher — and, for any part but a task, at the
  // first task: tasks written straight after a part aren't its body, and go nowhere with it.
  const endOf = (h) =>
    heads.find((x) => x.i > h.i && (x.level <= h.level || (!h.key.startsWith('task:') && x.key.startsWith('task:'))))?.i ?? lines.length
  const same = heads.find((h) => h.key === mine.key)
  const body = section.split('\n')
  let out
  if (same) out = [...lines.slice(0, same.i), ...body, '', ...lines.slice(endOf(same))]
  else if (mine.level === 3) {
    const tasks = heads.filter((h) => h.key.startsWith('task:'))
    const at = tasks.length ? endOf(tasks.at(-1)) : lines.length
    out = [...lines.slice(0, at), ...(at > 0 && lines[at - 1]?.trim() ? [''] : []), ...body, '', ...lines.slice(at)]
  } else out = [...lines, ...(lines.at(-1)?.trim() ? [''] : []), ...body]
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

const TOOLS = [
  {
    name: 'ask',
    description:
      "Ask the person one or more questions and WAIT for the answers (unless `wait: false`). Ask only what is theirs to decide — the product, a door that doesn't open back: a technical choice you can settle, settle it and write it as a `Choice:` line. They don't do the work, you do: they read each question cold. They show in their interface as cards, not in the terminal. Each part has its field, and the screen lays them out: the question alone; `lead`, the one sentence that says why you ask; `context`, the detail they can open if they want; then the choices, each with its `why`, its `cost` (what it costs if followed: the thing that settles the choice), and `recommended` on your recommendation, which comes first. A question about something you made, found or changed shows it on the card — `shows`, or each option's `visuals` when the choices are things to look at: never a verdict on what the person can't see. Write the person's language (French by default).",
    inputSchema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              header: { type: 'string', description: 'two or three words: what it is about' },
              question: {
                type: 'string',
                description: 'THE QUESTION ALONE: one interrogative sentence, 20 words at most. No explanation: that is lead and context.',
              },
              lead: {
                type: 'string',
                description:
                  "One sentence for someone who didn't follow your work: what you're doing, in the product's words, then what's at stake — no file, path, function or internal acronym (they go in context). Always shown, so the person can decide without opening the detail: the question and its lead stand alone — what the question points to (\"these four audiences\") is named in them or in the options, never only in the context.",
              },
              context: {
                type: 'string',
                description:
                  'Optional, in Markdown: the detail behind the lead, shown on demand — what ships, the code or SQL, the constraints. A list rather than a paragraph; code in fenced blocks.',
              },
              figure: {
                type: 'string',
                description:
                  'Optional: a brand\'s name when the question is about a tool or a technology ("Figma", "Stripe", "Supabase": the screen draws its logo), else ONE emoji that evokes the subject of the question (🍳 a cooking product, 👥 who uses it, 📱 the screens, ⚖️ a rule, 🧱 the technique, 🔐 auth, 💳 payment). The screen draws it in living cells, in grey, behind the question: choose one recognisable by its outline alone (💡 🚀 📱 🔐 ☕ ⚖️ 🧱); not a round or oval blob (🎨 🍪 🌍 🙂 read as a plain disc), no flags, no composite people.',
              },
              box: {
                type: 'string',
                description:
                  "During a setup: the box of the chapter's checklist this question fills, its label as declared in project_sketch. The screen ticks it as soon as the person answers.",
              },
              answer: {
                type: 'string',
                enum: ANSWERS,
                description:
                  "What the person gives back. `one` (the default with options): one choice. `many`: the options don't exclude each other (the platforms, the languages, what the product deliberately doesn't do) — mark `recommended` on each you advise. `text`: something only the person has (the idea in their words, who it's for, a name). `link`: a link (the mockup); it may come back as several lines « name : link », keep each with its name. `file`: a document (a spec, notes); its path comes back, read it. For `text`, `link` and `file`, options only from what you know: proposals drawn from what the person already said or the repo, or real other ways out (« No mockup », in their language); never answers made up from nothing. Never for a secret: secret_request. A question with nothing to choose and nothing to fill is not a card: ask it in your message.",
              },
              shows: {
                type: 'array',
                maxItems: 3,
                items: { type: 'string' },
                description:
                  "What the question is about, drawn large above the choices: 1 to 3 files, from your folder or absolute (a worktree's) — an image, a page or frame of `.jarvis/design/` (`.jarvis/design/benchmark/board.html`), a text file (a copy, a plan). A click opens each whole.",
              },
              canvas: {
                type: 'object',
                description: 'Where on the Design page what you ask about lives: the card links there.',
                properties: { deliverable: { type: 'string', description: "its id in skills/design/deliverables.yaml (`logo`)" }, section: { type: 'string', description: "its section's title in canvas.json" } },
                required: ['deliverable'],
              },
              placeholder: { type: 'string', description: "for text, link, file: what goes in, in a few words, in the person's language — e.g. « Paste the mockup link »" },
              options: {
                type: 'array',
                description:
                  'The choices, when there are real alternatives: two or three, usually. None for an open question with its `input`. For a wide choice (technologies, libraries, services), as a catalogue: many options, each with its `group`, your recommendation first; the screen puts the recommended up front and the rest by group, with a search.',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string', description: 'the choice, in a few words' },
                    why: { type: 'string', description: 'one sentence: why take it — what it changes for the product or the person, not for the code' },
                    cost: { type: 'string', description: 'one sentence: what it costs if followed, in the same words' },
                    recommended: { type: 'boolean', description: 'true on your recommendation: one choice, or each you advise when `many`' },
                    group: { type: 'string', description: 'in a catalogue: its family, in the person\'s language ("Mobile", "Backend", "Paiement")' },
                    stacks: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'when the choice is a technology: its stacks by their brand name ("Flutter", "Supabase", "Vercel", "Svelte" for SvelteKit); the screen finds their logos among 3,000 brands and lays the choices out as cards',
                    },
                    preview: {
                      type: 'string',
                      enum: PREVIEWS,
                      description:
                        'when the choice is one of these usual ways of doing a part of an app, or of laying out its code: its name. The screen draws it beside the choices (screens going by, or the layers and how they depend), so the person sees what they pick. One per option, every option of the question with one.',
                    },
                    guide: {
                      type: 'string',
                      description:
                        'a guide of Jarvis\'s skills behind this option, by its path under skills/ (`foundation-architecture/guides/clean-architecture-legere.md`): the person can unfold it in the card and read it whole.',
                    },
                    visuals: {
                      type: 'array',
                      items: { type: 'string' },
                      description:
                        "A choice about something visual shows it: pass this option's own files, from your folder or absolute (a worktree's), an image or a canvas frame of `.jarvis/design/` (`.jarvis/design/logo/a.svg`). The card draws them large.",
                    },
                    description: { type: 'string', description: 'legacy: why and cost in one text; prefer why and cost' },
                  },
                  required: ['label'],
                },
              },
            },
            required: ['header', 'question'],
          },
        },
        reply: {
          type: 'string',
          description:
            "When you ask again after the person wrote back instead of choosing (a question, a precision): your answer to it, in their language. It shows as your message in the conversation, above the card — never put it in lead or context, where it reads as the same question asked again.",
        },
        wait: {
          type: 'boolean',
          description:
            "false: the card stays for the person and you go on; their answer comes back to you later as a message — for a session that must not stop. Otherwise you wait.",
        },
      },
      required: ['questions'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_request',
    description:
      "Ask the person for a secret and WAIT for the answer; you NEVER see the value. Where it goes depends on who reads it: Jarvis and its tools (a tool's token: Figma, Supabase, Sentry…; the test account's password) → Jarvis's vault, `scope` `project` (this project) or `global` (every project); the APP (DATABASE_URL) → pass `file`, the repo's git-ignored .env file the app reads it from, Jarvis writes it there. Give a name in UPPER CASE (TEST_PASSWORD) and, in one sentence, why. First check secret_list: it names what the vault and the project's .env files already hold, and how to load each. If a .env of the project already holds the name, the person may point you to it: then you load that file, nothing is copied.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'the variable name, in UPPER_CASE_WITH_UNDERSCORES' },
        why: { type: 'string', description: 'one sentence: what it is for, so they know what to paste' },
        file: { type: 'string', description: "an app variable only: its .env file, from the repo's root (apps/api/.env), ignored by git" },
        scope: { type: 'string', enum: ['project', 'global'], description: "`global`: in Jarvis's vault for every project — the token of an MCP server added with scope `global`. Default `project`." },
      },
      required: ['name', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_list',
    description: "Every secret this project's commands can use, NAMES only, never a value: Jarvis's vault (each with its scope, `global` or `project`) and the names in the project's git-ignored .env files (each with its file), with the exact command that loads each source. Never display a value, never write it to a file, never commit it. A name already listed is never asked for again.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'setup_open',
    description:
      "Open this project's setup screen in Jarvis (there the foundation skill writes the foundation with the person, on its own branch). Call it when the person asks for a setup, a foundation, or to \"rewrite\" a piece of .jarvis/: the discussion never writes it itself.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ticket_pr',
    description:
      "Link a pull request to a ticket, beside the PRs it already has — a ticket touching two repos has one in each: Jarvis shows them and follows their state and CI.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'the PR link, https://github.com/<owner>/<repo>/pull/<n>' },
        ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' },
      },
      required: ['url', 'ticket'],
      additionalProperties: false,
    },
  },
  {
    name: 'project_list',
    description: "Jarvis's projects: name, folder, and how many tickets each has on its board. To answer about another project, or to name the right one.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'conversation_title',
    description:
      "Name this conversation in the person's list. Its concrete subject — what, and which part —, 3 to 6 words in the person's language; never a generic label (« Project design », « Various questions »). Refused when another conversation of the project already has it; the answer lists the others' titles.",
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string', description: `${MAX_DISCUSSION_TITLE} characters at most` } },
      required: ['title'],
      additionalProperties: false,
    },
  },
  {
    name: 'screen_open',
    description:
      "Put a web page in front of the person, in Jarvis's browser (beside your conversation). Use it when you point them at a page, rather than giving them a link to click.",
    inputSchema: {
      type: 'object',
      properties: {
        what: { type: 'string', enum: ['url'] },
        url: { type: 'string', description: 'an http:// or https:// address' },
      },
      required: ['what'],
      additionalProperties: false,
    },
  },
  {
    name: 'notify',
    description:
      "Send the person a notification on their Mac — for when they are elsewhere: long work finished, something that needs them. One short title, one sentence. Not for every step.",
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'a few words' },
        body: { type: 'string', description: 'one sentence' },
      },
      required: ['title', 'body'],
      additionalProperties: false,
    },
  },
  {
    name: 'todo_add',
    description:
      "Add a line to the user's to-do list for this project, only when they ask you to note something for later; never on your own initiative. One line per call, written as they would write it, in their language.",
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: `${MAX_TODO} characters at most` } },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'todo_list',
    description: "The user's to-do list for this project: the lines still to do, and how many are done. When they ask what is left.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'secret_set',
    description:
      "Store a value YOU created: the login or password of a test account you just opened. It goes encrypted into Jarvis's vault, and from there to the file secret_list names. Never a real person's account, never a production token: for those, secret_request. `project`: this project only; `global`: every project.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'UPPER_CASE_WITH_UNDERSCORES, e.g. TEST_EMAIL' },
        value: { type: 'string' },
        scope: { type: 'string', enum: ['project', 'global'] },
      },
      required: ['name', 'value', 'scope'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_read',
    description:
      "Read a ticket of this session's mission: its type, its text, its plan, and its last demo scenario with where each step stood.",
    inputSchema: { type: 'object', properties: { ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" } }, additionalProperties: false },
  },
  {
    name: 'plan_check',
    description:
      "Tick ONE box of the plan, as soon as you have seen its step's output: the person watches the plan move. Give the task's number and the box's first words as the plan writes them (\"No recipe used\", \"Committed\"). `note`: a few words of proof added after it (\"4 pass\", the commit hash). Never ahead of the output; one box per call. Rewriting the whole plan is plan_write.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" },
        task: { type: 'string', description: 'the task number, e.g. 3' },
        box: { type: 'string', description: "the box's first words, e.g. No recipe used" },
        note: { type: 'string', description: 'optional: the proof in a few words' },
      },
      required: ['task', 'box'],
      additionalProperties: false,
    },
  },
  {
    name: 'plan_section',
    description:
      "Write ONE part of the plan as soon as it's settled, so the person watches the plan grow: its whole Markdown, heading line first — \"## Where it happens\" (or the plan's own heading in the ticket's language), or one task \"### Task 2: …\". A part already there with that heading (or that task number) is replaced, the rest kept; a new one is added at the end, a task after the last task. plan_write is for the whole plan at once.",
    inputSchema: {
      type: 'object',
      properties: { ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" }, section: { type: 'string', description: 'the part, heading line first (## for a part, ### for a task)' } },
      required: ['section'],
      additionalProperties: false,
    },
  },
  {
    name: 'plan_write',
    description:
      "Write the ticket's WHOLE plan, in its own place (Jarvis's Plan tab), never in the ticket: where it happens, the choices settled, \"Done when\", the proof, what's out of scope, the tasks with their boxes. ticket_read returns it under the ticket, after \"# Plan\". To tick boxes, rewrite the whole plan with the boxes ticked.",
    inputSchema: {
      type: 'object',
      properties: { ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" }, plan: { type: 'string', description: 'the whole plan, in Markdown, without the "Plan" heading' } },
      required: ['plan'],
      additionalProperties: false,
    },
  },
  {
    name: 'preview',
    description:
      "Show the user a web page INSIDE Jarvis, in a browser window of its own. Use it as soon as you start something that opens in a browser: a dev server, a Flutter app built for web, a documentation page you'll read together, a coverage report. Writing \"it's on http://localhost:8080\" in the conversation makes the user go open a browser on the side; this tool puts it in front of them. Calling it again with the same URL creates no duplicate.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'the address, http:// or https://' },
        title: {
          type: 'string',
          description: "two or three words for the tab, in the person's language — e.g. « the app », « coverage »",
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
  },
  {
    name: 'device',
    description:
      "Start an iOS simulator or an Android emulator AND show it to the user, as a tab in Jarvis. Does it all at once: starts the streaming service, and sets up the preview. Call it BEFORE launching the app — otherwise the Simulator window opens over the user's work and stays there. Returns the preview's address and the device's identifier, which you'll need for `axe` or `adb`.",
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['ios', 'android'] },
        name: {
          type: 'string',
          description: 'optional: "iPhone 16 Pro". Without it, the device already booted',
        },
      },
      required: ['platform'],
      additionalProperties: false,
    },
  },
  {
    name: 'mission_write',
    description:
      "The mission's map, which the person sees beside this conversation: call it when the person turns the discussion into a mission (title and brief), then each time a decision is taken, a ticket teaches something, something is to be followed up later, a question waits on the person, or the mission's status changes. Every field is optional and only what you pass changes. Free text in the person's language, drawn as you write it.",
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'a few words: "Right quantities"' },
        brief: { type: 'string', description: "Markdown, whole: what the person will have at the end and why, what's in, what's out, when it's done; rewritten whenever the scope moves" },
        status: { type: 'string', enum: ['discussion', 'running', 'paused', 'done'], description: "discussion until the person's go, running after it, paused when they ask you to stop (nothing is sent until they say go again), done once every ticket shipped" },
        decisions: { type: 'string', description: 'Markdown list, whole: each choice and who settled it (the person, or you, accepted)' },
        learned: { type: 'string', description: 'Markdown list, whole: what each ticket taught, one line each — nothing else goes here' },
        followups: { type: 'string', description: "Markdown list, whole: what you come back to later, each with its moment — a check due at a date, a step for after the launch, a folder to remove; a line done leaves the list" },
        pending: { type: 'string', description: 'Markdown list, whole: what waits on the person — each question you put to them and the ticket it holds; a line answered leaves the list' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'mission_read',
    description:
      "Read this mission's map as Jarvis keeps it: its brief, status, folder and branch, decisions, what was learned, what to follow up, what waits on the person, and each ticket — its id, state and step, its text, whether it has a plan, each step's outcome so far, its PRs. Call it when you start or are woken, before deciding anything.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mission_ticket',
    description:
      "One ticket of this mission, on the map the person sees: write it when you cut the mission (the first in full, the others rough), rewrite it when a ticket taught something, and move it as it goes — before sending each step, and whenever it waits on the person. Matched by its position in the mission; only what you pass changes. In the person's language.",
    inputSchema: {
      type: 'object',
      properties: {
        position: { type: 'number', description: 'its place in the mission, from 1' },
        title: { type: 'string' },
        body: { type: 'string', description: "the ticket in Markdown when written in full; its rough line otherwise" },
        detail: { type: 'string', enum: ['rough', 'precise'], description: 'rough until written in full' },
        type: { type: 'string', enum: ['feature', 'bug'] },
        status: {
          type: 'string',
          enum: ['upcoming', 'running', 'waiting', 'ready', 'shipped', 'dropped'],
          description: 'waiting only while the person must act now (answer a question, test, approve a release with its button); built, reviewed and played but held for a later or grouped release, or one the person put off, is ready',
        },
        step: { type: 'string', enum: ['plan', 'code', 'review', 'demo', 'test', 'release'], description: 'the step it is at, set before you send it' },
        wait_kind: { type: 'string', enum: ['test', 'question', 'release'], description: "with status waiting: what the person has to do now; release only while a shipment waits on their yes (release_record), else the ticket is ready; question: also ask it with `ask`, so the person answers it as a question, not inside a message" },
        wait_text: { type: 'string', description: 'with status waiting or ready: one sentence the person reads on the ticket' },
        drop_reason: { type: 'string', description: 'with status dropped: why, one sentence' },
      },
      required: ['position'],
      additionalProperties: false,
    },
  },
  {
    name: 'gallery_keep',
    description:
      "Keep a diagram, a chart or a picture in this mission's gallery, a tab beside the conversation where the user finds it again — what they will want to come back to, such as the architecture diagram they validated or the demo capture they accepted. The gallery holds its own copy, so it outlives the conversation. The same media is kept once. A demo capture is kept by its `ticket` and `step`; the answer gives its address, to show it in the conversation as `![title](address)`.",
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['diagram', 'chart', 'image'] },
        title: { type: 'string', maxLength: 80, description: "a few words in the user's language: \"Architecture validée\"" },
        source: { type: 'string', description: "a diagram's Mermaid source or a chart's JSON, exactly as written in the conversation's ```mermaid or ```chart block" },
        path: { type: 'string', description: 'an image: its file (PNG, JPEG, GIF or WebP, 15 MB at most), absolute or from your working folder, or a demo capture\'s address (atelier://demo/…)' },
        ticket: { type: 'string', description: 'a demo capture: its ticket, as the brain gave it ("LAR-3")' },
        step: { type: 'integer', description: "a demo capture: its step's number in the scenario, with `ticket`" },
      },
      required: ['kind', 'title'],
      additionalProperties: false,
    },
  },
  {
    name: 'release_stages',
    description:
      "Declare the project's release tracks as `.jarvis/release.md` writes them: one per part, its stages in order. Each part you pass is replaced whole; a stage no longer listed is kept retired, for the shipments that reached it; parts you don't pass stay as they are. Call it before recording a shipment, and again whenever release.md changed. Labels in the person's language.",
    inputSchema: {
      type: 'object',
      properties: {
        parts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              part: { type: 'string', description: 'as release.md names it: "API", "App iOS"' },
              stages: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    key: { type: 'string', description: 'a stable id: "staging", "prod"' },
                    label: { type: 'string', description: 'what the person reads: "Préprod"' },
                    gate: { type: 'string', enum: ['auto', 'person', 'external'], description: "who lets it go: nobody, the person's yes, or the outside (a store review)" },
                    irreversible: { type: 'boolean', description: "can't be taken back (a migration, a store release)" },
                  },
                  required: ['key', 'label', 'gate'],
                  additionalProperties: false,
                },
              },
            },
            required: ['part', 'stages'],
            additionalProperties: false,
          },
        },
      },
      required: ['parts'],
      additionalProperties: false,
    },
  },
  {
    name: 'release_record',
    description:
      "Record a shipment — one action moving a part's changes to a stage — as it happens: open it (no id; the id comes back), then update it by id until it ends. The person sees what reached where from these alone. Only declared stages (release_stages). A stage behind the person opens as waiting_person; it moves on once the brain sends you back with their yes. done needs its proof. Give its links as you get them: the screen shows each one as a button.",
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'the shipment to update; omit to open a new one' },
        part: { type: 'string' },
        stage: { type: 'string', description: "the stage's key" },
        tickets: { type: 'array', items: { type: 'string' }, description: 'the tickets it carries: "LAR-3"; optional on an update' },
        state: { type: 'string', enum: ['running', 'done', 'failed', 'waiting_person', 'waiting_external', 'rolled_back'] },
        ref: { type: 'string', description: 'the commit, tag or build shipped' },
        rollout: { type: 'number', description: 'the share of users reached, in percent' },
        proof: { type: 'string', description: 'one line showing it got there: the check you ran and what it said' },
        links: {
          type: 'array',
          maxItems: 6,
          description:
            "What the person would open about this shipment — the PR it merges, the CI run that checks it, the deployment or build it produced, the release page — each exactly as a tool gave it to you (gh, the deploy's or the build's output), never an address you built. Added to the links already recorded on it (the same url replaces its kind and label); 6 at most.",
          items: {
            type: 'object',
            properties: {
              kind: {
                type: 'string',
                enum: ['pr', 'ci', 'deploy', 'build', 'release', 'monitor'],
                description:
                  'pr: a pull request; ci: a CI run or checks page; deploy: a deployment (an ArgoCD app, a Vercel deployment, a Cloud Run revision); build: a build or artifact (a TestFlight build, a Play Console release, a Docker image); release: a release page or tag; monitor: a dashboard, logs or a status page',
              },
              label: { type: 'string', maxLength: 40, description: 'a few words in the person\'s language: "ArgoCD staging", "Run CI #482"' },
              url: { type: 'string', description: 'absolute, https' },
            },
            required: ['kind', 'label', 'url'],
            additionalProperties: false,
          },
        },
        link: { type: 'string', description: 'deprecated, untyped: give links instead' },
        retries: { type: 'string', description: 'the id of the failed shipment this one redoes' },
      },
      required: ['state'],
      additionalProperties: false,
    },
  },
  {
    name: 'project_sketch',
    description:
      "Draw the project's map beside the setup conversation, as you learn it: the screen shows it to the person while you ask. Call it after each answer that changes something — a stake decided, a part and its stacks, the repo's tree. Every field is optional and only what you pass changes. Free text in the person's language: it is drawn as you write it.",
    inputSchema: {
      type: 'object',
      properties: {
        flow: { type: 'string', description: 'the workflow this setup follows: foundation (Jarvis sets it)' },
        step: {
          type: 'string',
          description:
            "where you are in it, as you enter a step: its path from the top of its flow.yaml, a plugged workflow's steps included (`product/brick`, `rules/guardrails`). The screen lights it, and every step before it as done. Refused with the list when the flow has no such step.",
        },
        items: {
          type: 'array',
          items: { type: 'string' },
          description:
            "entering a step done once per item (`each` in the flow): all its items, in order, a few words each in the person's language (« Onboarding », « Paiement »…). The screen lists them under the step.",
        },
        item: { type: 'string', description: 'in a step done per item: the one you are on now, as written in `items`; the ones before it show as done' },
        passed: {
          type: 'string',
          description:
            "with `step`, a step that doesn't apply to this project (its `when` doesn't hold — no code yet to read, nothing to build): why, in a few words. A step holding steps is passed whole; the screen leaves it out.",
        },
        done: { type: 'boolean', description: "true once the flow's last step is done: the screen shows the end. Refused before that step." },
        apply: {
          type: 'object',
          description:
            "where the setup's branch goes when the person applies it: `base`, the branch the project's work lands on (from how it ships: `dev` when tickets go there and main is production), and `why` in one sentence. Jarvis opens a pull request there, never merged by itself.",
          properties: { base: { type: 'string' }, why: { type: 'string' } },
          required: ['base'],
          additionalProperties: false,
        },
        product: {
          type: 'object',
          description: 'what the product is (merged field by field)',
          properties: {
            name: { type: 'string' },
            pitch: { type: 'string', description: 'one sentence: what it does, for whom' },
            audience: { type: 'string', description: 'who uses it, in a few words' },
            source: { type: 'string', description: 'where you read it: "Figma · 38 écrans", "README"' },
          },
          additionalProperties: false,
        },
        stakes: {
          type: 'array',
          description: 'the product stakes that decide technical choices (sign-in, payments, offline, notifications, roles…), matched by label',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string', description: 'the stake: "Compte", "Abonnement premium"' },
              from: { type: 'string', description: 'what shows it: "Continue with Apple / Google screens"' },
              decided: { type: 'string', description: 'once settled: "Apple + Google + e-mail"' },
              removed: { type: 'boolean' },
            },
            required: ['label'],
            additionalProperties: false,
          },
        },
        parts: {
          type: 'array',
          description: 'the parts of the project (each folder that runs on its own), matched by name',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'as people say it: "App mobile", "Back-office"' },
              role: { type: 'string', description: 'what it is for, in a few words' },
              stacks: { type: 'array', items: { type: 'string' }, description: 'its stacks by name: "Flutter", "Supabase", "Next.js"' },
              decided: { type: 'boolean', description: 'true once its stack is settled' },
              removed: { type: 'boolean' },
            },
            required: ['name'],
            additionalProperties: false,
          },
        },
        tree: {
          type: 'array',
          description:
            "the repo as it will be, a line per folder or file that matters (replaced whole); indent with two spaces. It stays in sight at the right of the screen: through the interview, grow it with each decision that shapes the repo (a part, a stack, a folder); while you lay the skeleton (scaffold), send it again as you go, each line `building` as you create it and `done` once it exists",
          items: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              note: { type: 'string', description: 'what it is for, a few words: "the business rules, no Flutter"' },
              state: { type: 'string', enum: ['planned', 'building', 'done'], description: 'planned by default' },
              stack: { type: 'string', description: 'on a part\'s folder, its stack, drawn as its logo: "Flutter", "Supabase", "Next.js"' },
            },
            required: ['path'],
            additionalProperties: false,
          },
        },
        todo: { type: 'array', items: { type: 'string' }, description: 'what nobody knows yet, still to fill in (replaced whole)' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'demo_plan',
    description:
      "Write the ticket's test scenario: the steps a person follows to see it work, each a gesture and what must be seen on screen, as many as the ticket needs and no more. Before touching the app. It can be rewritten until a step is reported. The person sees it in the ticket's Test tab, and ticks it.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" },
        steps: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description:
                  "the step's name in a few plain words, no code, in the ticket's language — e.g. « The list shows only what is picked ». The Test tab lists the steps by it.",
              },
              action: {
                type: 'string',
                description: "the gesture, with the data that matter, in the ticket's language — e.g. « pick 4 meals and 1 breakfast, open the list »",
              },
              expected: {
                type: 'string',
                description: "what is seen on screen, in the ticket's language — e.g. « the list shows 1 breakfast, no line at 0 »",
              },
              surface: {
                type: 'string',
                description:
                  "where it is played, a short name the person knows, the same for all the steps played there — e.g. « iOS », « Android », « Back-office », « API ». The Test tab groups the steps by it.",
              },
            },
            required: ['title', 'action', 'expected', 'surface'],
            additionalProperties: false,
          },
        },
      },
      required: ['steps'],
      additionalProperties: false,
    },
  },
  {
    name: 'demo_step',
    description:
      "Report one step of the scenario, as soon as it's done. `ok`: the expected result is on screen. `failed`: something else is on screen — the note says what and how to reproduce it. `blocked`: impossible to check (the app won't launch, the foundation doesn't say how to sign in, the device won't boot) — the note says why. One screenshot per step: the path of a PNG.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" },
        n: { type: 'integer', minimum: 1, description: "the step's number in the scenario" },
        status: { type: 'string', enum: ['ok', 'failed', 'blocked'] },
        screenshot: {
          type: 'string',
          description: 'the path of a PNG image showing the result (absolute, or relative to the screenshots folder)',
        },
        note: { type: 'string', description: 'what you SAW, in one or two sentences' },
      },
      required: ['n', 'status', 'note'],
      additionalProperties: false,
    },
  },
  {
    name: 'demo_summary',
    description:
      "Sum up the demo, once every step is reported, when a step isn't `ok`. The person reads this summary first, before the steps: `why` says in one sentence why the demo couldn't check everything, or what's wrong; `todo` says what THEY must do for the next attempt to pass, one gesture per line, concrete (e.g. « Apply migration 20261012 to the test database »). Written in the person's language. No needless jargon, no repeating the steps.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "the mission's ticket, its id as the brain gave it (« LAR-3 »)" },
        why: { type: 'string', description: 'in one sentence, why the demo is blocked or fails' },
        todo: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 5,
          description: 'what the person must do, one gesture per line; empty for a failure that goes back to the code',
        },
      },
      required: ['why', 'todo'],
      additionalProperties: false,
    },
  },
  {
    name: 'mcp_list',
    description:
      "The MCP servers this project's sessions get, by scope: `global` (Jarvis's list for every project, each on or off here), `project` (the repo's .mcp.json), `jarvis` (Jarvis's own, not editable), with the variables each reads and those missing. Call it before installing a server.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mcp_add',
    description:
      "Install an MCP server, then try it for real: its status and its tools' names come back. `scope`: `global` for every project (a service the person uses everywhere: their host, their mail), `project` for this repo only. A secret is never a value: write `${VAR}` and ask for it with secret_request (same scope: `global` or `project`). Refused when the name exists, unless `replace`.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'short, lowercase: ovh, sentry' },
        scope: { type: 'string', enum: ['project', 'global'] },
        server: {
          type: 'object',
          description: '{"type":"stdio","command":"npx","args":["-y","pkg"],"env":{"KEY":"${KEY}"}} or {"type":"http"|"sse","url":"https://…","headers":{"Authorization":"Bearer ${TOKEN}"}}',
        },
        replace: { type: 'boolean', description: 'overwrite a server of the same name in that scope' },
      },
      required: ['name', 'scope', 'server'],
      additionalProperties: false,
    },
  },
  {
    name: 'mcp_check',
    description: "Try an installed MCP server again, now (after a token was given, say): its status, its tools' names, the variables still missing.",
    inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'], additionalProperties: false },
  },
  {
    name: 'mcp_remove',
    description: 'Uninstall an MCP server from a scope: `global` (every project) or `project` (the repo\'s .mcp.json).',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string' }, scope: { type: 'string', enum: ['project', 'global'] } },
      required: ['name', 'scope'],
      additionalProperties: false,
    },
  },
  {
    name: 'mcp_login',
    description:
      "Sign the person into an MCP server that logs in through the browser (OAuth), from Jarvis, and WAIT: use it when mcp_add or mcp_check returns needs_login, or a server of this session asks for a login. The person gets a card in the conversation with a « sign in » button; the provider's page opens in the person's own browser; Claude Code keeps the login for later sessions. Returns {status: connected|cancelled|failed, tools, message}; connected: the server's tools are usable in this session now.",
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'the server, as mcp_list names it' } }, required: ['name'], additionalProperties: false },
  },
  ...PHONE_TOOLS,
  ...CATALOGUE_TOOLS,
]


const server = new Server(
  { name: 'jarvis', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

/* One Jarvis, whatever it's asked (Theo, 2026-10-13): a discussion — a mission's brain among them — and the
   setup get the same tools; the skill it follows makes the job. */
const JARVIS_TOOLS = [
  'ask', 'ticket_pr', 'project_list', 'screen_open', 'notify', 'conversation_title', 'todo_add', 'todo_list',
  'setup_open', 'secret_request', 'secret_list', 'secret_set',
  'ticket_read', 'plan_write', 'plan_section', 'plan_check', 'preview', 'device',
  'demo_plan', 'demo_step', 'demo_summary', 'project_sketch', 'mission_read', 'mission_write', 'mission_ticket',
  'release_stages', 'release_record', 'gallery_keep',
  'mcp_list', 'mcp_add', 'mcp_check', 'mcp_remove', 'mcp_login',
  ...PHONE_TOOL_NAMES,
  ...CATALOGUE_TOOL_NAMES,
]
const TOOLS_BY_PHASE = {
  discussion: JARVIS_TOOLS,
  setup: JARVIS_TOOLS,
}
// A session of no known phase gets no tool: nothing it could do would be expected.
const ALLOWED = new Set(TOOLS_BY_PHASE[PHASE] ?? [])
const SESSION_TOOLS = TOOLS.filter((o) => ALLOWED.has(o.name))

/** The tools that work on a ticket of this session's mission, named by `ticket`: its steps run in subagents of the brain. */
const MISSION_TICKET_TOOLS = ['ticket_read', 'plan_write', 'plan_section', 'plan_check', 'demo_plan', 'demo_step', 'demo_summary']

/* The person's iPhone: Jarvis starts its driver (main/iphone.ts) on request, and its address waits in the settings. */
const phone = phoneTools({
  setting: (key) => db.prepare('select value from setting where key = ?').get(key)?.value ?? '',
  request: async (step) => {
    const { lastInsertRowid: id } = screenRequest(step, JSON.stringify({ project: PROJECT, session: SESSION }))
    // A first start builds the driver: minutes, not seconds.
    for (let i = 0; i < 1200; i += 1) {
      await new Promise((r) => setTimeout(r, 500))
      const row = db.prepare('select verdict, note from verdict where id = ?').get(id)
      if (row?.verdict === 'answered') {
        try {
          return JSON.parse(row.note)
        } catch {
          return { ok: false, reason: row.note }
        }
      }
    }
    return null
  },
})

/* The studio's catalogue of analysed apps, hosted (apps/catalogue): relative folders are the project's. */
const catalogue = catalogueTools({ root: () => PROJECT || process.cwd() })

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SESSION_TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: a = {} } = request.params
  if (TOOLS.some((o) => o.name === name) && !ALLOWED.has(name))
    return textResult(`Tool reserved for another session than yours: ${name}.`, true)
  if (MISSION_TICKET_TOOLS.includes(name) && !missionTicketOf(a.ticket))
    return textResult(
      SESSION && db.prepare('select 1 from mission where session = ?').get(SESSION)
        ? `${name} needs the mission's ticket: pass \`ticket\`, its id as the brain gave it (« LAR-3 »).`
        : `${name} works on a ticket of this session's mission, and this session carries no mission.`,
      true,
    )
  if (PHONE_TOOL_NAMES.includes(name)) return phone(name, a)
  if (CATALOGUE_TOOL_NAMES.includes(name)) return catalogue(name, a)
  switch (name) {
    case 'ticket_read': {
      // A mission's ticket: its text and its plan, as its brain and its steps wrote them.
      const mt = missionTicketOf(a.ticket)
      // Its last demo too: the scenario a demo agent replays rather than rewrites, and where it stood — after a fix, only what failed and what the fix touched.
      const d = db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(mt.id)
      const steps = d ? db.prepare('select n, title, surface, action, expected, status, note from demo_step where demo = ? order by n').all(d.id) : []
      const demo = steps.length
        ? `\n\n# Demo scenario (attempt ${d.attempt}, ${d.state})\n\nSent again after a fix, pass demo_plan the steps that weren't ok and those the fix touched; the others stand from this attempt.\n\n${steps.map((x) => `${x.n}. [${x.surface}] ${x.title}: ${x.action} → ${x.expected} — ${x.status}${x.note ? ` (${x.note})` : ''}`).join('\n')}`
        : ''
      return textResult(`Ticket ${displayIdOf(mt)}, type: ${mt.type || 'feature'}\n\n${renderTicket(mt.id) || '(the ticket is empty)'}${demo}`)
    }

    case 'plan_section': {
      const T = missionTicketOf(a.ticket).id
      const section = String(a.section ?? '').replace(/\r\n?/g, '\n').trim()
      const head = /^(#{2,3})\s+(.+)$/.exec(section.split('\n')[0] ?? '')
      if (!head) return textResult('Refused: the part starts with its heading, "## …" or "### Task N: …".', true)
      const plan = mergeSection(String(db.prepare('select plan from ticket where id = ?').get(T)?.plan ?? ''), section)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), T)
      return textResult(`« ${head[2].trim()} » is in the plan.`)
    }

    case 'plan_check': {
      const T = missionTicketOf(a.ticket).id
      const plan = String(db.prepare('select plan from ticket where id = ?').get(T)?.plan ?? '')
      if (!plan.trim()) return textResult('No plan yet: plan_write writes it.', true)
      const n = String(a.task ?? '').trim().replace(/^\D*/, '')
      if (!n || !String(a.box ?? '').trim()) return textResult('Refused: a task number and a box.', true)
      const r = tickBox(plan, n, a.box, String(a.note ?? '').trim())
      if (r.result === 'no-task') return textResult(`No task ${n} in the plan.`, true)
      if (r.result === 'no-box') return textResult(`No box « ${a.box} » under task ${n}.`, true)
      if (r.result === 'already') return textResult('Already ticked.')
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(r.plan, now(), T)
      return textResult(r.left ? `Ticked. ${r.left} box(es) left in task ${n}.` : `Ticked. Task ${n} has every box ticked.`)
    }

    case 'plan_write': {
      const T = missionTicketOf(a.ticket).id
      const plan = String(a.plan ?? '').trim()
      if (!plan) return textResult('Refused: the plan is empty.', true)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), T)
      return textResult('Plan written.')
    }

    case 'ask': {
      if (!FOLDER) return textResult("Jarvis didn't say where to drop the questions.", true)
      // A picture the card can't find is a question the person can't judge: none is asked before every one is there.
      const missing = missingShown(a.questions, process.cwd(), existsSync)
      if (missing.length > 0)
        return textResult(
          `Not asked: ${missing.length === 1 ? 'this file is' : 'these files are'} not there — ${missing.join(', ')}. A relative path is read from your folder (${process.cwd()}); a file of another folder, a worktree's, goes by its absolute path. Make what isn't made yet, then ask.`,
          true,
        )
      // Kept (`later`): the card outlives this session, and Jarvis brings the answer back as a message.
      const later = a.wait === false
      const again = later ? null : waitingCard(a)
      const qid = again ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      if (!again)
        writeFileSync(
          join(FOLDER, `ask-${qid}.json`),
          JSON.stringify({ session_id: SESSION, tool_name: 'ask', tool_input: a, ...(later ? { later: true } : {}) }),
          'utf8',
        )
      // Its card's id in the words: the answer comes back under it, and the chat shows it on this card (shared/keptAsk.ts).
      if (later) return textResult(`Asked (card ${qid}): the card waits for the person; their answer will wake you.`)
      const answer = await waitForAnswer(qid)
      if (answer) {
        askedSinceStep = true
        return textResult(answer)
      }
      keepCard(qid)
      // The words of a kept question's (shared/keptAsk.ts): the chat keeps the card open and shows the answer on it.
      // Never decided for them (2026-10-26: a setup took its stack for lack of an answer within the hour).
      return textResult(
        `Asked (card ${qid}): the card waits for the person; their answer will wake you. No answer within the hour: what you ask is theirs to decide, never take your recommendation for their answer; meanwhile, do only what doesn't rest on it.`,
      )
    }

    case 'preview': {
      const url = String(a.url ?? '').trim()
      /* Web only. A `file://` would give a page the right to read the disk from
         our window, and the agent already reads files with Read. */
      if (!/^https?:\/\//i.test(url)) {
        return textResult('Refused: only http:// and https:// addresses are shown.', true)
      }
      // The page opens in Jarvis's browser, beside the session's conversation.
      screenRequest('open-screen', JSON.stringify({ what: 'url', url, project: PROJECT, session: SESSION }))
      return textResult(`It's on screen, in Jarvis's browser beside the conversation.`)
    }

    case 'device': {
      /* Jarvis starts it (main/devices.ts), as for the person's Simulateur button: one place starts the
         devices, and stops them all when Jarvis quits. We ask, then wait for its answer on the row. */
      const android = a.platform === 'android'
      const name = String(a.name ?? '').trim()
      const { lastInsertRowid: id } = screenRequest(
        'device',
        JSON.stringify({ platform: android ? 'android' : 'ios', name, project: PROJECT, session: SESSION }),
      )
      let started = null
      for (let i = 0; i < 400 && !started; i += 1) {
        await new Promise((r) => setTimeout(r, 500))
        const row = db.prepare('select verdict, note from verdict where id = ?').get(id)
        if (row?.verdict === 'answered') {
          try {
            started = JSON.parse(row.note)
          } catch {
            started = { ok: false, reason: row.note }
          }
        }
      }
      if (!started) return textResult("Jarvis didn't start the device within 200 s: is it running?", true)
      if (!started.ok) return textResult(`The device didn't start: ${started.reason}`, true)
      // Jarvis already showed it in the tool area of this session's screen.
      return textResult(`The device is on screen, in Jarvis's tool area beside the conversation. Its identifier: ${started.device || 'unknown'}. Pass it to axe or adb.`)
    }

    case 'mission_write': {
      if (!PROJECT || !SESSION) return textResult('mission_write draws the map of a mission, and this session is no discussion of a project.', true)
      const at = now()
      let row = db.prepare('select * from mission where session = ?').get(SESSION)
      if (!row) {
        const n = (db.prepare('select max(number) as n from mission where project = ?').get(PROJECT)?.n ?? 0) + 1
        db.prepare('insert into mission (id, project, number, session, created_at, updated_at) values (?, ?, ?, ?, ?, ?)').run(`m${Date.now().toString(36)}`, PROJECT, n, SESSION, at, at)
        row = db.prepare('select * from mission where session = ?').get(SESSION)
      }
      const fields = ['title', 'brief', 'status', 'decisions', 'learned', 'followups', 'pending'].filter((k) => typeof a[k] === 'string')
      if (a.status && !['discussion', 'running', 'paused', 'done'].includes(a.status)) return textResult(`Unknown status: ${a.status}.`, true)
      // A model sometimes escapes its newlines twice: a text with « \n » and no real line break meant line breaks.
      for (const k of fields) if (!a[k].includes('\n') && a[k].includes('\\n')) a[k] = a[k].replace(/\\n/g, '\n')
      for (const k of fields) db.prepare(`update mission set ${k} = ?, updated_at = ? where id = ?`).run(String(a[k]).trim(), at, row.id)
      // Each line of the note, dated the first time it appears; a line rewritten is a new entry, one gone leaves.
      if (['decisions', 'learned', 'followups', 'pending'].some((k) => typeof a[k] === 'string')) {
        const lines = (md) => String(md ?? '').split('\n').map((l) => l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)
        const old = (() => { try { return JSON.parse(row.notes || '[]') } catch { return [] } })()
        const next = []
        for (const [kind, field] of [['decision', 'decisions'], ['learned', 'learned'], ['followup', 'followups'], ['pending', 'pending']]) {
          const text = typeof a[field] === 'string' ? a[field] : row[field]
          for (const l of lines(text)) next.push({ kind, text: l, at: old.find((e) => e.kind === kind && e.text === l)?.at ?? at })
        }
        db.prepare('update mission set notes = ? where id = ?').run(JSON.stringify(next), row.id)
      }
      if (a.status === 'running' && !row.go_at) db.prepare('update mission set go_at = ? where id = ?').run(at, row.id)
      // At the go, the mission gets its own folder: a worktree from the default branch, where every step works,
      // the person's copy of the project untouched. Its files (the map, the tickets, the plans) stay out of git.
      let folderNote = ''
      if (a.status === 'running' && !row.folder && WORKTREES) {
        try {
          const project = db.prepare('select slug from project where path = ?').get(PROJECT)
          // Named after the mission, which says more than a number (2026-10-22): « Flag unknown recipes »
          // → folder mission-2-flag-unknown-recipes, branch mission/2-flag-unknown-recipes.
          const title = String(a.title ?? row.title ?? '')
          const words = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
          const name = words.slice(0, 40).replace(/-[^-]*$/, (w) => (words.length > 40 ? '' : w)).replace(/-+$/, '')
          const tail = name ? `${row.number}-${name}` : `${row.number}`
          const folder = join(WORKTREES, project?.slug ?? 'project', `mission-${tail}`)
          const branch = `mission/${tail}`
          const g = (...args) => execFileSync('git', ['-C', PROJECT, ...args], { encoding: 'utf8' }).trim()
          // The branch the foundation names (`base:` in jarvis.yaml — « tickets start from dev »), else the repo's
          // default; brought up to date first. Mission 1 of 2026-10-24 started from a local `main` twenty days old,
          // without the foundation that lived on `dev`: the brain worked in the person's own folder instead.
          const base = baseBranchOf(PROJECT) || (() => { try { return g('symbolic-ref', '--short', 'refs/remotes/origin/HEAD').replace(/^origin\//, '') } catch { return g('rev-parse', '--abbrev-ref', 'HEAD') } })()
          let start = base
          try { g('fetch', '--quiet', 'origin', base); start = `origin/${base}` } catch { /* no remote, or no network: the local branch */ }
          mkdirSync(dirname(folder), { recursive: true })
          if (!existsSync(folder)) {
            try { g('worktree', 'add', '-b', branch, folder, start) } catch { g('worktree', 'add', folder, branch) }
          }
          // A folder without the foundation is no place for a mission: undone, and the go refused with the reason.
          if (existsSync(join(PROJECT, '.jarvis')) && !existsSync(join(folder, '.jarvis'))) {
            try { g('worktree', 'remove', '--force', folder); g('branch', '-D', branch) } catch { /* left for the person */ }
            db.prepare("update mission set status = 'discussion', go_at = null where id = ?").run(row.id)
            return textResult(`Refused: the mission's folder, made from \`${start}\`, has no \`.jarvis/\`: the foundation lives on another branch. Set \`base: <that branch>\` in .jarvis/jarvis.yaml (jarvis:foundation), then write the go again.`, true)
          }
          const env = linkEnvs(PROJECT, folder)
          const common = g('rev-parse', '--git-common-dir')
          const exclude = join(common.startsWith('/') ? common : join(PROJECT, common), 'info', 'exclude')
          const kept = existsSync(exclude) ? readFileSync(exclude, 'utf8') : ''
          if (!kept.includes('/MISSION.md')) writeFileSync(exclude, `${kept.replace(/\n?$/, '\n')}# Jarvis: a mission's files, beside its code\n/MISSION.md\n/TICKET-*.md\n/PLAN-*.md\n/DEMO-*.md\n`)
          db.prepare('update mission set folder = ?, branch = ? where id = ?').run(folder, branch, row.id)
          folderNote = ` Its folder: ${folder} (branch ${branch}, from ${start}${env.linked ? `, ${env.linked} .env file(s) linked` : ''}): every step works there, never in the project's own folder — name it in each step's brief.`
        } catch (e) {
          folderNote = ` Its folder couldn't be made (${String(e.message ?? e).split('\n')[0]}): the steps work in the project's folder.`
        }
      }
      if (a.status === 'done' && !row.done_at) db.prepare('update mission set done_at = ? where id = ?').run(at, row.id)
      const folderNow = db.prepare('select folder from mission where id = ?').get(row.id)?.folder
      return textResult(`On screen: mission ${row.number}${fields.length ? `, ${fields.join(', ')} updated` : ''}.${folderNote || (folderNow ? ` Its folder: ${folderNow}.` : '')}`)
    }

    case 'mission_read': {
      const m = SESSION ? db.prepare('select * from mission where session = ?').get(SESSION) : null
      if (!m) return textResult("This session carries no mission yet: mission_write starts one when the person turns the discussion into a mission.", true)
      const tickets = db.prepare('select * from ticket where mission = ? order by position').all(m.id)
      const runs = db.prepare("select * from run where mission = ? and parent = '' and ended_at is not null order by started_at").all(m.id)
      const out = [`# Mission: ${m.title}`, '', `Status: ${m.status}${m.folder ? ` · folder: ${m.folder} · branch: ${m.branch}` : ''}`]
      if (m.brief || m.goal) out.push('', '## Brief', m.brief || m.goal)
      // Each line with the day and hour Jarvis first saw it (the note's entries): a fresh brain reading the map must
      // know what came last — a stop asked at 10:00, a tool chosen since — and the text alone doesn't say.
      const notes = (() => { try { return JSON.parse(m.notes || '[]') } catch { return [] } })()
      const dated = (md, kind) => md.split('\n').map((l) => {
        const text = l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()
        const e = text && notes.find((n) => n.kind === kind && n.text === text)
        return e?.at ? `${l} _(${e.at.slice(0, 10)} ${e.at.slice(11, 16)} UTC)_` : l
      }).join('\n')
      if (m.decisions) out.push('', '## Decisions', dated(m.decisions, 'decision'))
      if (m.learned) out.push('', '## Learned', dated(m.learned, 'learned'))
      if (m.followups) out.push('', '## To follow up', dated(m.followups, 'followup'))
      if (m.pending) out.push('', '## Waiting on the person', dated(m.pending, 'pending'))
      out.push('', '## Tickets')
      if (tickets.length === 0) out.push('(none yet)')
      for (const x of tickets) {
        const state = [x.detail, x.status, x.step && `step: ${x.step}`, x.status === 'waiting' && x.wait_text && `waits: ${x.wait_text}`, x.status === 'ready' && x.wait_text && `held: ${x.wait_text}`, x.status === 'dropped' && x.drop_reason && `why: ${x.drop_reason}`].filter(Boolean).join(' · ')
        out.push('', `### ${x.position}. ${displayIdOf(x)} — ${x.title} (${state})`, x.body?.trim() || '(no text yet)')
        if (x.plan?.trim()) {
          const boxes = x.plan.match(/^\s*[-*] \[[ xX]\]/gm) ?? []
          out.push(`Plan: written, ${boxes.filter((b) => /\[[xX]\]/.test(b)).length}/${boxes.length} boxes ticked (ticket_read with this ticket shows it).`)
        }
        for (const r of runs.filter((r) => r.ticket === x.id))
          out.push(`- ${r.step || r.agent}: ${r.outcome || 'ended'}${r.summary ? ` — ${r.summary.split('\n').find((l) => l.trim())?.trim().slice(0, 200)}` : ''}`)
        for (const pr of prsOf(x.id)) out.push(`- PR: ${pr.url} (${pr.state || 'open'})`)
      }
      // What reached where, as the release agent recorded it (release_stages, release_record).
      out.push('', '## Releases')
      const stages = db.prepare('select * from release_stage where project = ? order by part, position, retired').all(m.project)
      const parts = [...new Set(stages.map((x) => x.part))]
      if (parts.length === 0) out.push('(no track declared yet: release_stages, from .jarvis/release.md)')
      for (const part of parts) {
        const live = stages.filter((x) => x.part === part && !x.retired)
        out.push(`- ${part}: ${live.map((x) => `${x.label} (${[x.key, x.gate !== 'auto' && x.gate, x.irreversible && 'irreversible'].filter(Boolean).join(', ')})`).join(' → ') || '(every stage retired)'}`)
      }
      const shipments = shipmentsOfMission(m.id)
      const stageOf = (part, key) => stages.find((x) => x.part === part && x.key === key)
      for (const x of tickets) {
        const touched = [...new Set(shipments.filter((s) => s.tickets.includes(x.id)).map((s) => s.part))]
        if (touched.length === 0) {
          out.push(`- ${displayIdOf(x)}: not shipped anywhere yet`)
          continue
        }
        const said = touched.map((part) => {
          const cells = [...releaseCellsOf(shipments, x.id, part).values()]
          const reached = cells.filter((s) => s.state === 'done').sort((a, b) => (stageOf(part, b.stage)?.position ?? 0) - (stageOf(part, a.stage)?.position ?? 0))[0]
          const open = cells.filter((s) => s.state !== 'done').map((s) => `${s.state} at ${stageOf(part, s.stage)?.label ?? s.stage} (shipment ${s.id})`)
          const at = reached ? `reached ${stageOf(part, reached.stage)?.label ?? reached.stage}${reached.ref ? ` (${reached.ref})` : ''}${reached.rollout !== null ? `, ${reached.rollout} %` : ''}` : 'nothing reached yet'
          return `${part}: ${[at, ...open].join(', ')}`
        })
        out.push(`- ${displayIdOf(x)}: ${said.join('; ')}`)
      }
      return textResult(out.join('\n'))
    }

    case 'release_stages': {
      if (!PROJECT) return textResult("release_stages declares a project's release tracks, and this session has no project.", true)
      const parts = Array.isArray(a.parts) ? a.parts : []
      if (parts.length === 0) return textResult('Refused: at least one part.', true)
      const clean = []
      for (const p of parts) {
        const part = String(p?.part ?? '').trim()
        if (!part) return textResult('Refused: each part has its name, as release.md writes it.', true)
        const stages = (Array.isArray(p.stages) ? p.stages : []).map((x) => ({ key: String(x?.key ?? '').trim(), label: String(x?.label ?? '').trim(), gate: x?.gate, irreversible: x?.irreversible ? 1 : 0 }))
        if (stages.length === 0) return textResult(`Refused: ${part} has no stage.`, true)
        if (stages.some((x) => !x.key || !x.label)) return textResult(`Refused: each stage of ${part} has a key and a label.`, true)
        const bad = stages.find((x) => !['auto', 'person', 'external'].includes(x.gate))
        if (bad) return textResult(`Unknown gate for ${part} « ${bad.key} »: ${bad.gate}.`, true)
        if (new Set(stages.map((x) => x.key)).size !== stages.length) return textResult(`Refused: two stages of ${part} share a key.`, true)
        clean.push({ part, stages })
      }
      const at = now()
      const retiredNow = []
      db.exec('begin')
      try {
        const upsert = db.prepare(
          `insert into release_stage (project, part, position, key, label, gate, irreversible, retired, updated_at) values (?, ?, ?, ?, ?, ?, ?, 0, ?)
           on conflict (project, part, key) do update set position = excluded.position, label = excluded.label, gate = excluded.gate,
             irreversible = excluded.irreversible, retired = 0, updated_at = excluded.updated_at`,
        )
        for (const { part, stages } of clean) {
          const keys = stages.map((x) => x.key)
          for (const old of db.prepare('select key, label from release_stage where project = ? and part = ? and retired = 0').all(PROJECT, part))
            if (!keys.includes(old.key)) {
              db.prepare('update release_stage set retired = 1, updated_at = ? where project = ? and part = ? and key = ?').run(at, PROJECT, part, old.key)
              retiredNow.push(`${part} « ${old.label} »`)
            }
          stages.forEach((x, i) => upsert.run(PROJECT, part, i + 1, x.key, x.label, x.gate, x.irreversible, at))
        }
        db.exec('commit')
      } catch (e) {
        db.exec('rollback')
        return textResult(`The tracks couldn't be written: ${String(e?.message ?? e)}`, true)
      }
      return textResult(
        `On screen: ${clean.map(({ part, stages }) => `${part}: ${stages.map((x) => x.label).join(' → ')}`).join('; ')}.${retiredNow.length ? ` Retired, kept for history: ${retiredNow.join(', ')}.` : ''}`,
      )
    }

    case 'release_record': {
      if (!PROJECT || !SESSION) return textResult("release_record records a shipment of a mission's project, and this session is no discussion of a project.", true)
      const STATES = ['running', 'done', 'failed', 'waiting_person', 'waiting_external', 'rolled_back']
      const ENDED = ['done', 'failed', 'rolled_back']
      if (!STATES.includes(a.state)) return textResult(`Unknown state: ${a.state}.`, true)
      const old = a.id ? db.prepare('select * from release_shipment where id = ? and project = ?').get(String(a.id), PROJECT) : null
      if (a.id && !old) return textResult(`No shipment ${a.id} in this project: omit id to open a new one.`, true)
      const part = String(a.part ?? old?.part ?? '').trim()
      const stage = String(a.stage ?? old?.stage ?? '').trim()
      if (old && (part !== old.part || stage !== old.stage)) return textResult('Refused: a shipment stays on its part and stage; open a new one for another.', true)
      const st = db.prepare('select * from release_stage where project = ? and part = ? and key = ?').get(PROJECT, part, stage)
      if (!st || (!old && st.retired)) {
        const known = db.prepare('select part, key from release_stage where project = ? and retired = 0 order by part, position').all(PROJECT)
        return textResult(
          `Refused: « ${stage} » of « ${part} » is ${st ? 'retired from' : 'not in'} the declared tracks (${known.map((x) => `${x.part}/${x.key}`).join(', ') || 'none'}). Ship only what .jarvis/release.md says: if it doesn't say how, hand back \`asks\` so the brain asks the person to write that stage in release.md first.`,
          true,
        )
      }
      let tickets = null
      if (!old || a.tickets !== undefined) {
        const refs = Array.isArray(a.tickets) ? a.tickets : []
        if (refs.length === 0) return textResult('Refused: a shipment carries at least one ticket (« LAR-3 »).', true)
        tickets = []
        for (const ref of refs) {
          const t = projectTicket(ref)
          if (!t) return textResult(`Unknown ticket: ${ref}.`, true)
          if (!tickets.some((x) => x.id === t.id)) tickets.push(t)
        }
      }
      const proof = a.proof !== undefined ? String(a.proof).trim() : (old?.proof ?? '')
      if (a.state === 'done' && !proof) return textResult('Refused: done needs its proof — one line: the check you ran and what it said.', true)
      if (st.gate === 'person' && !old && a.state !== 'waiting_person')
        return textResult(`Refused: « ${st.label} » waits for the person's yes. Open the shipment as waiting_person and hand back \`asks\`; the brain sends you back with their yes, then update it by its id.`, true)
      if (old && ENDED.includes(old.state) && a.state !== old.state && !(old.state === 'done' && a.state === 'rolled_back'))
        return textResult(`Refused: shipment ${old.id} ended ${old.state}. To redo it, open a new one with retries: "${old.id}".`, true)
      if (a.retries !== undefined && !db.prepare('select 1 from release_shipment where id = ? and project = ?').get(String(a.retries), PROJECT))
        return textResult(`Unknown shipment to retry: ${a.retries}.`, true)
      const rollout = a.rollout !== undefined ? Math.round(Number(a.rollout)) : (old?.rollout ?? null)
      if (rollout !== null && !(rollout >= 0 && rollout <= 100)) return textResult('Refused: rollout is a percent, 0 to 100.', true)
      const kept = shipmentLinksOf({ links: old?.links })
      const checked = a.links !== undefined ? checkShipmentLinks(a.links, kept) : { links: kept }
      if (checked.error) return textResult(checked.error, true)
      const links = JSON.stringify(checked.links)
      const at = now()
      const id = old?.id ?? `sh${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const endedAt = ENDED.includes(a.state) ? (old && old.state === a.state ? old.ended_at : at) : null
      const run = db.prepare("select id from run where session = ? and ended_at is null and (step = 'release' or agent like '%release%') order by started_at desc limit 1").get(SESSION)?.id ?? old?.run ?? null
      const field = (k) => (a[k] !== undefined ? String(a[k]).trim() : (old?.[k] ?? ''))
      db.exec('begin')
      try {
        if (old)
          db.prepare('update release_shipment set state = ?, ref = ?, rollout = ?, proof = ?, link = ?, links = ?, retries = ?, run = ?, updated_at = ?, ended_at = ? where id = ?').run(
            a.state, field('ref'), rollout, proof, field('link'), links, a.retries !== undefined ? String(a.retries) : old.retries, run, at, endedAt, id,
          )
        else
          db.prepare(
            'insert into release_shipment (id, project, part, stage, state, ref, rollout, proof, link, links, retries, session, run, started_at, updated_at, ended_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ).run(id, PROJECT, part, stage, a.state, field('ref'), rollout, proof, field('link'), links, a.retries !== undefined ? String(a.retries) : null, SESSION, run, at, at, endedAt)
        if (tickets) {
          db.prepare('delete from release_shipment_ticket where shipment = ?').run(id)
          for (const t of tickets) db.prepare('insert into release_shipment_ticket (shipment, ticket) values (?, ?)').run(id, t.id)
        }
        db.exec('commit')
      } catch (e) {
        db.exec('rollback')
        return textResult(`The shipment couldn't be written: ${String(e?.message ?? e)}`, true)
      }
      const carried = db.prepare('select t.* from release_shipment_ticket st join ticket t on t.id = st.ticket where st.shipment = ? order by t.number').all(id).map(displayIdOf)
      return textResult(
        `Shipment ${id}: ${part} → ${st.label}, ${a.state}${rollout !== null ? ` at ${rollout} %` : ''}, carrying ${carried.join(', ')}.` +
          (checked.links.length ? ` Links: ${checked.links.map((l) => `${l.label} (${l.kind})`).join(', ')}.` : '') +
          (a.link !== undefined ? ' link is deprecated and shows untyped: give links, each with its kind.' : ''),
      )
    }

    case 'gallery_keep': {
      const m = SESSION ? db.prepare('select * from mission where session = ?').get(SESSION) : null
      if (!m) return textResult("gallery_keep keeps a media in this session's mission's gallery, and this session carries no mission.", true)
      const checked = checkGalleryItem(a)
      if (checked.error) return textResult(checked.error, true)
      let image
      if (checked.kind === 'image') {
        // A demo capture lives in the base, and the screen shows it at Jarvis's address (`atelier://demo/<step id>`):
        // read from there and known by that address, it is the one the conversation shows, a single item either way.
        const demo = /^atelier:\/\/demo\/(\d+)/.exec(String(a.path ?? ''))
        if (demo || a.ticket !== undefined || a.step !== undefined) {
          const capture = demo
            ? db.prepare('select s.id, s.screenshot from demo_step s join demo d on d.id = s.demo join ticket t on t.id = d.ticket where s.id = ? and t.mission = ?').get(Number(demo[1]), m.id)
            : db.prepare('select s.id, s.screenshot from demo_step s join demo d on d.id = s.demo where d.ticket = ? and s.n = ? and s.screenshot is not null order by d.id desc limit 1').get(missionTicketOf(a.ticket)?.id ?? '', Number(a.step))
          if (!capture?.screenshot) return textResult("Refused: no capture of this mission's demos there: a ticket of the mission and a step that has a screenshot.", true)
          image = { bytes: capture.screenshot, address: `atelier://demo/${capture.id}` }
        } else {
          if (!a.path) return textResult('Refused: an image needs its path, or a demo capture its ticket and step.', true)
          const file = resolve(String(a.path))
          try {
            // Known by the address it was given, as the conversation would show it (`![](path)`).
            image = { bytes: readFileSync(file), address: String(a.path) }
          } catch {
            return textResult(`Refused: ${file} can't be read.`, true)
          }
        }
      }
      const r = insertGalleryItem(db, { mission: m.id, kind: checked.kind, title: checked.title, source: checked.source, image, by: 'jarvis', at: now() })
      if (r.error !== undefined) return textResult(r.error, true)
      const shown = image?.address.startsWith('atelier://') ? ` Its address: ${image.address}.` : ''
      return textResult((r.fresh ? `In the gallery: « ${r.item.title} » (${r.item.kind}).` : `Already in the gallery: « ${r.item.title} ».`) + shown)
    }

    case 'mission_ticket': {
      const m = SESSION ? db.prepare('select * from mission where session = ?').get(SESSION) : null
      if (!m) return textResult('mission_ticket writes a ticket of this session\'s mission, and it has none yet: mission_write first.', true)
      const position = Math.trunc(Number(a.position))
      if (!(position >= 1)) return textResult('Refused: position counts from 1.', true)
      const enums = { detail: ['rough', 'precise'], type: ['feature', 'bug'], status: ['upcoming', 'running', 'waiting', 'ready', 'shipped', 'dropped'], step: ['plan', 'code', 'review', 'demo', 'test', 'release'], wait_kind: ['test', 'question', 'release'] }
      for (const [k, ok] of Object.entries(enums)) if (a[k] !== undefined && !ok.includes(a[k])) return textResult(`Unknown ${k}: ${a[k]}.`, true)
      const at = now()
      let t = db.prepare('select * from ticket where mission = ? and position = ?').get(m.id, position)
      if (!t) {
        if (!a.title) return textResult('Refused: a new ticket needs its title.', true)
        const project = db.prepare('select slug from project where path = ?').get(m.project)
        const id = Math.random().toString(36).slice(2, 11).padEnd(9, '0')
        db.prepare(
          `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, mission, position, detail, status)
           values (?, ?, ?, ?, ?, 'ready', ?, ?, (select coalesce(max(number), 0) + 1 from ticket where project = ?), ?, ?, 'rough', 'upcoming')`,
        ).run(id, m.project, project?.slug ?? '', a.type ?? 'feature', String(a.title).trim(), at, at, m.project, m.id, position)
        t = db.prepare('select * from ticket where id = ?').get(id)
      }
      const fields = ['title', 'body', 'detail', 'type', 'status', 'step', 'wait_kind', 'wait_text', 'drop_reason'].filter((k) => a[k] !== undefined)
      for (const k of fields) db.prepare(`update ticket set ${k} = ?, updated_at = ? where id = ?`).run(String(a[k]).trim(), at, t.id)
      // What it waited for ends with the wait: a new status clears it unless it waits again.
      // Ready keeps only the sentence passed with it (« ships with the others at the mission's end »).
      if (a.status && a.status !== 'waiting') db.prepare("update ticket set wait_kind = '', wait_text = ? where id = ?").run(a.status === 'ready' && a.wait_text !== undefined ? String(a.wait_text).trim() : '', t.id)
      // The code step over, a task built whole is committed: its « Committed » box follows the fact, not the lead's
      // memory (2026-10-24: with the review under way, task 4 still showed as in progress).
      if (t.step === 'code' && a.step && ['review', 'demo', 'test', 'release'].includes(a.step)) {
        const ticked = committedAfterCode(String(t.plan ?? ''))
        if (ticked !== t.plan) db.prepare('update ticket set plan = ? where id = ?').run(ticked, t.id)
      }
      db.prepare('update mission set updated_at = ? where id = ?').run(at, m.id)
      const row = db.prepare('select * from ticket where id = ?').get(t.id)
      return textResult(`On screen: ticket ${position} (${displayIdOf(row)}) — ${row.status}${row.step ? `, ${row.step}` : ''}.`)
    }

    case 'project_sketch': {
      if (!PROJECT) return textResult('project_sketch draws a project being set up, and this session has no project.', true)
      const row = db.prepare('select sketch from project where path = ?').get(PROJECT)
      if (!row) return textResult("This project isn't in Jarvis.", true)
      let passing = []
      if (a.step !== undefined) {
        const was = JSON.parse(row.sketch || '{}')
        const flow = workflowOf(String(a.flow ?? was.flow ?? ''))
        // A step passed whole: checked as its first step, the setup then stands at its last.
        if (typeof a.passed === 'string' && a.passed.trim()) {
          const text = flow ? flowText(flow) : null
          passing = text ? leafSteps(text, flowText).map((l) => l.path).filter((x) => x === a.step || x.startsWith(`${a.step}/`)) : []
        }
        const refused = checkStep(flow, passing[0] ?? String(a.step), flowText, flow === workflowOf(was.flow) ? String(was.step ?? '') : '', askedSinceStep)
        if (refused) return textResult(refused, true)
      }
      if (a.done === true) {
        const was = JSON.parse(row.sketch || '{}')
        const refused = checkDone(workflowOf(String(a.flow ?? was.flow ?? '')), String(a.step ?? was.step ?? ''), flowText)
        if (refused) return textResult(refused, true)
      }
      const p = mergeSketch(row.sketch, passing.length ? { ...a, step: passing.at(-1), passedSteps: passing } : a)
      // Leaving a step passed asks nothing of the person: its gate, if it held one, wasn't theirs to open.
      if (a.step !== undefined) askedSinceStep = passing.length > 0
      db.prepare('update project set sketch = ? where path = ?').run(JSON.stringify(p), PROJECT)
      return textResult(p.done ? `On screen: ${p.flow}, done.` : p.step ? `On screen: ${p.flow}, at « ${p.step} ».` : `On screen: ${p.stakes.length} stake(s), ${p.parts.length} part(s).`)
    }

    case 'secret_set': {
      const project = PROJECT
      if (!project) return textResult('No project for this session.', true)
      const name = String(a.name ?? '').trim()
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name)) return textResult('Refused: a name in UPPER_CASE_WITH_UNDERSCORES (TEST_EMAIL).', true)
      const value = String(a.value ?? '')
      if (!value) return textResult('Refused: the value is empty.', true)
      const scope = scopeOf(a.scope)
      // Never at rest in clear: sealed with the key this run of Jarvis published, opened by its main process only.
      const key = db.prepare('select value from setting where key = ?').get(SEAL_KEY_SETTING)?.value
      if (!key) return textResult("Jarvis isn't ready to receive a value: nothing stored. Try again in a moment.", true)
      db.prepare('insert into secret_pending (scope, project, name, value, at) values (?, ?, ?, ?, ?)').run(scope, project, name, seal(key, value), now())
      return textResult(
        `${name} goes into Jarvis's vault, ${scope === GLOBAL ? 'global (every project)' : 'for this project'}, and within seconds into the file that holds this session's secrets. ` +
          `A command that needs it: ${SOURCE_SECRETS} (with $${name}). Don't write the value anywhere else.`,
      )
    }

    case 'demo_plan': {
      // A mission's ticket: its demo agent plays as soon as the scenario is written — one attempt opens, running.
      const T = missionTicketOf(a.ticket).id
      if (!runningDemo(T)) {
        if (db.prepare("select id from demo where state = 'running'").get())
          return textResult("Another ticket's AI demo holds the simulator. Wait a few minutes (Bash sleep), then write the scenario again.", true)
        const last = db.prepare('select attempt from demo where ticket = ? order by id desc limit 1').get(T)
        db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, started_at, session, origin) values (?, ?, 'running', 0, ?, ?, ?, ?)").run(
          T, (last?.attempt ?? 0) + 1, now(), now(), SESSION ?? '', last ? 'fix' : 'code',
        )
      }
      const d = runningDemo(T)
      if (!d) return textResult("No demo running for this ticket: Jarvis didn't start you for that.", true)
      const steps = Array.isArray(a.steps) ? a.steps : []
      if (steps.length === 0) return textResult('Refused: at least one step.', true)
      const cleanSteps = steps.map((e) => ({ action: String(e?.action ?? '').trim(), expected: String(e?.expected ?? '').trim(), surface: String(e?.surface ?? '').trim().slice(0, 40), title: String(e?.title ?? '').trim().slice(0, 90) }))
      if (cleanSteps.some((e) => !e.action || !e.expected))
        return textResult('Refused: each step has an action AND an observable expected result.', true)
      if (cleanSteps.some((e) => !e.surface)) return textResult('Refused: each step says where it is played (surface: « iOS », « Back-office »…).', true)
      if (cleanSteps.some((e) => !e.title)) return textResult('Refused: each step has a title, a few plain words without code.', true)
      const reportedCount = db
        .prepare("select count(*) as n from demo_step where demo = ? and status <> 'todo'")
        .get(d.id).n
      if (reportedCount > 0) return textResult('Refused: steps are already reported, the scenario can no longer be rewritten.', true)
      db.exec('begin')
      try {
        db.prepare('delete from demo_step where demo = ?').run(d.id)
        // The state is written explicitly: the column's default predates the English rename.
        const ins = db.prepare("insert into demo_step (demo, n, action, expected, surface, title, status) values (?, ?, ?, ?, ?, ?, 'todo')")
        cleanSteps.forEach((e, i) => ins.run(d.id, i + 1, e.action, e.expected, e.surface, e.title))
        db.prepare('update demo set planned_at = ? where id = ?').run(now(), d.id)
        db.exec('commit')
      } catch (e) {
        db.exec('rollback')
        return textResult(`The scenario couldn't be written: ${String(e?.message ?? e)}`, true)
      }
      if (d.state === 'toTest')
        return textResult(`Test plan written, ${cleanSteps.length} steps. Stop here: you don't start the app and you report no step.`)
      return textResult(
        `Scenario written, ${cleanSteps.length} steps. Put the device in Jarvis (device) or the page (preview) BEFORE launching the app, then play and report each step with demo_step.`,
      )
    }

    case 'demo_step': {
      const mt = missionTicketOf(a.ticket)
      // A mission's step lands on the ticket's latest attempt, running or not: whatever closed it (a turn's end, a
      // restart), the agent that played the step can still write it down.
      const d = runningDemo(mt.id) ?? db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(mt.id)
      if (!d) return textResult('No demo running for this ticket.', true)
      const n = Number(a.n)
      const step = db.prepare('select id from demo_step where demo = ? and n = ?').get(d.id, n)
      if (!step) return textResult(`Refused: step ${a.n} isn't in the scenario. Write the scenario first with demo_plan.`, true)
      const status = String(a.status ?? '')
      if (!['ok', 'failed', 'blocked'].includes(status)) return textResult('Refused: `status` is ok, failed or blocked.', true)
      const note = String(a.note ?? '').trim()
      if (status !== 'ok' && !note) return textResult('Refused: a failed or blocked step says what you saw, or why.', true)
      let bytes = null
      let filePath = ''
      if (a.screenshot) {
        const raw = String(a.screenshot)
        filePath = raw.startsWith('/') ? raw : join(FOLDER, 'demo', raw)
        try {
          bytes = readFileSync(filePath)
        } catch {
          return textResult(`Refused: the screenshot ${filePath} can't be found. Take it, then report the step.`, true)
        }
        const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
        if (!png) return textResult('Refused: the screenshot must be a PNG image.', true)
        if (bytes.length > MAX_GALLERY_BYTES) return textResult('Refused: the screenshot is over 15 MB.', true)
      }
      db.prepare(
        'update demo_step set status = ?, note = ?, ended_at = ?, screenshot = coalesce(?, screenshot), screenshot_path = ? where id = ?',
      ).run(status, note, now(), bytes, filePath, step.id)
      const remaining = db
        .prepare("select n from demo_step where demo = ? and status = 'todo' order by n")
        .all(d.id)
        .map((r) => r.n)
      const allOk =
        remaining.length === 0 &&
        db.prepare("select count(*) as n from demo_step where demo = ? and status != 'ok'").get(d.id).n === 0
      if (remaining.length === 0) {
        // Nobody chains a ticket the session carries: the attempt closes on its outcome here.
        const statuses = db.prepare('select status from demo_step where demo = ?').all(d.id).map((r) => r.status)
        const outcome = statuses.includes('blocked') ? 'blocked' : statuses.includes('failed') ? 'failed' : 'passed'
        db.prepare('update demo set state = ?, ended_at = ? where id = ?').run(outcome, now(), d.id)
        // Passing at last, its old summary of what failed is wrong.
        if (outcome === 'passed') db.prepare("update demo set summary = '', todo = '[]' where id = ?").run(d.id)
      }
      return textResult(
        remaining.length === 0
          ? allOk
            ? 'Every step is reported: the demo is over. Stop now, without a report; Jarvis takes it from here.'
            : 'Every step is reported. Last gesture: demo_summary — why, in one sentence, and what the person must do for the next attempt to pass. Then stop, without a report.'
          : `Step ${n} reported${bytes ? ', screenshot kept' : ', without screenshot'}. Left: ${remaining.join(', ')}.`,
      )
    }

    case 'demo_summary': {
      // The latest attempt, even if Jarvis closed it as the session finished its turn.
      const T = missionTicketOf(a.ticket).id
      const d = runningDemo(T) ?? db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(T)
      if (!d) return textResult('No demo for this ticket.', true)
      const why = String(a.why ?? '').trim()
      if (!why) return textResult('Refused: say in one sentence why the demo is blocked or fails.', true)
      const todo = (Array.isArray(a.todo) ? a.todo : []).map((x) => String(x).trim()).filter(Boolean)
      db.prepare('update demo set summary = ?, todo = ? where id = ?').run(why, JSON.stringify(todo), d.id)
      return textResult('Summary kept. Stop now; Jarvis takes it from here.')
    }

    case 'secret_list': {
      const project = PROJECT
      if (!project) return textResult('No project for this session.', true)
      return textResult(secretListText(project))
    }

    case 'secret_request': {
      const project = PROJECT
      if (!project) return textResult('No project for this session.', true)
      const name = String(a.name ?? '').trim()
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name)) return textResult('Refused: a name in UPPER_CASE_WITH_UNDERSCORES (TEST_PASSWORD).', true)
      // An app variable: the .env file it goes to, checked now (inside the repo, a .env name, ignored by git).
      const target = a.file === undefined || String(a.file).trim() === '' ? null : envFileTarget(project, String(a.file))
      if (target && !target.ok) return textResult(`Refused: ${target.reason}.`, true)
      const scope = scopeOf(a.scope)
      if (target && scope === GLOBAL) return textResult("Refused: an app variable goes to this repo's .env file, never to every project.", true)
      const id = db
        .prepare('insert into secret_request (project, folder, session, name, why, file, scope, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(project, TICKET, SESSION, name, String(a.why ?? '').trim(), target?.rel ?? '', scope, now()).lastInsertRowid
      // Wait for the person, like `ask`: the screen shows a card, the value goes to the store.
      const deadline = Date.now() + 55 * 60_000
      while (Date.now() < deadline) {
        const r = db.prepare('select answer, file from secret_request where id = ? and answered_at is not null').get(id)
        if (r) {
          if (r.answer === 'refused') return textResult(`The person didn't give ${name}. Do without it, or say so in your verdict.`)
          // Already in one of the project's .env files: one value, one place — the command loads that file.
          if (r.answer === 'in-env')
            return textResult(
              `${name} is already in ${r.file}, nothing was copied. A command that needs it loads that file: ${loadEnv(project, r.file)} ` +
                '(sourced, never read). Never display the value, never write it to any other file, never commit it.',
            )
          if (target)
            return textResult(
              `${name} is written in ${target.rel}, where the app reads it. A command that needs it loads that file: set -a; . '${target.path}'; set +a; <command> ` +
                '(sourced, never read). Never display the value, never write it to any other file, never commit it.',
            )
          return textResult(
            `${name} is in Jarvis's vault, ${scope === GLOBAL ? 'global (every project)' : 'for this project'}, and in the file that holds this session's secrets, always current. ` +
              `A command that needs it: ${SOURCE_SECRETS} (with $${name}; the file is sourced, never read). ` +
              'Never display the value, never write it to any file, never commit it.',
          )
        }
        await new Promise((res) => setTimeout(res, 1000))
      }
      // Nobody answered in time: the request leaves the screen with the wait (its window, its block in the conversation).
      db.prepare("update secret_request set answered_at = ?, answer = 'expired' where id = ? and answered_at is null").run(now(), id)
      return textResult(`No answer for ${name}: do without it, or ask again later.`, true)
    }

    case 'ticket_pr': {
      const url = String(a.url ?? '').trim()
      const m = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/(\d+)/.exec(url)
      if (!m) return textResult('Refused: a GitHub PR link, https://github.com/<owner>/<repo>/pull/<n>.', true)
      const t = a.ticket ? projectTicket(a.ticket) : null
      if (!t) return textResult(a.ticket ? `No ticket ${a.ticket} in this project.` : 'Name the ticket: `ticket`, its id (« LAR-3 »).', true)
      // Beside the ticket's other PRs, never in their place: a ticket touching two repos has one in each.
      const repo = /github\.com\/([^/]+\/[^/]+)\/pull\//.exec(url)[1]
      const own = repo === githubRepoOf(t.project) ? 1 : 0
      db.prepare(
        `insert into pull_request (ticket, repo, number, url, state, own, opened_at) values (?, ?, ?, ?, 'OPEN', ?, ?)
         on conflict (ticket, url) do nothing`,
      ).run(t.id, repo, Number(m[1]), url, own, now())
      db.prepare('update ticket set updated_at = ? where id = ?').run(now(), t.id)
      return textResult(
        own
          ? `PR #${m[1]} is linked to ${displayIdOf(t)}: the board follows its state.`
          : `PR #${m[1]} (${repo}) is linked to ${displayIdOf(t)} beside its others: the board follows it. The PR in the project's own repo stays the person's click, « Valider et ouvrir la PR ».`,
      )
    }

    case 'project_list': {
      const rows = db
        .prepare('select p.name, p.path, (select count(*) from ticket t where t.project = p.path) as tickets from project p order by p.name')
        .all()
      if (rows.length === 0) return textResult('Jarvis has no project.')
      const home = PROJECT
      return textResult(rows.map((r) => `${r.name} — ${r.path} — ${r.tickets} ticket(s)${r.path === home ? ' (this session)' : ''}`).join('\n'))
    }

    case 'conversation_title': {
      if (!SESSION || !PROJECT) return textResult('No conversation for this session.', true)
      if (db.prepare('select 1 from mission where session = ?').get(SESSION))
        return textResult("This conversation is a mission: its title is the mission's (mission_write).", true)
      const others = otherTitles()
      const listed = others.length ? `\nThe project's other conversations: ${others.map((x) => `« ${x} »`).join(', ')}.` : ''
      const r = checkDiscussionTitle(a.title, others)
      if (r.error) return textResult(`Refused: ${r.message}.${listed}`, true)
      db.prepare('insert into discussion (session, project, created_at, title) values (?, ?, ?, ?) on conflict(session) do update set title = excluded.title').run(
        SESSION, PROJECT, now(), r.title,
      )
      return textResult(`Named « ${r.title} ».${listed}`)
    }

    case 'screen_open': {
      const what = String(a.what ?? '')
      const home = PROJECT
      if (what === 'url') {
        const url = String(a.url ?? '').trim()
        if (!/^https?:\/\//i.test(url)) return textResult('Refused: only http:// and https:// addresses open.', true)
        screenRequest('open-screen', JSON.stringify({ what, url, project: home, session: SESSION }))
        return textResult("It's on screen, in Jarvis's browser.")
      }
      return textResult("Refused: what is 'url'.", true)
    }

    case 'notify': {
      const title = String(a.title ?? '').trim()
      const body = String(a.body ?? '').trim()
      if (!title) return textResult('Refused: a title.', true)
      screenRequest('notify', JSON.stringify({ title, body, project: PROJECT, session: SESSION }))
      return textResult('Sent.')
    }

    case 'todo_add': {
      if (!PROJECT) return textResult('No project for this session.', true)
      const r = insertTodo(db, { project: PROJECT, text: a.text, session: SESSION, at: now() })
      if (r.error) return textResult(r.error, true)
      // Jarvis's screen reads the list again: the page and its count in the sidebar move.
      screenRequest('todos', JSON.stringify({ project: PROJECT }))
      return textResult(`Noted: « ${r.todo.text} ».`)
    }

    case 'todo_list': {
      if (!PROJECT) return textResult('No project for this session.', true)
      const rows = db.prepare(`select ${TODO_COLUMNS} from todo where project = ? and done_at is null order by created_at desc, id desc`).all(PROJECT)
      const done = db.prepare('select count(*) as n from todo where project = ? and done_at is not null').get(PROJECT).n
      const left = rows.length ? rows.map((r) => `- ${r.text}`).join('\n') : 'Nothing left to do.'
      return textResult(`${left}\n\n${done} done.`)
    }

    case 'mcp_list':
    case 'mcp_add':
    case 'mcp_check':
    case 'mcp_remove': {
      /* Jarvis does it (main/mcpTools.ts): it holds the secrets a server is tried with, and the running session the
         change is plugged into. We ask, then wait for its answer on the row — a local server may take a minute to start. */
      if (!PROJECT) return textResult('No project for this session.', true)
      const { lastInsertRowid: id } = screenRequest('mcp', JSON.stringify({ op: name, args: a, project: PROJECT, session: SESSION, folder: TICKET }))
      for (let i = 0; i < 300; i += 1) {
        await new Promise((r) => setTimeout(r, 500))
        const row = db.prepare('select verdict, note from verdict where id = ?').get(id)
        if (row?.verdict !== 'answered') continue
        try {
          const out = JSON.parse(row.note)
          return textResult(String(out.text ?? ''), out.isError === true)
        } catch {
          return textResult(row.note, true)
        }
      }
      return textResult("Jarvis didn't answer within 150 s: is it running?", true)
    }

    case 'mcp_login': {
      /* Jarvis shows a card in this conversation and, on the person's click, the provider's page in a window of its own
         (main/mcpSignIn.ts); Claude Code does the OAuth. We wait for the person, as for a secret. */
      if (!PROJECT) return textResult('No project for this session.', true)
      const server = String(a.name ?? '').trim()
      if (!server) return textResult('Refused: `name`, the server as mcp_list names it.', true)
      const { lastInsertRowid: id } = screenRequest('mcp-login', JSON.stringify({ name: server, project: PROJECT, session: SESSION, folder: TICKET }))
      const deadline = Date.now() + 20 * 60_000
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 1000))
        const row = db.prepare('select verdict, note from verdict where id = ?').get(id)
        if (row?.verdict !== 'answered') continue
        try {
          const out = JSON.parse(row.note)
          return textResult(JSON.stringify(out, null, 2), out.status === 'failed')
        } catch {
          return textResult(row.note, true)
        }
      }
      return textResult(JSON.stringify({ status: 'cancelled', tools: [], message: 'No answer from the person in 20 minutes: the card left the screen. Ask again when they are back.' }, null, 2))
    }

    case 'setup_open': {
      const home = PROJECT
      if (!home) return textResult('No project for this session.', true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        TICKET, SESSION, 'open-setup', 'requested', home, now(),
      )
      return textResult("The setup screen is opening in Jarvis. Tell the person in one sentence, and write nothing yourself.")
    }

    default:
      return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
  }
})

await server.connect(new StdioServerTransport())
