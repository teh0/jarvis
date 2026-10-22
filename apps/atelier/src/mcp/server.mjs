#!/usr/bin/env node
/**
 * The atelier's MCP server.
 *
 * It gives a session access to ITS ticket's data, and nothing else: the id is
 * passed as an argument at launch, never chosen by the agent.
 *
 * The point isn't tidiness, it's that the rules become ENFORCEABLE. As long as
 * the ticket was a file, "never overwrite what exists" was an instruction we
 * hoped would be followed. Here, the ticket's shape is checked on write, and a
 * session only sees its own ticket.
 *
 * It runs in a separate node process, launched by the session through its
 * .mcp.json. Hence no dependency on the atelier: it only shares the SQLite
 * database.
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
import { join, dirname } from 'node:path'

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? '' : (process.argv[i + 1] ?? '')
}

const TICKET = arg('ticket')
const PHASE = arg('phase') || 'cleanup'
const SESSION = arg('session')
const DB_PATH = arg('db')
/** A discussion's project (its repo path): where `ticket_create` puts its tickets. */
const PROJECT = arg('project')
const WORKTREES = arg('worktrees')
if (!TICKET || !DB_PATH) {
  console.error("atelier-mcp : --ticket et --db sont requis")
  process.exit(2)
}

const db = new DatabaseSync(DB_PATH)

const now = () => new Date().toISOString()

/** A ticket's title is its first line "# …". */
const titleOf = (body) => {
  const l = body.split('\n')[0] ?? ''
  return l.startsWith('# ') ? l.slice(2).trim() : ''
}

const readTicket = (id = TICKET) =>
  db
    .prepare(
      'select title, body, plan, phase, type, origin from ticket where id = ?',
    )
    .get(id) ?? null

/** The ticket as it reads: its request, then its plan. */
function renderTicket(id = TICKET) {
  const t = readTicket(id)
  if (!t) return "This ticket doesn't exist."
  /* The plan lives apart from the request (its own tab), but whoever reads the
     ticket reads both: the request first, then the plan. */
  const body = t.plan?.trim() ? `${t.body || ''}\n\n# Plan\n\n${t.plan.trim()}\n` : t.body
  return body || ''
}

/** A release session carries "release-<n>" in place of a ticket. */
const RELEASE_ID = PHASE === 'release' ? Number(TICKET.replace(/^release-/, '')) || 0 : 0

const ticketProject = () =>
  RELEASE_ID
    ? (db.prepare('select project from releases where id = ?').get(RELEASE_ID)?.project ?? '')
    : (db.prepare('select project from ticket where id = ?').get(TICKET)?.project ?? '')

/** A ticket of the session's project, from « BAS-2 » or « 2 »; null if the board has none. */
const projectTicket = (ref) => {
  const home = PROJECT || ticketProject()
  const n = Number(/(\d+)\s*$/.exec(String(ref ?? '').trim())?.[1] ?? NaN)
  if (!home || !Number.isFinite(n)) return null
  return db.prepare('select * from ticket where project = ? and number = ?').get(home, n) ?? null
}

/** A ticket's PRs, one per repo it touches (the pull_request table), in the order they were opened. */
const prsOf = (id) => db.prepare('select * from pull_request where ticket = ? order by opened_at').all(id)

/** Where a ticket's PRs stand together: open while one is to merge, merged once every one not closed is, the project's own among them (shared/pr.ts). */
const prsState = (prs) => {
  if (prs.length === 0) return ''
  const live = prs.filter((p) => p.state !== 'CLOSED')
  if (live.length === 0) return 'CLOSED'
  return live.some((p) => p.own) && live.every((p) => p.state === 'MERGED') ? 'MERGED' : 'OPEN'
}

/** A folder's GitHub repo, `owner/name`, from its `origin`; '' when it has none (main/db.ts githubRepoOf). */
const githubRepoOf = (folder) => {
  try {
    const url = execFileSync('git', ['-C', folder, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return /github\.com[:/](.+?)(?:\.git)?$/.exec(url)?.[1] ?? ''
  } catch {
    return ''
  }
}

/** The tickets it waits on whose PR isn't merged yet: it doesn't start before (a ticket's `blocked_by`). */
const waitingOn = (t) =>
  String(t.blocked_by ?? '')
    .split(',')
    .filter(Boolean)
    .map((id) => db.prepare('select * from ticket where id = ?').get(id))
    .filter((b) => b && prsState(prsOf(b.id)) !== 'MERGED')

/** A request for the screen: Jarvis's main process reads it within a second (verdict table). */
const screenRequest = (step, note) =>
  db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
    TICKET, SESSION, step, 'requested', note, now(),
  )

/** "BAS-12": same derivation as shared/format.ts (shortId). */
const displayIdOf = (t) => {
  if (!t.number) return t.id
  const name = db.prepare('select name from project where path = ?').get(t.project)?.name ?? t.project.split('/').pop() ?? ''
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean)
  const raw = words.length === 0 ? 'TCK' : words.length >= 3 ? words.slice(0, 3).map((m) => m[0]).join('') : words.join('')
  return `${raw.slice(0, 3).toUpperCase()}-${t.number}`
}

/**
 * The design to follow: the ticket's Figma screen, then the project's Figma
 * files. A database that hasn't run the migration yet has neither: stay
 * silent rather than fail.
 */
function designs() {
  let screen = ''
  let files = []
  try {
    screen = db.prepare('select figma from ticket where id = ?').get(TICKET)?.figma ?? ''
  } catch {
    /* missing column */
  }
  try {
    const p = ticketProject()
    if (p) files = db.prepare('select name, link, account from figma_file where project = ? order by id').all(p)
  } catch {
    /* missing table */
  }
  if (!screen && files.length === 0) return ''
  // The ticket's screen reads through the account of its file, else of the project's first file.
  const screenFile = files.find((f) => figmaIdOf(f.link) === figmaIdOf(screen)) ?? files[0]
  const via = (f) => {
    const s = framelinkOf(f?.account ?? null)
    return s ? ` → server ${s}` : ''
  }
  const anyServer = [screenFile, ...files].some((f) => framelinkOf(f?.account ?? null))
  return (
    `\n\n---\n\nTHE FIGMA DESIGN. ` +
    (screen
      ? `This ticket's screen: ${screen}${via(screenFile)}\nThat is the one you follow.`
      : `This ticket has no Figma screen of its own; the project's files can serve as reference.`) +
    (anyServer
      ? ` Read a design with get_figma_data (fileKey and nodeId taken from the link) from its account's server; figma_current says which screen the user is looking at in the Figma tab.`
      : screen
        ? ` Read it with a Figma MCP if you have one.`
        : '') +
    (files.length > 0 ? `\nThe project's Figma files:\n${files.map((f) => `- ${f.name}: ${f.link}${via(f)}`).join('\n')}` : '')
  )
}

/** The Figma accounts, without their token. A base without the table has none. */
function figmaAccountsList() {
  try {
    return db.prepare("select id, name, slug, token != '' and token_state != 'redo' as mcp from figma_account order by id").all()
  } catch {
    return []
  }
}

/**
 * The Framelink server that reads an account's designs, as Jarvis names it in
 * the session's MCP file (shared/figma.ts, serverNameOf); a link without
 * account goes to the first account. Empty when that account has no MCP access.
 */
function framelinkOf(account) {
  const accounts = figmaAccountsList()
  const a = accounts.find((x) => x.id === account) ?? accounts[0]
  return a && a.mcp ? `figma-${a.slug}` : ''
}

/** The demo THIS session is running: the one carrying its id, otherwise the ticket's running one. */
const runningDemo = (ticket = TICKET) =>
  (SESSION ? db.prepare("select * from demo where ticket = ? and session = ? and state = 'running'").get(ticket, SESSION) : null) ??
  db.prepare("select * from demo where ticket = ? and state = 'running' order by id desc limit 1").get(ticket) ??
  null

/**
 * In a mission's session, the ticket of that mission a tool names (« LAR-3 »): its steps run in subagents of the
 * brain's session, which carries no ticket of its own. Null elsewhere, or for a ticket of another mission.
 */
const missionTicketOf = (ref) => {
  if (ATTACHED_TICKET || !ref || !SESSION) return null
  const t = projectTicket(ref)
  const m = db.prepare('select id from mission where session = ?').get(SESSION)
  return t && m && t.mission === m.id ? t : null
}

/**
 * A factory ticket plays its own AI demo (skills/ticket, « When the factory carries it »): nobody is
 * there to start it, so its first reported step starts the attempt waiting to be tested.
 */
const factoryDemo = () => {
  if (PHASE !== 'ticket' || db.prepare('select origin from ticket where id = ?').get(TICKET)?.origin !== 'factory') return null
  const d = db.prepare("select * from demo where ticket = ? and state = 'toTest' order by id desc limit 1").get(TICKET)
  if (!d) return null
  // One AI demo at a time (main/demo.ts): two would fight over the simulator.
  if (db.prepare("select id from demo where state = 'running'").get()) return 'busy'
  db.prepare("update demo set state = 'running', started_at = ?, session = ? where id = ?").run(now(), SESSION ?? '', d.id)
  return runningDemo()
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

const waitForAnswer = async (qid) => {
  const q = join(FOLDER, `ask-${qid}.json`)
  const r = join(FOLDER, `ask-${qid}.reply`)
  // One hour: we're waiting for a human, not a machine.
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
  rmSync(q, { force: true })
  return null
}

/**
 * Another ticket's questions waiting for the person: its session's `ask` cards, in that ticket's folder
 * beside ours (main/draft.ts). A discussion answers them when the person tells it to (Theo, 2026-10-21:
 * « une conversation peut répondre à une question posée dans une session de ticket »).
 */
const askFolderOf = (id) => join(dirname(FOLDER), id)

const pendingAsksOf = (id) => {
  let names
  try {
    names = readdirSync(askFolderOf(id))
  } catch {
    return []
  }
  return names
    .filter((n) => n.startsWith('ask-') && n.endsWith('.json'))
    .map((n) => n.slice(4, -5))
    .filter((qid) => !names.includes(`ask-${qid}.reply`))
    .sort()
    .flatMap((qid) => {
      try {
        const questions = JSON.parse(readFileSync(join(askFolderOf(id), `ask-${qid}.json`), 'utf8'))?.tool_input?.questions
        return Array.isArray(questions) ? [{ qid, questions }] : []
      } catch {
        // Half written: read whole on the next call.
        return []
      }
    })
}

/** A round as the session reads it, one block per question (shared/reply.ts says the same). */
const formatReply = (questions, answers) =>
  questions.map((q, k) => `${q.header || `Q${k + 1}`} — ${q.question}\nRéponse : ${answers[k] ?? ''}`).join('\n\n')

/** A pending round, for the discussion to read before it answers. */
const askText = (ask) =>
  ask.questions
    .map((q, k) => {
      const options = (Array.isArray(q.options) ? q.options : []).map(
        (o) => `   - ${o.label}${o.recommended ? ' (recommended)' : ''}${o.why ? ` — ${o.why}` : ''}${o.cost ? ` Cost: ${o.cost}` : ''}`,
      )
      return [`${k + 1}. ${q.header ? `${q.header} — ` : ''}${q.question}`, ...(q.lead ? [`   ${q.lead}`] : []), ...options].join('\n')
    })
    .join('\n')

/**
 * What a ticket lacks to be readable. Null when it's fine.
 *
 * Two rules, no more: a title, and at least one section. The headings are the writer's — in the
 * ticket's language, named for what is under them (Theo, 2026-10-15: no closed list of titles).
 * A wall of text without a single heading is still refused: that one was seen.
 */
function whatIsMissing(body) {
  const lines = body.split('\n')
  const title = (lines[0] ?? '').trim()
  if (!title.startsWith('# ') || title.length < 4) return 'the first line must be the title, as "# my title".'
  if (!lines.some((l) => /^##\s+\S/.test(l)))
    return 'the ticket has no section. Put the text under level-2 headings ("## …") named for what is under them, in the ticket\'s language; two are often enough.'
  return null
}

/**
 * The ticket's attachments, with their PATH ON DISK.
 *
 * The ticket cites them as "atelier://image/…", an address the interface can
 * display and no agent can open. Without this list, a screenshot became
 * invisible after the cleanup: the cleanup read it, the ticket session no longer
 * could — even though it needs it most.
 *
 * The folder is one of those the session is allowed to read.
 */
function attachments() {
  let names = []
  try {
    names = readdirSync(join(FOLDER, 'images')).filter((n) => !n.startsWith('.'))
  } catch {
    return ''
  }
  if (names.length === 0) return ''
  return (
    `\n\n---\n\nTHIS TICKET'S ATTACHMENTS, on disk. Open them with Read: ` +
    `what they show is part of the request, and the ticket only cites them by a ` +
    `display address you cannot open.\n` +
    names.map((n) => `- ${join(FOLDER, 'images', n)}`).join('\n')
  )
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
 * A release's progress with what its session just declared: only the fields passed change, a
 * stage reached keeps its first time, parts are matched by name (shared/release.ts reads it).
 */
export function mergeProgress(stored, a, at) {
  let p = {}
  try {
    p = stored ? JSON.parse(stored) : {}
  } catch {
    p = {}
  }
  const out = { at: {}, notes: {}, parts: [], path: [], ...p }
  if (Array.isArray(a.stages)) out.stages = a.stages
  if (a.stage) {
    out.stage = a.stage
    if (!out.at[a.stage]) out.at = { ...out.at, [a.stage]: at }
  }
  if (typeof a.note === 'string' && (a.stage || out.stage)) out.notes = { ...out.notes, [a.stage || out.stage]: a.note }
  if (typeof a.branch === 'string') out.branch = a.branch
  if (a.pr) out.pr = { url: '', merged: false, ...(out.pr ?? {}), ...a.pr }
  for (const point of a.path ?? []) {
    const i = out.path.findIndex((x) => x.name === point.name)
    if (point.state === 'removed') {
      out.path = out.path.filter((x) => x.name !== point.name)
      continue
    }
    const merged = { kind: 'step', state: 'pending', line: '', url: '', ...(i >= 0 ? out.path[i] : {}), ...point }
    out.path = i >= 0 ? out.path.map((x, k) => (k === i ? merged : x)) : [...out.path, merged]
  }
  for (const part of a.parts ?? []) {
    const i = out.parts.findIndex((x) => x.name === part.name)
    // A part named wrongly, or that the plan dropped, leaves the screen.
    if (part.state === 'removed') {
      out.parts = out.parts.filter((x) => x.name !== part.name)
      continue
    }
    const merged = { line: '', ...(i >= 0 ? out.parts[i] : {}), ...part }
    out.parts = i >= 0 ? out.parts.map((x, k) => (k === i ? merged : x)) : [...out.parts, merged]
  }
  if (a.shipping) out.shipping = a.shipping
  if (typeof a.release_notes === 'string') out.releaseNotes = a.release_notes
  if (typeof a.recap === 'string') out.recap = a.recap
  return out
}

/**
 * The project's sketch with what its setup session just declared (shared/sketch.ts reads it): only
 * the fields passed change; the product merges field by field; stakes and parts are matched by
 * their label or name, boxes by their chapter and label, and `removed: true` takes one off; chapters, tree and todo are replaced whole.
 */
export function mergeSketch(stored, a) {
  let p = {}
  try {
    p = stored ? JSON.parse(stored) : {}
  } catch {
    p = {}
  }
  const out = { chapters: [], boxes: [], product: {}, stakes: [], parts: [], tree: [], todo: [], ...p }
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
  // A box is a chapter's heading: matched by the two.
  out.boxes = byKey(
    out.boxes.map((b) => ({ ...b, key: `${b.chapter}\u0000${b.label}` })),
    (a.boxes ?? []).map((b) => ({ ...b, key: `${b.chapter}\u0000${b.label}` })),
    'key',
  ).map(({ key, ...b }) => b)
  out.parts = byKey(out.parts, a.parts, 'name')
  if (a.chapters) out.chapters = a.chapters
  if (a.tree) out.tree = a.tree
  if (a.todo) out.todo = a.todo
  if (a.apply) out.apply = { ...out.apply, ...a.apply }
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
      "Ask the person one or more questions and WAIT for the answers (unless `wait: false`). Ask only what is theirs to decide — the product, a door that doesn't open back: a technical choice you can settle, settle it and write it as a `Choice:` line. They don't do the work, you do: they read each question cold. They show in their interface as cards, not in the terminal. Each part has its field, and the screen lays them out: the question alone; `lead`, the one sentence that says why you ask; `context`, the detail they can open if they want; then the choices, each with its `why`, its `cost` (what it costs if followed: the thing that settles the choice), and `recommended` on your recommendation, which comes first. Write the person's language (French by default).",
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
                  "One sentence for someone who didn't follow your work: what you're doing, in the product's words, then what's at stake — no file, path, function or internal acronym (they go in context). Always shown, so the person can decide without opening the detail: the question and its lead stand alone — what the question points to (« ces quatre publics ») is named in them or in the options, never only in the context.",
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
              multiSelect: {
                type: 'boolean',
                description:
                  'true when the options do not exclude each other (what the product deliberately does not do, the platforms to target): the person ticks several; mark `recommended` on each you advise. Otherwise one answer.',
              },
              input: {
                type: 'object',
                description:
                  'when the answer is something only the person has rather than a choice — the idea in their words, who it is for, the Figma link, a name: the screen shows a field for it; a `link` may come back as several lines « name : link » (the dashboard mockup, the app mockup), keep each with its name. Options then only from what you know: proposals drawn from what the person already answered or the repo, which they can pick or correct, or real other ways out ("Pas de maquette"); never answers made up from nothing. Never for a secret: secret_request.',
                properties: {
                  kind: { type: 'string', enum: ['link', 'text'] },
                  placeholder: { type: 'string', description: 'what goes in, in a few words, in the person\'s language — e.g. "Colle le lien de la maquette"' },
                },
                required: ['kind'],
                additionalProperties: false,
              },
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
                    recommended: { type: 'boolean', description: 'true on your recommendation: one choice, or each you advise when multiSelect' },
                    group: { type: 'string', description: 'in a catalogue: its family, in the person\'s language ("Mobile", "Backend", "Paiement")' },
                    stacks: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'when the choice is a technology: its stacks by their brand name ("Flutter", "Supabase", "Vercel", "Svelte" for SvelteKit); the screen finds their logos among 3,000 brands and lays the choices out as cards',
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
        wait: {
          type: 'boolean',
          description:
            "false: the card stays for the person and you go on; their answer comes back to you later as a message — for a session that must not stop, like the factory's. Otherwise you wait.",
        },
      },
      required: ['questions'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_request',
    description:
      "Ask the person for a secret YOUR work needs (a tool's token: Figma, Supabase, Sentry…; the test account's password) and WAIT for the answer. They paste it into Jarvis: the value goes into the project's encrypted store, you NEVER see it. Give a name in UPPER CASE (TEST_PASSWORD) and, in one sentence, why. First check secret_list: it may already be there. A variable the APP needs lives in its .env, not here: if it's missing, tell the person.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'the variable name, in UPPER_CASE_WITH_UNDERSCORES' },
        why: { type: 'string', description: 'one sentence: what it is for, so they know what to paste' },
      },
      required: ['name', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_list',
    description: "The project's secrets your session has in its environment: the NAMES only, never the values. A secret is used as $NAME in a command, never displayed, written to a file or committed.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'setup_open',
    description:
      "Open this project's setup screen in Jarvis (there the foundation skill writes the foundation with the person, on its own branch). Call it when the person asks for a setup, a foundation, or to \"rewrite\" a piece of .jarvis/: the discussion never writes it itself.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'board_read',
    description:
      "Read the project's Jarvis board — never through its database. Without `ticket`: every ticket of the project, newest first, one line each (id, type, state, PR, title). With `ticket` (\"BAS-2\" or 2): that ticket whole — its request, its plan, and what its session last declared.",
    inputSchema: {
      type: 'object',
      properties: { ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' } },
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_answer',
    description:
      "Answer, in the person's place, the questions another ticket's session is waiting on — only when the person tells you to (« réponds oui au ticket Billing »), never on your own. board_read with `ticket` shows them. One answer per question, in their order, in the person's words or the option's label. Its session gets them as the person's answer, relayed by you, and goes on.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' },
        answers: { type: 'array', items: { type: 'string' }, description: 'one per question of the round, in order' },
      },
      required: ['ticket', 'answers'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_create',
    description:
      "Create a ticket on Jarvis's board when the person asks, or when the factory's site manager writes the next ticket — from a discussion, or from a ticket's session for another subject of the same project: already accepted. The body starts with \"# title\". start: true starts its route right away (\"and start it\"). Once per ticket; several subjects, several calls.",
    inputSchema: {
      type: 'object',
      properties: {
        body: { type: 'string', description: 'the whole ticket, in Markdown, title "# …" on the first line' },
        type: { type: 'string', enum: ['feature', 'bug'] },
        start: { type: 'boolean', description: 'start its route right away' },
        blocked_by: {
          type: 'array',
          items: { type: 'string' },
          description:
            'The tickets that must be merged before this one starts (ids like BAS-2), when a task is cut in tickets that ship in order: the API before the SDK that calls it. Only a real gate; create the blockers first.',
        },
        images: {
          type: 'array',
          items: { type: 'string' },
          description:
            "Absolute paths of the images the person gave in this discussion (a screenshot of the bug, a mock-up): they become the ticket's attachments, which every later session opens. Pass them whenever the person shared one about this ticket.",
        },
      },
      required: ['body', 'type'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_start',
    description:
      "Start an existing ticket of the board: its session opens in Jarvis and carries it (jarvis:ticket). For a ticket that waits in « À faire », when the person asks, or when the factory's site manager starts the next ticket. A ticket already running is left as it is. With `message`, a ticket that already ran (at test, waiting, silent) is sent back: its session gets the message and goes on.",
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: "what its session is told when it already ran: why it's sent back, and what to do (the factory's site manager)" }, ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' } },
      required: ['ticket'],
      additionalProperties: false,
    },
  },
  {
    name: 'release_start',
    description:
      "Put tickets in production: Jarvis opens a release session that ships them, following the project's .jarvis/release.md — the board's « Mettre en prod ». Only when the person asks, with the tickets they name; each needs its project's PR opened (board_read: « PR open » or merged). One release at a time per project.",
    inputSchema: {
      type: 'object',
      properties: { tickets: { type: 'array', items: { type: 'string' }, description: 'ticket ids like BAS-2, or their numbers' } },
      required: ['tickets'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_pr',
    description:
      "Link a pull request to a ticket, beside the PRs it already has — a ticket touching two repos has one in each: the board shows them, follows their state and CI, and the release ships them together. For a PR opened outside Jarvis's button (by hand, with gh). Without `ticket`: the ticket this session carries.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'the PR link, https://github.com/<owner>/<repo>/pull/<n>' },
        ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' },
      },
      required: ['url'],
      additionalProperties: false,
    },
  },
  {
    name: 'project_list',
    description: "Jarvis's projects: name, folder, and how many tickets each has on its board. To answer about another project, or to name the right one.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'screen_open',
    description:
      "Put something in front of the person, in Jarvis: a ticket's page, the board, the releases, or a web page in Jarvis's browser (beside your conversation). Use it when you point them at something, rather than telling them where to click.",
    inputSchema: {
      type: 'object',
      properties: {
        what: { type: 'string', enum: ['ticket', 'board', 'releases', 'url'] },
        ticket: { type: 'string', description: "for 'ticket': a ticket id like BAS-2, or its number" },
        url: { type: 'string', description: "for 'url': an http:// or https:// address" },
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
    name: 'ticket_state',
    description:
      "Say where the ticket you carry stands (jarvis:ticket skill). Jarvis shows it as is on the board, its column and your note: nothing else computes it. working: you are at it; to_test: the hand-off is written, the person tests (with the scenario of demo_plan when there is one to play; otherwise your note says how they check it); waiting: you can't go on without the person (say the exact gesture); ready: everything worked, the person can open the PR. Call it on every change, and always before you stop.",
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'string', enum: ['working', 'to_test', 'waiting', 'ready'] },
        note: { type: 'string', description: "one sentence for the person, in the ticket's language and the product's words: what you're doing now, and when you'll need them if you can tell (« Je code l'écran de consentement, 3e partie sur 5 ; je reviens vers toi pour tester dans une demi-heure ») — or what you need from them. Shown under the ticket's path at all times." },
        release_note: {
          type: 'string',
          description:
            "With ready, in the ticket's language: what the release must know to put it in production — what must go first (a PR of another repo, a ticket), migrations, secrets or variables to set in prod, what can't be undone, what to publish after (SDK, stores). « Rien de particulier » when nothing. Kept until you say it again.",
        },
      },
      required: ['state', 'note'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_set',
    description:
      "Store a value YOU created: the login or password of a test account you just opened. It goes encrypted into the store; the next sessions get it as $NAME. Never a real person's account, never a production token: for those, secret_request. project: this project only; studio: every project (also linked to this one).",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'UPPER_CASE_WITH_UNDERSCORES, e.g. TEST_EMAIL' },
        value: { type: 'string' },
        scope: { type: 'string', enum: ['project', 'studio'] },
      },
      required: ['name', 'value', 'scope'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_read',
    description:
      "Read the ticket: its type (bug or feature) on the first line, its body as it was validated, its plan, and the PATH ON DISK of its attachments — which you open with Read, because a screenshot is part of the request. Do this before anything else.",
    inputSchema: { type: 'object', properties: { ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" } }, additionalProperties: false },
  },
  {
    name: 'ticket_write',
    description:
      "Write the WHOLE ticket. ITS SHAPE IS CHECKED and a refusal says what's missing: first line \"# my title\", then level-2 sections in the ticket's language. Which headings: the skill you follow says (jarvis:cleanup, jarvis:to-ticket).",
    inputSchema: {
      type: 'object',
      properties: {
        body: { type: 'string', description: 'the whole ticket, in Markdown' },
        type: {
          type: 'string',
          enum: ['bug', 'feature'],
          description:
            'optional: the ticket\'s type, if it isn\'t the one it carries. "bug": something that worked and no longer does, or a wrong behaviour. "feature": something new.',
        },
        ticket: {
          type: 'string',
          description: "another ticket of the project (BAS-2, or its number), when the person asks to change it; read it first with board_read. Without it: the ticket this session carries.",
        },
        blocked_by: {
          type: 'array',
          items: { type: 'string' },
          description:
            'What the ticket waits on (ids like BAS-2), as ticket_create takes it: given alone, without `body`, only that changes; an empty list frees it.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'plan_check',
    description:
      "Tick ONE box of the plan, as soon as you have seen its step's output: the person watches the plan move. Give the task's number and the box's first words as the plan writes them (\"Sans recette utilisée\", \"Commité\"). `note`: a few words of proof added after it (\"4 pass\", the commit hash). Never ahead of the output; one box per call. Rewriting the whole plan is plan_write.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" },
        task: { type: 'string', description: 'the task number, e.g. 3' },
        box: { type: 'string', description: "the box's first words, e.g. Sans recette utilisée" },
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
      properties: { ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" }, section: { type: 'string', description: 'the part, heading line first (## for a part, ### for a task)' } },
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
      properties: { ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" }, plan: { type: 'string', description: 'the whole plan, in Markdown, without the "Plan" heading' } },
      required: ['plan'],
      additionalProperties: false,
    },
  },
  {
    name: 'figma_current',
    description:
      "Say which Figma screen the user is looking at right now in the ticket's Figma tab: the link, the fileKey and the nodeId, and the Framelink server of its account. Then call that server's get_figma_data with this fileKey and nodeId to read the screen. Use it when they speak of \"this screen\", \"what I'm looking at\".",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'preview',
    description:
      "Show the user a web page INSIDE Jarvis, as a tab beside the ticket and the plan. Use it as soon as you start something that opens in a browser: a dev server, a Flutter app built for web, a documentation page you'll read together, a coverage report. Writing \"it's on http://localhost:8080\" in the terminal makes the user go open a browser on the side; this tool puts it in front of them. Calling it again with the same URL creates no duplicate.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'the address, http:// or https://' },
        title: {
          type: 'string',
          description: "two or three words for the tab, in the person's language — e.g. « l'app », « la couverture »",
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
    name: 'release_read',
    description:
      "Read YOUR release: the project, the selected tickets and their PR (open or already merged, the CI state; a backward-compatibility section in a PR's body, which you read with `gh pr view`, flags what would break; without it, nothing breaks, that's the guardrail), then the project's foundation — .jarvis/release.md, which says how this project goes to production, and .jarvis/guardrails.md.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'release_finish',
    description:
      "Declare the release finished: `done` when .jarvis/release.md says it's done (for an app: often on TestFlight and the internal track), `failed` when you can't see it through. In `summary`, what went out and what's left to do by hand. Once, at the end.",
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'string', enum: ['done', 'failed'] },
        summary: { type: 'string', description: "what went out, where, and what's left to do by hand; or why it failed" },
      },
      required: ['state', 'summary'],
      additionalProperties: false,
    },
  },
  {
    name: 'mission_write',
    description:
      "The mission's map, which the person sees beside this conversation: call it when the person turns the discussion into a mission (title and brief), then each time a decision is taken, a ticket teaches something, or the mission's status changes. Every field is optional and only what you pass changes. Free text in the person's language, drawn as you write it.",
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'a few words: "Des quantités justes"' },
        brief: { type: 'string', description: "Markdown, whole: what the person will have at the end and why, what's in, what's out, when it's done; rewritten whenever the scope moves" },
        status: { type: 'string', enum: ['discussion', 'running', 'done'], description: "discussion until the person's go, running after it, done once every ticket shipped" },
        decisions: { type: 'string', description: 'Markdown list, whole: each choice and who settled it (the person, or you, accepted)' },
        learned: { type: 'string', description: 'Markdown list, whole: what each ticket taught, one line each' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'mission_read',
    description:
      "Read this mission's map as Jarvis keeps it: its brief, status, folder and branch, decisions, what was learned, and each ticket — its id, state and step, its text, whether it has a plan, each step's outcome so far, its PRs. Call it when you start or are woken, before deciding anything.",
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
        status: { type: 'string', enum: ['upcoming', 'running', 'waiting', 'shipped', 'dropped'] },
        step: { type: 'string', enum: ['plan', 'code', 'review', 'demo', 'test', 'release'], description: 'the step it is at, set before you send it' },
        wait_kind: { type: 'string', enum: ['test', 'question', 'release'], description: "with status waiting: what the person has to do" },
        wait_text: { type: 'string', description: 'with status waiting: one sentence the person reads on the ticket' },
        drop_reason: { type: 'string', description: 'with status dropped: why, one sentence' },
      },
      required: ['position'],
      additionalProperties: false,
    },
  },
  {
    name: 'project_sketch',
    description:
      "Draw the project's map beside the setup conversation, as you learn it: the screen shows it to the person while you ask. Call it after each answer that changes something — a chapter done, a stake decided, a part and its stacks, the repo's tree. Every field is optional and only what you pass changes. Free text in the person's language: it is drawn as you write it.",
    inputSchema: {
      type: 'object',
      properties: {
        chapters: {
          type: 'array',
          description: "the interview's chapters, all of them, in order (replaced whole); yours to choose for this project",
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'two or three words: "Produit", "Technique"' },
              state: { type: 'string', enum: ['pending', 'active', 'done', 'skipped'] },
              note: { type: 'string', description: 'a few words once done: "5 enjeux", "14 mots"' },
            },
            required: ['name', 'state'],
            additionalProperties: false,
          },
        },
        boxes: {
          type: 'array',
          description:
            "the chapter's checklist: each heading of its piece's template, matched by chapter and label. `open` until settled, then `read` (the repo says it, `from` where), `answered` (the person said it) or `todo` (nobody knows). The screen shows the chapter's boxes as its summary.",
          items: {
            type: 'object',
            properties: {
              chapter: { type: 'string', description: 'the chapter\'s name, as in `chapters`' },
              label: { type: 'string', description: 'the heading, in the person\'s language: "Qui l\'utilise"' },
              state: { type: 'string', enum: ['open', 'read', 'answered', 'todo'] },
              value: { type: 'string', description: 'the answer in a few words' },
              from: { type: 'string', description: 'when read: where ("README", "docs/adr/0038")' },
            },
            required: ['chapter', 'label'],
            additionalProperties: false,
          },
        },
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
              from: { type: 'string', description: 'what shows it: "Écrans Continuer avec Apple / Google"' },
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
              note: { type: 'string', description: 'what it is for, a few words: "les règles métier, sans Flutter"' },
              state: { type: 'string', enum: ['planned', 'building', 'done'], description: 'planned by default' },
              stack: { type: 'string', description: 'on a part\'s folder, its stack, drawn as its logo: "Flutter", "Supabase", "Next.js"' },
            },
            required: ['path'],
            additionalProperties: false,
          },
        },
        todo: { type: 'array', items: { type: 'string' }, description: 'what nobody knows yet, « à compléter » (replaced whole)' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'release_progress',
    description:
      "Tell Jarvis where YOUR release stands, as you go: the screen draws it for the person — your stages along the top; then a drawing from the tickets, along the path, to each part in production. Declare `stages` and `path` once you know how this project ships (its release.md), then call again at each stage and each time a point or a part changes state. Every field is optional and only what you pass changes; `path` points and `parts` are matched by name.",
    inputSchema: {
      type: 'object',
      properties: {
        stages: {
          type: 'array',
          items: { type: 'string' },
          description: 'your stages, in order, a word or two each in the person\'s language, as this project ships ("Lire", "Plan validé", "Migrations", "Fusion", "Stores"); declared once, replaced whole',
        },
        stage: { type: 'string', description: 'the stage you are in now: one of `stages`' },
        note: { type: 'string', description: 'a few words under the stage: "build · 44 tests · tsc", "watching deploy-bo"' },
        path: {
          type: 'array',
          description:
            'the code\'s way from the tickets to production, in order, as release.md ships it: e.g. the release branch, then its PR into main; or main, then the tag `app-v1.4.0`. A point the person must act on (a PR to merge) is `waiting`, with its `url`.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'as it is called: "release/2026-10-15", "PR #41", "app-v1.4.0", "main"' },
              kind: { type: 'string', enum: ['branch', 'pr', 'tag', 'step'] },
              state: { type: 'string', enum: ['pending', 'active', 'waiting', 'done', 'error', 'removed'], description: '`removed` takes a point off the screen' },
              line: { type: 'string', description: 'a few words under it: "build · 44 tests", "à toi : fusionne-la"' },
              url: { type: 'string', description: 'where the person opens it (a PR)' },
            },
            required: ['name', 'state'],
            additionalProperties: false,
          },
        },
        branch: { type: 'string', description: 'the release branch, if the path has one: the Changes tab reads it' },
        pr: {
          type: 'object',
          description: 'the release PR, if the path has one: the Changes tab shows its diff',
          properties: { number: { type: 'number' }, url: { type: 'string' }, merged: { type: 'boolean' } },
          required: ['number'],
          additionalProperties: false,
        },
        parts: {
          type: 'array',
          description: 'the parts of the project, all of them once the plan is known (the untouched ones as `unchanged`)',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'as people say it: "Back-office", "Supabase database"' },
              from: { type: 'string', description: 'the point of `path` it ships from (its name)' },
              state: { type: 'string', enum: ['pending', 'active', 'done', 'unchanged', 'error', 'removed'], description: '`removed` takes a part off the screen (a wrong name, a part the plan dropped)' },
              line: { type: 'string', description: 'one short line: what ships, the run you watch, what failed' },
            },
            required: ['name', 'state'],
            additionalProperties: false,
          },
        },
        shipping: {
          type: 'array',
          description: "what each ticket changes, in one sentence for the people who use the product (the person's language), not for developers",
          items: {
            type: 'object',
            properties: { ticket: { type: 'string', description: 'its id, "BAS-3"' }, change: { type: 'string' } },
            required: ['ticket', 'change'],
            additionalProperties: false,
          },
        },
        release_notes: { type: 'string', description: 'the release notes, ready to paste, at the end' },
        recap: {
          type: 'string',
          description:
            "at the end, in Markdown and the person's language: everything that went out, as you checked it. Free form; a `##` section per part named as in `parts` lets the screen open it from the drawing. What's left by hand goes here too.",
        },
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
        ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" },
        steps: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description:
                  "the step's name in a few plain words, no code, in the ticket's language — e.g. « La liste n'affiche que ce qui est choisi ». The Test tab lists the steps by it.",
              },
              action: {
                type: 'string',
                description: "the gesture, with the data that matter, in the ticket's language — e.g. « choisir 4 repas et 1 petit-déjeuner, ouvrir la liste »",
              },
              expected: {
                type: 'string',
                description: "what is seen on screen — e.g. « la liste affiche 1 petit-déjeuner, sans ligne à 0 »",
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
        ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" },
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
      "Sum up the demo, once every step is reported, when a step isn't `ok`. The person reads this summary first, before the steps: `why` says in one sentence why the demo couldn't check everything, or what's wrong; `todo` says what THEY must do for the next attempt to pass, one gesture per line, concrete (e.g. « Appliquer la migration 20261012 sur la base de test »). Written in the person's language. No needless jargon, no repeating the steps.",
    inputSchema: {
      type: 'object',
      properties: {
        ticket: { type: 'string', description: "in a mission: the ticket's id the brain gave you (« LAR-3 »); without it, the ticket this session carries" },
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
    name: 'phase_done',
    description:
      "Say the ticket is cleaned up: it becomes ready for the ticket's session, and your session is over. Call this tool only once the ticket is written with ticket_write — it refuses an empty ticket, saying why.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

const refused = (why) => textResult(`Refused: ${why}`, true)

/**
 * A Figma link's id: the file key, or `project-<n>` for a folder; null for
 * anything else. Same links as shared/figma.ts (isFigmaLink).
 */
function figmaIdOf(link) {
  try {
    const u = new URL(link)
    if (u.protocol !== 'https:' || !/(^|\.)figma\.com$/.test(u.hostname)) return null
    const file = /^\/(?:file|design|proto|board|slides)\/([A-Za-z0-9]+)/.exec(u.pathname)
    if (file) return file[1]
    const folder = /^\/files\/(?:[^/]+\/)*project\/(\d+)/.exec(u.pathname)
    return folder ? `project-${folder[1]}` : null
  } catch {
    return null
  }
}

const server = new Server(
  { name: 'atelier', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

/* One Jarvis, whatever it's asked (Theo, 2026-10-13): a discussion, a ticket, a release, the
   setup and the factory get the same tools; the skill it follows makes the job. What it is attached to — a
   ticket, a release, or nothing — only decides which of them have something to work on.
   The cleanup keeps its own: a few seconds of formatting in the background. */
const JARVIS_TOOLS = [
  'ask', 'board_read', 'ticket_answer', 'ticket_create', 'ticket_start', 'ticket_pr', 'project_list', 'screen_open', 'notify',
  'setup_open', 'secret_request', 'secret_list', 'secret_set',
  'ticket_read', 'ticket_write', 'plan_write', 'plan_section', 'plan_check', 'ticket_state', 'preview', 'device', 'figma_current',
  'demo_plan', 'demo_step', 'demo_summary', 'release_start', 'release_read', 'release_progress', 'release_finish', 'project_sketch', 'mission_read', 'mission_write', 'mission_ticket',
]
const TOOLS_BY_PHASE = {
  cleanup: ['ask', 'ticket_read', 'ticket_write', 'preview', 'device', 'phase_done', 'figma_current'],
  discussion: JARVIS_TOOLS,
  setup: JARVIS_TOOLS,
  factory: JARVIS_TOOLS,
  ticket: JARVIS_TOOLS,
  release: JARVIS_TOOLS,
}
// A session of no known phase gets no tool: nothing it could do would be expected.
const ALLOWED = new Set(TOOLS_BY_PHASE[PHASE] ?? [])
const SESSION_TOOLS = TOOLS.filter((o) => ALLOWED.has(o.name))

/** The tools that work on THE ticket or THE release this session is attached to. */
const TICKET_BOUND = ['ticket_read', 'ticket_write', 'plan_write', 'plan_section', 'plan_check', 'ticket_state', 'figma_current', 'demo_plan', 'demo_step', 'demo_summary']
/** The ones a mission's steps use too, naming the mission's ticket: the brain's session carries none of its own. */
const MISSION_TICKET_TOOLS = ['ticket_read', 'plan_write', 'plan_section', 'plan_check', 'demo_plan', 'demo_step', 'demo_summary']
const RELEASE_BOUND = ['release_read', 'release_progress', 'release_finish']
const ATTACHED_TICKET = PHASE === 'ticket' || PHASE === 'cleanup'

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SESSION_TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: a = {} } = request.params
  if (TOOLS.some((o) => o.name === name) && !ALLOWED.has(name))
    return textResult(`Tool reserved for another session than yours: ${name}.`, true)
  if (TICKET_BOUND.includes(name) && !ATTACHED_TICKET && !(name === 'ticket_write' && a.ticket) && !(MISSION_TICKET_TOOLS.includes(name) && missionTicketOf(a.ticket)))
    return textResult(
      MISSION_TICKET_TOOLS.includes(name) && SESSION && db.prepare('select 1 from mission where session = ?').get(SESSION)
        ? `${name} needs the mission's ticket: pass \`ticket\`, its id as the brain gave it (« LAR-3 »).`
        : `${name} works on the ticket this session carries, and this session carries none. To read another ticket: board_read. To work on one: it has its own session in Jarvis.`,
      true,
    )
  if (RELEASE_BOUND.includes(name) && !RELEASE_ID)
    return textResult(`${name} works on the release this session ships, and this session ships none.`, true)
  switch (name) {
    case 'ticket_read': {
      // A mission's ticket: its text and its plan, as its brain and its steps wrote them.
      const mt = missionTicketOf(a.ticket)
      if (mt) {
        // Its last demo too: the scenario a demo agent replays rather than rewrites, and where it stood.
        const d = db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(mt.id)
        const steps = d ? db.prepare('select n, title, surface, action, expected, status, note from demo_step where demo = ? order by n').all(d.id) : []
        const demo = steps.length
          ? `\n\n# Demo scenario (attempt ${d.attempt}, ${d.state})\n\nTo play it again, pass these same steps to demo_plan.\n\n${steps.map((x) => `${x.n}. [${x.surface}] ${x.title}: ${x.action} → ${x.expected} — ${x.status}${x.note ? ` (${x.note})` : ''}`).join('\n')}`
          : ''
        return textResult(`Ticket ${displayIdOf(mt)}, type: ${mt.type || 'feature'}\n\n${renderTicket(mt.id) || '(the ticket is empty)'}${demo}`)
      }
      /* The type first: the session's instructions depend on it (a bug is
         decided alone, a feature keeps the interview). */
      const type = readTicket()?.type ?? 'feature'
      // A factory ticket: nobody answers its questions, the site manager reads what it hands off.
      const factory = readTicket()?.origin === 'factory' ? '\nCarried by the factory: the person is away. The site manager reads your hand-off.' : ''
      return textResult(
        `Ticket type: ${type}${factory}\n\n${renderTicket() || '(the ticket is empty)'}${attachments()}${designs()}`,
      )
    }

    case 'ticket_write': {
      // Another ticket of the project, when the person asks; else the one this session carries.
      const other = a.ticket ? projectTicket(a.ticket) : null
      if (a.ticket && !other) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
      const target = other?.id ?? TICKET
      // What it waits on, alone: the ticket itself isn't rewritten.
      if (a.body === undefined && Array.isArray(a.blocked_by)) {
        const refs = a.blocked_by.map(String)
        const blockers = refs.map((r) => projectTicket(r))
        const unknown = refs.filter((_, k) => !blockers[k])
        if (unknown.length) return textResult(`Refused: no ticket ${unknown.join(', ')} on this project's board.`, true)
        db.prepare('update ticket set blocked_by = ?, updated_at = ? where id = ?').run(blockers.map((b) => b.id).join(','), now(), target)
        const t = db.prepare('select * from ticket where id = ?').get(target)
        return textResult(blockers.length ? `${displayIdOf(t)} waits on ${blockers.map(displayIdOf).join(', ')}: it starts once their PR is merged.` : `${displayIdOf(t)} waits on nothing.`)
      }
      if (a.body === undefined) return textResult('Refused: give `body` (the whole ticket), or `blocked_by` alone.', true)
      /* The plan comes back with ticket_read, under « # Plan »: a step that
         rewrites the whole ticket from it must not copy it into the request. */
      const body = String(a.body ?? '').split(/^# Plan[ \t]*$/m)[0].trimEnd()
      /* THE SHAPE IS ENFORCED, NOT REQUESTED.
         We described it in the role and in the skill, and still got walls of
         text without a single heading — an instruction you hope is followed
         always ends up not being. Here it becomes a write condition: the
         refusal says what's missing, and the agent fixes it instead of moving on. */
      const missing = whatIsMissing(body)
      if (missing) return textResult(`Refused: ${missing}`, true)
      /* The type is judged from the request, and the cleanup reads it first:
         a bug created as a "feature" changed the session's instructions (a bug
         is decided alone, a feature keeps the interview). */
      const type = a.type === 'bug' || a.type === 'feature' ? a.type : null
      if (a.type !== undefined && type === null)
        return textResult('Refused: `type` is "bug" or "feature".', true)
      db.prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?').run(
        body,
        titleOf(body),
        now(),
        target,
      )
      const previousType = other?.type ?? readTicket()?.type
      if (type && type !== previousType)
        db.prepare('update ticket set type = ?, updated_at = ? where id = ?').run(type, now(), target)
      return textResult(type && type !== previousType ? `Ticket written, type changed: ${previousType} → ${type}.` : 'Ticket written.')
    }

    case 'plan_section': {
      const T = missionTicketOf(a.ticket)?.id ?? TICKET
      const section = String(a.section ?? '').replace(/\r\n?/g, '\n').trim()
      const head = /^(#{2,3})\s+(.+)$/.exec(section.split('\n')[0] ?? '')
      if (!head) return textResult('Refused: the part starts with its heading, "## …" or "### Task N: …".', true)
      const plan = mergeSection(String(db.prepare('select plan from ticket where id = ?').get(T)?.plan ?? ''), section)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), T)
      return textResult(`« ${head[2].trim()} » is in the plan.`)
    }

    case 'plan_check': {
      const T = missionTicketOf(a.ticket)?.id ?? TICKET
      const plan = String(db.prepare('select plan from ticket where id = ?').get(T)?.plan ?? '')
      if (!plan.trim()) return textResult('No plan yet: plan_write writes it.', true)
      const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[*_`]/g, '').trim().toLowerCase()
      const n = String(a.task ?? '').trim().replace(/^\D*/, '')
      const box = fold(a.box ?? '')
      if (!n || !box) return textResult('Refused: a task number and a box.', true)
      const lines = plan.split('\n')
      // The task's own heading (« ### Tâche 3 : … »), not a part that only names it (« Après la revue (tâche 3) »).
      const own = (l) => /^#{2,4}\s/.test(l) && new RegExp(`^#{2,4}\\s+\\S+\\s+${n}\\s*[:\\-–—]`).test(l.trim())
      const named = (l) => /^#{2,4}\s/.test(l) && new RegExp(`\\b(task|tache)\\s*${n}\\b`).test(fold(l))
      const heading = lines.findIndex(own) >= 0 ? lines.findIndex(own) : lines.findIndex(named)
      if (heading < 0) return textResult(`No task ${n} in the plan.`, true)
      let end = lines.findIndex((l, i) => i > heading && /^#{1,4}\s/.test(l))
      if (end < 0) end = lines.length
      const i = lines.findIndex((l, k) => k > heading && k < end && /^\s*- \[[ xX]\]/.test(l) && fold(l.replace(/^\s*- \[[ xX]\]\s*/, '')).startsWith(box))
      if (i < 0) return textResult(`No box « ${a.box} » under task ${n}.`, true)
      if (/^\s*- \[[xX]\]/.test(lines[i])) return textResult('Already ticked.')
      const note = String(a.note ?? '').trim()
      lines[i] = lines[i].replace('- [ ]', '- [x]').replace(/\s*:\s*$/, '') + (note ? ` : ${note}` : '')
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(lines.join('\n'), now(), T)
      const left = lines.slice(heading, end).filter((l) => /^\s*- \[ \]/.test(l)).length
      return textResult(left ? `Ticked. ${left} box(es) left in task ${n}.` : `Ticked. Task ${n} has every box ticked.`)
    }

    case 'plan_write': {
      const T = missionTicketOf(a.ticket)?.id ?? TICKET
      const plan = String(a.plan ?? '').trim()
      if (!plan) return textResult('Refused: the plan is empty.', true)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), T)
      return textResult('Plan written.')
    }

    case 'ask': {
      if (!FOLDER) return textResult("Jarvis didn't say where to drop the questions.", true)
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      // Kept (`later`): the card outlives this session, and Jarvis brings the answer back as a message.
      const later = a.wait === false
      writeFileSync(
        join(FOLDER, `ask-${qid}.json`),
        JSON.stringify({ session_id: SESSION, tool_name: 'ask', tool_input: a, ...(later ? { later: true } : {}) }),
        'utf8',
      )
      if (later) return textResult('Asked: the card waits for the person; their answer will wake you.')
      const answer = await waitForAnswer(qid)
      return textResult(
        answer ??
          "Nobody answered within the hour. Go on with your recommendation, and say you took it for lack of an answer.",
      )
    }

    case 'preview': {
      const url = String(a.url ?? '').trim()
      /* Web only. A `file://` would give a page the right to read the disk from
         our window, and the agent already reads files with Read. */
      if (!/^https?:\/\//i.test(url)) {
        return textResult('Refused: only http:// and https:// addresses are shown.', true)
      }
      const title = String(a.title ?? '').trim()
      // A session attached to no ticket: the page opens in Jarvis's browser, beside its conversation.
      if (!ATTACHED_TICKET) {
        screenRequest('open-screen', JSON.stringify({ what: 'url', url, project: PROJECT || ticketProject(), session: SESSION }))
        return textResult(`It's on screen, in Jarvis's browser beside the conversation.`)
      }
      const existing = db.prepare('select id from preview where ticket = ? and url = ?').get(TICKET, url)
      if (existing) {
        db.prepare('update preview set title = ?, opened_at = ? where id = ?').run(
          title,
          now(),
          existing.id,
        )
      } else {
        db.prepare(
          'insert into preview (ticket, url, title, phase, opened_at) values (?, ?, ?, ?, ?)',
        ).run(TICKET, url, title, PHASE, now())
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(now(), TICKET)
      return textResult(
        `It's on screen, in a tab « ${title || url} », beside the ticket. The user can close it whenever they want.`,
      )
    }

    case 'figma_current': {
      /* Written by the Figma tab as Theo moves in it (did-navigate,
         did-navigate-in-page): the editor puts the screen in its URL. */
      let v = null
      try {
        v = db.prepare('select link, file_key, node_id, account from figma_view where ticket = ?').get(TICKET) ?? null
      } catch {
        /* missing table */
      }
      if (!v) return textResult("The user hasn't opened this ticket's Figma tab. The project's designs are in ticket_read.")
      const server = framelinkOf(v.account)
      return textResult(
        [
          `The user is looking at: ${v.link}`,
          `fileKey: ${v.file_key}`,
          v.node_id ? `nodeId: ${v.node_id}` : 'nodeId: none (the whole file, or a page with no frame selected)',
          server
            ? `Read it with get_figma_data from the server ${server} (fileKey, nodeId).`
            : "Its Figma account has no MCP access: you can't read it yourself; ask for a screenshot if you need one.",
        ].join('\n'),
      )
    }

    case 'device': {
      /* Jarvis starts it (main/devices.ts), as for the person's Simulateur button: one place starts the
         devices, and stops them all when Jarvis quits. We ask, then wait for its answer on the row. */
      const android = a.platform === 'android'
      const name = String(a.name ?? '').trim()
      const { lastInsertRowid: id } = screenRequest(
        'device',
        JSON.stringify({ platform: android ? 'android' : 'ios', name, project: PROJECT || ticketProject(), session: SESSION, ticket: ATTACHED_TICKET }),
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
      // Outside a ticket, Jarvis already showed it in the tool area of this session's screen.
      if (!ATTACHED_TICKET)
        return textResult(`The device is on screen, in Jarvis's tool area beside the conversation. Its identifier: ${started.device || 'unknown'}. Pass it to axe or adb.`)
      const title = name || (android ? 'Android' : 'Simulateur')
      const existing = db.prepare('select id from preview where ticket = ? and url = ?').get(TICKET, started.url)
      if (!existing) {
        db.prepare(
          'insert into preview (ticket, url, title, phase, opened_at) values (?, ?, ?, ?, ?)',
        ).run(TICKET, started.url, title, PHASE, now())
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(now(), TICKET)
      return textResult(
        `The device is on screen, in the tool area of the ticket (« ${title} »). Its identifier: ${started.device || 'unknown'}. Pass it to axe or adb.`,
      )
    }

    case 'release_read': {
      const l = db.prepare('select * from releases where id = ?').get(RELEASE_ID)
      if (!l) return textResult("This release doesn't exist.", true)
      const tickets = db
        .prepare(
          'select t.* from release_tickets lt join ticket t on t.id = lt.ticket where lt.release_id = ? order by t.number',
        )
        .all(RELEASE_ID)
      // The foundation says how it ships and what must hold.
      const own = (name) => {
        try {
          return readFileSync(join(l.worktree || '', '.jarvis', name), 'utf8').trim()
        } catch {
          return ''
        }
      }
      // Merged into the branch tickets go to (`base:` in jarvis.yaml), not into prod: dev for appwin.
      const base = /^base:\s*([^\s#]+)/m.exec(own('jarvis.yaml'))?.[1] ?? 'the main branch'
      // Every PR of a ticket, one per repo it touches: they ship together.
      const pr = (t) => {
        const prs = prsOf(t.id)
        if (prs.length === 0) return '(no PR)'
        return prs
          .map((p) => (p.state === 'MERGED' ? `${p.url} (merged into ${base})` : `${p.url} (${p.state === 'CLOSED' ? 'closed' : 'open'}${p.ci ? `, CI ${p.ci}` : ''})`))
          .join(' + ')
      }
      const howToShip = own('release.md')
      const guardrails = own('guardrails.md')
      return textResult(
        [
          `Release ${l.id} of project ${l.project}, started on ${l.created_at.slice(0, 16).replace('T', ' ')}.`,
          '',
          `Tickets (${tickets.length}):`,
          ...tickets.flatMap((t) => [
            `- ${displayIdOf(t)} · ${t.type} · ${t.title || 'Untitled'} — PRs ${pr(t)}`,
            ...(t.release_note?.trim() ? [`  For the release: ${t.release_note.trim().replace(/\n/g, '\n  ')}`] : []),
          ]),
          '',
          `How it ships: ${howToShip || '(not said — analyse the repo and propose .jarvis/release.md before merging anything)'}`,
          `Guardrails: ${guardrails || '(not said)'}`,
        ].join('\n'),
      )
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
      const fields = ['title', 'brief', 'status', 'decisions', 'learned'].filter((k) => typeof a[k] === 'string')
      if (a.status && !['discussion', 'running', 'done'].includes(a.status)) return textResult(`Unknown status: ${a.status}.`, true)
      for (const k of fields) db.prepare(`update mission set ${k} = ?, updated_at = ? where id = ?`).run(String(a[k]).trim(), at, row.id)
      // Each line of the note, dated the first time it appears; a line rewritten is a new entry, one gone leaves.
      if (typeof a.decisions === 'string' || typeof a.learned === 'string') {
        const lines = (md) => String(md ?? '').split('\n').map((l) => l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()).filter(Boolean)
        const old = (() => { try { return JSON.parse(row.notes || '[]') } catch { return [] } })()
        const next = []
        for (const [kind, field] of [['decision', 'decisions'], ['learned', 'learned']]) {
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
          // Named after the mission (Theo, 2026-10-22: « mission-<n>-<nom>, plus parlant »): « Signaler les recettes
          // inconnues » → folder mission-2-signaler-les-recettes-inconnues, branch mission/2-signaler-les-recettes-inconnues.
          const title = String(a.title ?? row.title ?? '')
          const words = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
          const name = words.slice(0, 40).replace(/-[^-]*$/, (w) => (words.length > 40 ? '' : w)).replace(/-+$/, '')
          const tail = name ? `${row.number}-${name}` : `${row.number}`
          const folder = join(WORKTREES, project?.slug ?? 'project', `mission-${tail}`)
          const branch = `mission/${tail}`
          const g = (...args) => execFileSync('git', ['-C', PROJECT, ...args], { encoding: 'utf8' }).trim()
          const base = (() => { try { return g('symbolic-ref', '--short', 'refs/remotes/origin/HEAD').replace(/^origin\//, '') } catch { return g('rev-parse', '--abbrev-ref', 'HEAD') } })()
          mkdirSync(dirname(folder), { recursive: true })
          if (!existsSync(folder)) {
            try { g('worktree', 'add', '-b', branch, folder, base) } catch { g('worktree', 'add', folder, branch) }
          }
          const common = g('rev-parse', '--git-common-dir')
          const exclude = join(common.startsWith('/') ? common : join(PROJECT, common), 'info', 'exclude')
          const kept = existsSync(exclude) ? readFileSync(exclude, 'utf8') : ''
          if (!kept.includes('/MISSION.md')) writeFileSync(exclude, `${kept.replace(/\n?$/, '\n')}# Jarvis: a mission's files, beside its code\n/MISSION.md\n/TICKET-*.md\n/PLAN-*.md\n/DEMO-*.md\n`)
          db.prepare('update mission set folder = ?, branch = ? where id = ?').run(folder, branch, row.id)
          folderNote = ` Its folder: ${folder} (branch ${branch}, from ${base}): every step works there, never in the project's own folder — name it in each step's brief.`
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
      if (m.decisions) out.push('', '## Decisions', m.decisions)
      if (m.learned) out.push('', '## Learned', m.learned)
      out.push('', '## Tickets')
      if (tickets.length === 0) out.push('(none yet)')
      for (const x of tickets) {
        const state = [x.detail, x.status, x.step && `step: ${x.step}`, x.status === 'waiting' && x.wait_text && `waits: ${x.wait_text}`, x.status === 'dropped' && x.drop_reason && `why: ${x.drop_reason}`].filter(Boolean).join(' · ')
        out.push('', `### ${x.position}. ${displayIdOf(x)} — ${x.title} (${state})`, x.body?.trim() || '(no text yet)')
        if (x.plan?.trim()) {
          const boxes = x.plan.match(/^\s*[-*] \[[ xX]\]/gm) ?? []
          out.push(`Plan: written, ${boxes.filter((b) => /\[[xX]\]/.test(b)).length}/${boxes.length} boxes ticked (ticket_read with this ticket shows it).`)
        }
        for (const r of runs.filter((r) => r.ticket === x.id))
          out.push(`- ${r.step || r.agent}: ${r.outcome || 'ended'}${r.summary ? ` — ${r.summary.split('\n').find((l) => l.trim())?.trim().slice(0, 200)}` : ''}`)
        for (const pr of prsOf(x.id)) out.push(`- PR: ${pr.url} (${pr.state || 'open'})`)
      }
      return textResult(out.join('\n'))
    }

    case 'mission_ticket': {
      const m = SESSION ? db.prepare('select * from mission where session = ?').get(SESSION) : null
      if (!m) return textResult('mission_ticket writes a ticket of this session\'s mission, and it has none yet: mission_write first.', true)
      const position = Math.trunc(Number(a.position))
      if (!(position >= 1)) return textResult('Refused: position counts from 1.', true)
      const enums = { detail: ['rough', 'precise'], type: ['feature', 'bug'], status: ['upcoming', 'running', 'waiting', 'shipped', 'dropped'], step: ['plan', 'code', 'review', 'demo', 'test', 'release'], wait_kind: ['test', 'question', 'release'] }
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
      if (a.status && a.status !== 'waiting') db.prepare("update ticket set wait_kind = '', wait_text = '' where id = ?").run(t.id)
      db.prepare('update mission set updated_at = ? where id = ?').run(at, m.id)
      const row = db.prepare('select * from ticket where id = ?').get(t.id)
      return textResult(`On screen: ticket ${position} (${displayIdOf(row)}) — ${row.status}${row.step ? `, ${row.step}` : ''}.`)
    }

    case 'project_sketch': {
      if (!PROJECT) return textResult('project_sketch draws a project being set up, and this session has no project.', true)
      const row = db.prepare('select sketch from project where path = ?').get(PROJECT)
      if (!row) return textResult("This project isn't in Jarvis.", true)
      const p = mergeSketch(row.sketch, a)
      db.prepare('update project set sketch = ? where path = ?').run(JSON.stringify(p), PROJECT)
      return textResult(`On screen: ${p.chapters.length} chapter(s), ${p.stakes.length} stake(s), ${p.parts.length} part(s).`)
    }

    case 'release_progress': {
      const row = db.prepare('select state, progress from releases where id = ?').get(RELEASE_ID)
      if (!row) return textResult("This release doesn't exist.", true)
      if (row.state !== 'running') return textResult('This release is already finished.', true)
      const p = mergeProgress(row.progress, a, now())
      db.prepare('update releases set progress = ? where id = ?').run(JSON.stringify(p), RELEASE_ID)
      return textResult(`On screen: stage ${p.stage || '—'}, ${p.parts.length} part(s).`)
    }

    case 'release_finish': {
      const state = String(a.state ?? '')
      const summary = String(a.summary ?? '').trim()
      if (state !== 'done' && state !== 'failed') return textResult('Refused: `state` is done or failed.', true)
      if (!summary) return textResult("Refused: say what went out and what's left, or why it failed.", true)
      const r = db
        .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
        .run(state, summary, now(), RELEASE_ID)
      if (r.changes === 0) return textResult('This release is already finished.', true)
      if (state === 'done') {
        const row = db.prepare('select progress from releases where id = ?').get(RELEASE_ID)
        db.prepare('update releases set progress = ? where id = ?').run(JSON.stringify(mergeProgress(row?.progress, { stage: 'done' }, now())), RELEASE_ID)
      }
      return textResult(
        state === 'done'
          ? 'Release done. Jarvis tidies up its tickets and its folder; you can stop.'
          : 'Release recorded as failed. The user will decide what comes next; you can stop.',
      )
    }

    case 'ticket_state': {
      const state = String(a.state ?? '')
      if (!['working', 'to_test', 'waiting', 'ready'].includes(state))
        return textResult('Refused: state is working, to_test, waiting or ready.', true)
      const note = String(a.note ?? '').trim()
      if (!note) return textResult('Refused: one sentence for the person.', true)
      if (state === 'to_test') {
        // The person tests the latest plan: an attempt to test, with its steps. Not after an AI demo that
        // passed: it was played, the person validates it — ticking it again by hand made no sense (Theo, 2026-10-19).
        const latest = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(TICKET)
        const steps = latest ? db.prepare('select n, action, expected, surface, title from demo_step where demo = ? order by n').all(latest.id) : []
        if (steps.length > 0 && latest.state !== 'toTest' && latest.state !== 'passed') {
          const id = db
            .prepare("insert into demo (ticket, attempt, state, priority, queued_at, planned_at, origin) values (?, ?, 'toTest', 0, ?, ?, 'fix')")
            .run(TICKET, latest.attempt + 1, now(), now()).lastInsertRowid
          const ins = db.prepare("insert into demo_step (demo, n, action, expected, surface, title, status) values (?, ?, ?, ?, ?, ?, 'todo')")
          for (const e of steps) ins.run(id, e.n, e.action, e.expected, e.surface ?? '', e.title ?? '')
        }
      }
      db.prepare('update ticket set life_state = ?, life_note = ?, life_parts = ?, life_at = ? where id = ?').run(
        state,
        note,
        '',
        now(),
        TICKET,
      )
      if (typeof a.release_note === 'string') db.prepare('update ticket set release_note = ? where id = ?').run(a.release_note.trim(), TICKET)
      return textResult(
        state === 'to_test' || state === 'ready'
          ? "Noted. Stop now: the person chooses, and their gesture will reach you as a message."
          : 'Noted.',
      )
    }

    case 'secret_set': {
      const project = PROJECT || ticketProject()
      if (!project) return textResult('No project for this session.', true)
      const name = String(a.name ?? '').trim()
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name)) return textResult('Refused: a name in UPPER_CASE_WITH_UNDERSCORES (TEST_EMAIL).', true)
      const value = String(a.value ?? '')
      if (!value) return textResult('Refused: the value is empty.', true)
      const scope = a.scope === 'studio' ? 'studio' : 'project'
      db.prepare('insert into secret_pending (scope, project, name, value, at) values (?, ?, ?, ?, ?)').run(scope, project, name, value, now())
      return textResult(
        `${name} goes into the ${scope === 'studio' ? "studio's store, linked to this project" : "project's store"}. The next sessions get it as $${name}. Don't write the value anywhere else.`,
      )
    }

    case 'demo_plan': {
      // A mission's ticket: its demo agent plays as soon as the scenario is written — one attempt opens, running.
      const mt = missionTicketOf(a.ticket)
      const T = mt?.id ?? TICKET
      if (mt && !runningDemo(T)) {
        if (db.prepare("select id from demo where state = 'running'").get())
          return textResult("Another ticket's AI demo holds the simulator. Wait a few minutes (Bash sleep), then write the scenario again.", true)
        const last = db.prepare('select attempt from demo where ticket = ? order by id desc limit 1').get(T)
        db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, started_at, session, origin) values (?, ?, 'running', 0, ?, ?, ?, ?)").run(
          T, (last?.attempt ?? 0) + 1, now(), now(), SESSION ?? '', last ? 'fix' : 'code',
        )
      }
      // In the ticket session: the scenario is written alone, before any demo. It goes into the
      // attempt waiting to be tested, or opens one.
      if (PHASE === 'ticket' && !runningDemo(T)) {
        const last = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(T)
        if (!last || last.state !== 'toTest')
          db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, origin) values (?, ?, 'toTest', 0, ?, ?)").run(
            T,
            (last?.attempt ?? 0) + 1,
            now(),
            last ? 'fix' : 'code',
          )
      }
      const d = runningDemo(T) ?? (PHASE === 'ticket' ? db.prepare("select * from demo where ticket = ? and state = 'toTest' order by id desc limit 1").get(T) : null)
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
      // restart), the agent that played the step can still write it down (the ticket session's demo couldn't).
      const d = mt ? (runningDemo(mt.id) ?? db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(mt.id)) : (runningDemo() ?? factoryDemo())
      if (d === 'busy')
        return textResult("Another ticket's AI demo holds the simulator. Wait a few minutes (Bash sleep), then report this step again.", true)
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
        if (bytes.length > 15 * 1024 * 1024) return textResult('Refused: the screenshot is over 15 MB.', true)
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
      if ((PHASE === 'ticket' || mt) && remaining.length === 0) {
        // Nobody chains a ticket the session carries: the attempt closes on its outcome here.
        const statuses = db.prepare('select status from demo_step where demo = ?').all(d.id).map((r) => r.status)
        const outcome = statuses.includes('blocked') ? 'blocked' : statuses.includes('failed') ? 'failed' : 'passed'
        db.prepare('update demo set state = ?, ended_at = ? where id = ?').run(outcome, now(), d.id)
        // Passing at last, its old summary of what failed is wrong.
        if (mt && outcome === 'passed') db.prepare("update demo set summary = '', todo = '[]' where id = ?").run(d.id)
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
      const T = missionTicketOf(a.ticket)?.id ?? TICKET
      const d = runningDemo(T) ?? db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(T)
      if (!d) return textResult('No demo for this ticket.', true)
      const why = String(a.why ?? '').trim()
      if (!why) return textResult('Refused: say in one sentence why the demo is blocked or fails.', true)
      const todo = (Array.isArray(a.todo) ? a.todo : []).map((x) => String(x).trim()).filter(Boolean)
      db.prepare('update demo set summary = ?, todo = ? where id = ?').run(why, JSON.stringify(todo), d.id)
      return textResult('Summary kept. Stop now; Jarvis takes it from here.')
    }

    case 'secret_list': {
      const project = PROJECT || ticketProject()
      if (!project) return textResult('No project for this session.', true)
      const links = new Set(db.prepare('select name from secret_link where project = ?').all(project).map((r) => r.name))
      const rows = db
        .prepare("select scope, name from secret where (scope = 'project' and project = ?) or scope = 'studio' order by name")
        .all(project)
        .filter((r) => r.scope === 'project' || links.has(r.name))
      return textResult(
        rows.length === 0
          ? 'No secret for this project. secret_request to ask for one.'
          : `In your environment: ${rows.map((r) => `$${r.name}`).join(', ')}. Use them as $NAME in a command; never display them.`,
      )
    }

    case 'secret_request': {
      const project = PROJECT || ticketProject()
      if (!project) return textResult('No project for this session.', true)
      const name = String(a.name ?? '').trim()
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name)) return textResult('Refused: a name in UPPER_CASE_WITH_UNDERSCORES (TEST_PASSWORD).', true)
      const id = db
        .prepare('insert into secret_request (project, folder, session, name, why, created_at) values (?, ?, ?, ?, ?, ?)')
        .run(project, TICKET, SESSION, name, String(a.why ?? '').trim(), now()).lastInsertRowid
      // Wait for the person, like `ask`: the screen shows a card, the value goes to the store.
      const deadline = Date.now() + 55 * 60_000
      while (Date.now() < deadline) {
        const r = db.prepare('select answer from secret_request where id = ? and answered_at is not null').get(id)
        if (r) {
          if (r.answer === 'refused') return textResult(`The person didn't give ${name}. Do without it, or say so in your verdict.`)
          const file = join(FOLDER, 'secrets.env')
          return textResult(
            `${name} is in the project's store. The next sessions will have it in their environment. ` +
              `For a command that needs it now: set -a; . '${file}'; set +a; <your command with $${name}> (this file isn't read, it's sourced; it disappears with your session). ` +
              'Never display the value, never write it to any file, never commit it.',
          )
        }
        await new Promise((res) => setTimeout(res, 1000))
      }
      return textResult(`No answer for ${name}: do without it, or ask again later.`, true)
    }

    case 'ticket_start': {
      const t = projectTicket(a.ticket)
      if (!t) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
      if (t.id === TICKET) return textResult('That is the ticket this session carries.', true)
      const waits = t.driver === 'skill' ? [] : waitingOn(t)
      if (waits.length)
        return textResult(`${displayIdOf(t)} waits on ${waits.map((b) => `${displayIdOf(b)} (« ${b.title} »)`).join(', ')}: it starts once their PR is merged.`, true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        t.id, SESSION, 'start', 'requested', a.message ? JSON.stringify({ message: String(a.message) }) : `depuis la session ${PHASE}`, now(),
      )
      if (a.message) return textResult(`${displayIdOf(t)} is sent back: its session gets your message.`)
      return textResult(`${displayIdOf(t)} starts: its session opens in Jarvis. Give the person its link, alone on its line: [${displayIdOf(t)} · ${t.title}](jarvis://ticket/${t.id})`)
    }

    case 'release_start': {
      /* Jarvis opens it (main/index.ts startRelease), as for the board's « Mettre en prod »: its folder, its
         session. We ask, then wait for its answer on the row (Theo, 2026-10-21: « une discussion qui lance une
         session de release »). */
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      const refs = (Array.isArray(a.tickets) ? a.tickets : []).map(String)
      if (refs.length === 0) return textResult('Refused: name the tickets to put in production.', true)
      const tickets = refs.map((r) => projectTicket(r))
      const unknown = refs.filter((_, k) => !tickets[k])
      if (unknown.length) return textResult(`Refused: no ticket ${unknown.join(', ')} on this project's board.`, true)
      const unopened = tickets.filter((t) => !prsOf(t.id).some((p) => p.own) || prsState(prsOf(t.id)) === 'CLOSED')
      if (unopened.length)
        return textResult(`Refused: ${unopened.map(displayIdOf).join(', ')} has no PR opened in the project: nothing to ship yet.`, true)
      const { lastInsertRowid: id } = screenRequest('release-start', JSON.stringify({ project: home, tickets: tickets.map((t) => t.id) }))
      let started = null
      // Its folder is a fresh copy of the repo: up to two minutes.
      for (let i = 0; i < 240 && !started; i += 1) {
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
      if (!started) return textResult("Jarvis didn't open the release within two minutes: is it running?", true)
      if (!started.ok) return textResult(`The release didn't start: ${started.reason}`, true)
      return textResult(`The release of ${tickets.map(displayIdOf).join(', ')} starts: its session runs in Jarvis, under « Livraisons ». To show it to the person: screen_open releases.`)
    }

    case 'ticket_pr': {
      const url = String(a.url ?? '').trim()
      const m = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/(\d+)/.exec(url)
      if (!m) return textResult('Refused: a GitHub PR link, https://github.com/<owner>/<repo>/pull/<n>.', true)
      const t = a.ticket ? projectTicket(a.ticket) : ATTACHED_TICKET ? db.prepare('select * from ticket where id = ?').get(TICKET) : null
      if (!t) return textResult(a.ticket ? `No ticket ${a.ticket} on this project's board.` : 'Name the ticket: this session carries none.', true)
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
      const home = PROJECT || ticketProject()
      return textResult(rows.map((r) => `${r.name} — ${r.path} — ${r.tickets} ticket(s)${r.path === home ? ' (this session)' : ''}`).join('\n'))
    }

    case 'screen_open': {
      const what = String(a.what ?? '')
      const home = PROJECT || ticketProject()
      if (what === 'ticket') {
        const t = projectTicket(a.ticket)
        if (!t) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
        screenRequest('open-screen', JSON.stringify({ what, ticket: t.id }))
        return textResult(`${displayIdOf(t)} is on screen.`)
      }
      if (what === 'url') {
        const url = String(a.url ?? '').trim()
        if (!/^https?:\/\//i.test(url)) return textResult('Refused: only http:// and https:// addresses open.', true)
        if (ATTACHED_TICKET) return textResult('In a ticket session, preview shows a page beside the ticket: use it.', true)
        screenRequest('open-screen', JSON.stringify({ what, url, project: home, session: SESSION }))
        return textResult("It's on screen, in Jarvis's browser.")
      }
      if (what === 'board' || what === 'releases') {
        screenRequest('open-screen', JSON.stringify({ what, project: home }))
        return textResult(`The ${what === 'board' ? 'board' : 'releases page'} is on screen.`)
      }
      return textResult("Refused: what is 'ticket', 'board', 'releases' or 'url'.", true)
    }

    case 'notify': {
      const title = String(a.title ?? '').trim()
      const body = String(a.body ?? '').trim()
      if (!title) return textResult('Refused: a title.', true)
      screenRequest('notify', JSON.stringify({ title, body, project: PROJECT || ticketProject(), ticket: ATTACHED_TICKET ? TICKET : '' }))
      return textResult('Sent.')
    }

    case 'setup_open': {
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        TICKET, SESSION, 'open-setup', 'requested', home, now(),
      )
      return textResult("The setup screen is opening in Jarvis. Tell the person in one sentence, and write nothing yourself.")
    }

    case 'board_read': {
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      const LIFE = { working: 'working', to_test: 'to test', waiting: 'waiting for the person', ready: 'ready for the PR' }
      const stateOf = (t) =>
        prsState(prsOf(t.id)) === 'MERGED' ? 'in main' : LIFE[t.life_state] ?? (t.phase === 'raw' ? 'to clean up' : 'to do')
      const prsLine = (t) => prsOf(t.id).map((p) => `PR ${p.url} ${(p.state || 'open').toLowerCase()}`).join(' · ')
      const wanted = String(a.ticket ?? '').trim()
      if (!wanted) {
        const rows = db
          .prepare('select * from ticket where project = ? order by coalesce(number, 0) desc, updated_at desc')
          .all(home)
        if (rows.length === 0) return textResult('The board has no ticket for this project.')
        return textResult(
          rows
            .map((t) => {
              const waits = t.driver === 'skill' ? [] : waitingOn(t)
              const prs = prsState(prsOf(t.id))
              const asks = pendingAsksOf(t.id).length ? ' · a question waits for the person' : ''
              return `${displayIdOf(t)} · ${t.type} · ${stateOf(t)}${prs ? ` · PR ${prs.toLowerCase()}` : ''}${waits.length ? ` · waits on ${waits.map(displayIdOf).join(', ')}` : ''}${asks} — ${t.title || '(untitled)'}`
            })
            .join('\n'),
        )
      }
      const n = Number(/(\d+)\s*$/.exec(wanted)?.[1] ?? NaN)
      const t = db.prepare('select * from ticket where project = ? and number = ?').get(home, n)
      if (!t) return textResult(`No ticket ${wanted} on this project's board.`, true)
      const plan = t.plan?.trim() ? `\n\n# Plan\n\n${t.plan.trim()}` : ''
      const life = t.life_note ? `\n\n# Last declared by its session (${stateOf(t)})\n\n${t.life_note}` : ''
      const ask = pendingAsksOf(t.id)[0]
      const asking = ask ? `\n\n# Its session waits for the person's answer\n\n${askText(ask)}` : ''
      return textResult(`${displayIdOf(t)} · ${t.type} · ${stateOf(t)}${prsLine(t) ? ` · ${prsLine(t)}` : ''}\n\n${t.body || '(empty)'}${plan}${life}${asking}`)
    }

    case 'ticket_answer': {
      const t = projectTicket(a.ticket ?? '')
      if (!t) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
      if (t.id === TICKET) return textResult('Refused: these are your own questions; the person answers them.', true)
      // The oldest round first: a session asks one at a time, and waits on it.
      const ask = pendingAsksOf(t.id)[0]
      if (!ask) return textResult(`${displayIdOf(t)}'s session waits on no question.`, true)
      const answers = (Array.isArray(a.answers) ? a.answers : []).map((x) => String(x).trim())
      if (answers.length !== ask.questions.length || answers.some((x) => !x))
        return textResult(`Refused: ${ask.questions.length} question(s), one answer each:\n${askText(ask)}`, true)
      // The shape the screen writes (main/draft.ts replyAsk): the session can't tell a door from the other, but its lead says who relayed.
      writeFileSync(
        join(askFolderOf(t.id), `ask-${ask.qid}.reply`),
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: 'deny',
            permissionDecisionReason: `Réponse de l'utilisateur, transmise par sa discussion : ${formatReply(ask.questions, answers)}`,
          },
        }),
        'utf8',
      )
      return textResult(`Answered: ${displayIdOf(t)}'s session goes on with it.`)
    }

    case 'ticket_create': {
      // In the session's project: a discussion's, a ticket's, a release's.
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      const body = String(a.body ?? '').trim()
      const title = titleOf(body)
      if (!title) return textResult('Refused: the body must start with "# title".', true)
      const type = a.type === 'bug' ? 'bug' : 'feature'
      const project = db.prepare('select slug from project where path = ?').get(home)
      if (!project) return textResult(`Project unknown to Jarvis: ${home}.`, true)
      const blockerRefs = (Array.isArray(a.blocked_by) ? a.blocked_by : []).map(String)
      const blockers = blockerRefs.map((r) => projectTicket(r))
      const unknown = blockerRefs.filter((_, k) => !blockers[k])
      if (unknown.length) return textResult(`Refused: no ticket ${unknown.join(', ')} on this project's board — create the blockers first.`, true)
      const id = Math.random().toString(36).slice(2, 11).padEnd(9, '0')
      const at = now()
      // The images the person gave: copied into the ticket's folder, like a drop in the new-ticket
      // dialog, and shown at the end of its body.
      const images = (Array.isArray(a.images) ? a.images : []).map(String)
      const shown = []
      const refused = []
      for (const src of images) {
        const ok = /\.(png|jpe?g|gif|webp)$/i.test(src) && existsSync(src)
        if (!ok) {
          refused.push(src)
          continue
        }
        const dir = join(dirname(FOLDER), id, 'images')
        mkdirSync(dir, { recursive: true })
        const name = `${Date.now().toString(36)}-${(src.split('/').pop() ?? 'image.png').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '') || 'image.png'}`
        writeFileSync(join(dir, name), readFileSync(src))
        shown.push(`![](atelier://image/${id}/${encodeURIComponent(name)})`)
      }
      const fullBody = shown.length ? `${body}\n\n${shown.join('\n')}` : body
      // Written by the factory's site manager: its own, Jarvis wakes it each time the ticket moves.
      const origin = PHASE === 'factory' ? 'factory' : ''
      db.prepare(
        `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, body, origin, blocked_by)
         values (?, ?, ?, ?, ?, 'ready', ?, ?, (select coalesce(max(number), 0) + 1 from ticket where project = ?), ?, ?, ?)`,
      ).run(id, home, project.slug, type, title, at, at, home, fullBody, origin, blockers.map((b) => b.id).join(','))
      const waits = waitingOn(db.prepare('select * from ticket where id = ?').get(id))
      if (a.start === true && waits.length === 0)
        db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
          id, SESSION, 'start', 'requested', PHASE === 'ticket' ? `depuis le ticket ${TICKET}` : `depuis la session ${PHASE}`, at,
        )
      const row = db.prepare('select * from ticket where id = ?').get(id)
      // The link opens the ticket's page in Jarvis, from the terminal: a click on it.
      return textResult(
        `Ticket ${displayIdOf(row)} created on the board${waits.length ? `, in « À faire »; it waits on ${waits.map(displayIdOf).join(', ')} and starts once their PR is merged` : a.start === true ? ', and its route starts' : ', in « À faire »'}: « ${title} ».\n` +
          `Give it to the person as a Markdown link, alone on its line (a click opens the ticket in Jarvis): [${displayIdOf(row)} · ${title}](jarvis://ticket/${id})` +
          (shown.length ? `\n${shown.length} image(s) attached.` : '') +
          (refused.length ? `\nNot attached (not an image, or not found): ${refused.join(', ')}` : ''),
      )
    }

    case 'phase_done': {
      if (PHASE !== 'cleanup') return textResult('Tool reserved for the cleanup.', true)
      /* Only the cleanup ends here: the ticket session declares its state with ticket_state.
         An empty ticket isn't cleaned up, and we say so: a silent refusal let
         the agent believe it was done. */
      const t = readTicket()
      if (String(t?.body ?? '').trim() === '') {
        return textResult('Refused: the ticket is empty — write it with ticket_write.', true)
      }
      db.prepare("update ticket set phase = 'ready', updated_at = ? where id = ? and phase = 'raw'").run(
        now(),
        TICKET,
      )
      return textResult("The ticket is cleaned up. Your work is done: write nothing more on this ticket.")
    }

    default:
      return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
  }
})

await server.connect(new StdioServerTransport())
