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
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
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

const readTicket = () =>
  db
    .prepare(
      'select title, body, plan, phase, type from ticket where id = ?',
    )
    .get(TICKET) ?? null

/** The ticket as it reads: its request, then its plan. */
function renderTicket() {
  const t = readTicket()
  if (!t) return "Ce ticket n'existe pas."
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
    return s ? ` → serveur ${s}` : ''
  }
  const anyServer = [screenFile, ...files].some((f) => framelinkOf(f?.account ?? null))
  return (
    `\n\n---\n\nLA MAQUETTE FIGMA. ` +
    (screen
      ? `L'écran de ce ticket : ${screen}${via(screenFile)}\nC'est lui que tu suis.`
      : `Ce ticket n'a pas d'écran Figma à lui ; les fichiers du projet peuvent servir de référence.`) +
    (anyServer
      ? ` Lis une maquette avec get_figma_data (fileKey et nodeId tirés du lien) du serveur de son compte ; figma_current dit l'écran que l'utilisateur regarde dans l'onglet Figma.`
      : screen
        ? ` Lis-le avec un MCP Figma si tu en as un.`
        : '') +
    (files.length > 0 ? `\nLes fichiers Figma du projet :\n${files.map((f) => `- ${f.name} : ${f.link}${via(f)}`).join('\n')}` : '')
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
const runningDemo = () =>
  (SESSION ? db.prepare("select * from demo where ticket = ? and session = ? and state = 'running'").get(TICKET, SESSION) : null) ??
  db.prepare("select * from demo where ticket = ? and state = 'running' order by id desc limit 1").get(TICKET) ??
  null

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
    `\n\n---\n\nLES PIÈCES JOINTES DE CE TICKET, sur le disque. Ouvre-les avec Read : ` +
    `ce qu'elles montrent fait partie de la demande, et le ticket ne les cite que par une ` +
    `adresse d'affichage que tu ne peux pas ouvrir.\n` +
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
      "Ask the person one or more questions and WAIT for the answers. They show in their interface as cards, not in the terminal. Each part has its field, and the screen lays them out: the question alone; `lead`, the one sentence that says why you ask; `context`, the detail they can open if they want; then the choices, each with its `why`, its `cost` (what it costs if followed: the thing that settles the choice), and `recommended` on your recommendation, which comes first. Write the person's language (French by default).",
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
                  "One sentence: why you ask, what's at stake. Always shown, so the person can decide without opening the detail: the question and its lead stand alone — what the question points to (« ces quatre publics ») is named in them or in the options, never only in the context.",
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
                  placeholder: { type: 'string', description: 'what goes in, in a few words: "Colle le lien de la maquette"' },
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
                    why: { type: 'string', description: 'one sentence: why take it' },
                    cost: { type: 'string', description: 'one sentence: what it costs if followed' },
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
      },
      required: ['questions'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_request',
    description:
      "Demander à la personne un secret dont TON travail a besoin (le jeton d'un outil : Figma, Supabase, Sentry… ; le mot de passe du compte de test) et ATTENDRE sa réponse. Elle le colle dans Jarvis : la valeur va dans la réserve chiffrée du projet, tu ne la vois JAMAIS. Donne un nom en MAJUSCULES (TEST_PASSWORD) et, en une phrase, pourquoi. Avant, regarde secret_list : il y est peut-être déjà. Une variable dont l'APP a besoin vit dans son .env, pas ici : si elle manque, dis-le à la personne.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'le nom de la variable, en MAJUSCULES_ET_SOULIGNÉS' },
        why: { type: 'string', description: "une phrase : à quoi il sert, pour qu'elle sache quoi coller" },
      },
      required: ['name', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'secret_list',
    description: "Les secrets du projet que ta session a dans son environnement : les NOMS seulement, jamais les valeurs. Un secret s'utilise par $NOM dans une commande, sans jamais l'afficher, l'écrire dans un fichier ou le commiter.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'setup_open',
    description:
      "Ouvrir, dans Jarvis, l'écran de mise en place de ce projet (le skill foundation y écrit la fondation avec la personne, sur sa branche). À appeler quand la personne demande une mise en place, une fondation, ou de « réécrire » une pièce de .jarvis/ : la discussion ne l'écrit jamais elle-même.",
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
    name: 'ticket_create',
    description:
      "Créer un ticket sur le board de Jarvis, quand la personne le demande — depuis une discussion, ou depuis la session d'un ticket pour un autre sujet du même projet : déjà accepté. Le corps commence par « # titre ». start: true lance son parcours tout de suite (« et lance-le »). Une fois par ticket ; plusieurs sujets, plusieurs appels.",
    inputSchema: {
      type: 'object',
      properties: {
        body: { type: 'string', description: 'le ticket entier, en Markdown, titre « # … » en première ligne' },
        type: { type: 'string', enum: ['feature', 'bug'] },
        start: { type: 'boolean', description: 'lancer le parcours tout de suite' },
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
      "Start an existing ticket of the board: its session opens in Jarvis and carries it (jarvis:ticket). For a ticket that waits in « À faire », when the person asks. A ticket already running is left as it is.",
    inputSchema: {
      type: 'object',
      properties: { ticket: { type: 'string', description: 'a ticket id like BAS-2, or its number' } },
      required: ['ticket'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_pr',
    description:
      "Link a pull request to a ticket: the board shows it, follows its state and CI, and the release ships it. For a PR opened outside Jarvis's button (by hand, with gh). Without `ticket`: the ticket this session carries.",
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
        note: { type: 'string', description: "one sentence for the person, in the ticket's language: where you are, or what you need from them" },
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
      "Lire le ticket : son type (bug ou feature) en première ligne, son corps tel qu'il a été validé, son plan, et le CHEMIN SUR LE DISQUE de ses pièces jointes — que tu ouvres avec Read, parce qu'une capture fait partie de la demande. À faire avant toute autre chose.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ticket_write',
    description:
      "Écrire le ticket ENTIER. SA FORME EST VÉRIFIÉE et un refus dit ce qui manque : première ligne « # mon titre », puis des sections de niveau 2 prises dans « Le besoin » (ou « Le symptôme » pour un bug), « Quand ça arrive », « Quand c'est réglé », « Ce qui a été dit d'autre », « Pièces jointes ». Prends celles qui ont vraiment quelque chose dessous ; deux suffisent souvent.",
    inputSchema: {
      type: 'object',
      properties: {
        body: { type: 'string', description: 'le ticket entier, en Markdown' },
        type: {
          type: 'string',
          enum: ['bug', 'feature'],
          description:
            "facultatif : le type du ticket, s'il n'est pas celui qu'il porte. « bug » : quelque chose qui marchait et ne marche plus, ou un comportement faux. « feature » : quelque chose de nouveau.",
        },
        ticket: {
          type: 'string',
          description: "another ticket of the project (BAS-2, or its number), when the person asks to change it; read it first with board_read. Without it: the ticket this session carries.",
        },
      },
      required: ['body'],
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
      properties: { section: { type: 'string', description: 'the part, heading line first (## for a part, ### for a task)' } },
      required: ['section'],
      additionalProperties: false,
    },
  },
  {
    name: 'plan_write',
    description:
      "Écrire le plan ENTIER du ticket, à sa place à lui (l'onglet Plan de Jarvis), jamais dans le ticket : où ça se passe, les choix tranchés, « Fini quand », la preuve, le hors périmètre, les tâches avec leurs cases. ticket_read le rend sous le ticket, après « # Plan ». Pour cocher des cases, réécris le plan entier avec les cases cochées.",
    inputSchema: {
      type: 'object',
      properties: { plan: { type: 'string', description: 'le plan entier, en Markdown, sans le titre « Plan »' } },
      required: ['plan'],
      additionalProperties: false,
    },
  },
  {
    name: 'figma_current',
    description:
      "Dire quel écran Figma l'utilisateur regarde en ce moment dans l'onglet Figma du ticket : le lien, le fileKey et le nodeId, et le serveur Framelink de son compte. Appelle ensuite get_figma_data de ce serveur avec ce fileKey et ce nodeId pour lire l'écran. Sers-t'en quand il parle de « cet écran », « ce que je regarde ».",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'preview',
    description:
      "Montrer une page web à l'utilisateur DANS Jarvis, comme un onglet à côté du ticket et du plan. Sers-t'en dès que tu lances quelque chose qui s'ouvre dans un navigateur : un serveur de développement, une app Flutter en cible web, une page de documentation qu'on va lire ensemble, un rapport de couverture. Écrire « c'est sur http://localhost:8080 » dans le terminal oblige l'utilisateur à aller ouvrir un navigateur à côté ; cet outil le lui met sous les yeux. Rappelle-le avec la même URL ne crée pas de doublon.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: "l'adresse, http:// ou https://" },
        title: {
          type: 'string',
          description: "deux ou trois mots pour l'onglet — « l'app », « la couverture »",
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
  },
  {
    name: 'device',
    description:
      "Démarrer un simulateur iOS ou un émulateur Android ET le montrer à l'utilisateur, en onglet dans Jarvis. Fait tout d'un coup : démarre le service de diffusion, et pose l'aperçu. Appelle-le AVANT de lancer l'app — sinon la fenêtre du Simulateur s'ouvre par-dessus le travail de l'utilisateur et y reste. Rend l'adresse de l'aperçu et l'identifiant de l'appareil, dont tu auras besoin pour `axe` ou `adb`.",
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['ios', 'android'] },
        name: {
          type: 'string',
          description: "facultatif : « iPhone 16 Pro ». Sans lui, l'appareil déjà démarré",
        },
      },
      required: ['platform'],
      additionalProperties: false,
    },
  },
  {
    name: 'release_read',
    description:
      "Lire TA livraison : le projet, les tickets cochés et leur PR (ouverte ou déjà fusionnée, l'état de la CI ; une section Rétrocompatibilité dans le corps d'une PR, que tu lis avec `gh pr view`, signale ce qui casserait ; sans elle, rien ne casse, c'est le garde-fou), puis la fondation du projet — .jarvis/release.md, qui dit comment ce projet part en prod, et .jarvis/guardrails.md.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'release_finish',
    description:
      "Déclarer la livraison finie : `done` quand .jarvis/release.md dit que c'est fini (chez une app : souvent sur TestFlight et la piste interne), `failed` quand tu ne peux pas aller au bout. Dans « summary », ce qui est parti et ce qui reste à faire à la main. Une fois, à la fin.",
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'string', enum: ['done', 'failed'] },
        summary: { type: 'string', description: "ce qui est parti, où, et ce qui reste à faire à la main ; ou pourquoi ça a échoué" },
      },
      required: ['state', 'summary'],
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
        steps: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                description: "le geste, avec les données qui comptent : « choisir 4 repas et 1 petit-déjeuner, ouvrir la liste »",
              },
              expected: {
                type: 'string',
                description: "ce qui s'observe à l'écran : « la liste affiche 1 petit-déjeuner, sans ligne à 0 »",
              },
            },
            required: ['action', 'expected'],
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
      "Rapporter une étape du plan, dès qu'elle est faite. `ok` : l'attendu est à l'écran. `failed` : autre chose est à l'écran — la note dit quoi et comment le reproduire. `blocked` : impossible de vérifier (l'app ne se lance pas, la fondation ne dit pas comment entrer, l'appareil ne démarre pas) — la note dit pourquoi. Une capture par étape : le chemin d'un PNG.",
    inputSchema: {
      type: 'object',
      properties: {
        n: { type: 'integer', minimum: 1, description: "le numéro de l'étape dans le plan" },
        status: { type: 'string', enum: ['ok', 'failed', 'blocked'] },
        screenshot: {
          type: 'string',
          description: "le chemin d'une image PNG qui montre le résultat (absolu, ou relatif au dossier des captures)",
        },
        note: { type: 'string', description: "ce que tu as VU, en une ou deux phrases" },
      },
      required: ['n', 'status', 'note'],
      additionalProperties: false,
    },
  },
  {
    name: 'demo_summary',
    description:
      "Résumer la démo, une fois toutes les étapes rapportées, quand une étape n'est pas « ok ». La personne lit ce résumé en premier, avant les étapes : « why » dit en une phrase pourquoi la démo n'a pas pu tout vérifier, ou ce qui ne va pas ; « todo » dit ce qu'ELLE doit faire pour que la prochaine tentative passe, un geste par ligne, concret (« Appliquer la migration 20261012 sur la base de test »). Pas de jargon inutile, pas de répétition des étapes.",
    inputSchema: {
      type: 'object',
      properties: {
        why: { type: 'string', description: 'en une phrase, pourquoi la démo bloque ou échoue' },
        todo: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 5,
          description: "ce que la personne doit faire, un geste par ligne ; vide pour un échec qui repart au code",
        },
      },
      required: ['why', 'todo'],
      additionalProperties: false,
    },
  },
  {
    name: 'phase_done',
    description:
      "Dire que le ticket est au propre : il devient prêt pour la session du ticket, et ta session est finie. N'appelle cet outil qu'une fois le ticket écrit avec ticket_write — il refuse un ticket vide, en disant pourquoi.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

const refused = (why) => textResult(`Refusé : ${why}`, true)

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

/* One Jarvis, whatever it's asked (Theo, 2026-10-13): a discussion, a ticket, a release and the
   setup get the same tools; the skill it follows makes the job. What it is attached to — a
   ticket, a release, or nothing — only decides which of them have something to work on.
   The cleanup keeps its own: a few seconds of formatting in the background. */
const JARVIS_TOOLS = [
  'ask', 'board_read', 'ticket_create', 'ticket_start', 'ticket_pr', 'project_list', 'screen_open', 'notify',
  'setup_open', 'secret_request', 'secret_list', 'secret_set',
  'ticket_read', 'ticket_write', 'plan_write', 'plan_section', 'plan_check', 'ticket_state', 'preview', 'device', 'figma_current',
  'demo_plan', 'demo_step', 'demo_summary', 'release_read', 'release_progress', 'release_finish', 'project_sketch',
]
const TOOLS_BY_PHASE = {
  cleanup: ['ask', 'ticket_read', 'ticket_write', 'preview', 'device', 'phase_done', 'figma_current'],
  discussion: JARVIS_TOOLS,
  setup: JARVIS_TOOLS,
  ticket: JARVIS_TOOLS,
  release: JARVIS_TOOLS,
}
// A session of no known phase gets no tool: nothing it could do would be expected.
const ALLOWED = new Set(TOOLS_BY_PHASE[PHASE] ?? [])
const SESSION_TOOLS = TOOLS.filter((o) => ALLOWED.has(o.name))

/** The tools that work on THE ticket or THE release this session is attached to. */
const TICKET_BOUND = ['ticket_read', 'ticket_write', 'plan_write', 'plan_section', 'plan_check', 'ticket_state', 'figma_current', 'demo_plan', 'demo_step', 'demo_summary']
const RELEASE_BOUND = ['release_read', 'release_progress', 'release_finish']
const ATTACHED_TICKET = PHASE === 'ticket' || PHASE === 'cleanup'

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SESSION_TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: a = {} } = request.params
  if (TOOLS.some((o) => o.name === name) && !ALLOWED.has(name))
    return textResult(`Outil réservé à une autre session que la tienne : ${name}.`, true)
  if (TICKET_BOUND.includes(name) && !ATTACHED_TICKET && !(name === 'ticket_write' && a.ticket))
    return textResult(
      `${name} works on the ticket this session carries, and this session carries none. To read another ticket: board_read. To work on one: it has its own session in Jarvis.`,
      true,
    )
  if (RELEASE_BOUND.includes(name) && !RELEASE_ID)
    return textResult(`${name} works on the release this session ships, and this session ships none.`, true)
  switch (name) {
    case 'ticket_read': {
      /* The type first: the session's instructions depend on it (a bug is
         decided alone, a feature keeps the interview). */
      const type = readTicket()?.type ?? 'feature'
      return textResult(
        `Type du ticket : ${type}\n\n${renderTicket() || '(le ticket est vide)'}${attachments()}${designs()}`,
      )
    }

    case 'ticket_write': {
      // Another ticket of the project, when the person asks; else the one this session carries.
      const other = a.ticket ? projectTicket(a.ticket) : null
      if (a.ticket && !other) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
      const target = other?.id ?? TICKET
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
        return textResult('Refusé : « type » vaut « bug » ou « feature ».', true)
      db.prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?').run(
        body,
        titleOf(body),
        now(),
        target,
      )
      const previousType = other?.type ?? readTicket()?.type
      if (type && type !== previousType)
        db.prepare('update ticket set type = ?, updated_at = ? where id = ?').run(type, now(), target)
      return textResult(type && type !== previousType ? `Ticket écrit, type changé : ${previousType} → ${type}.` : 'Ticket écrit.')
    }

    case 'plan_section': {
      const section = String(a.section ?? '').replace(/\r\n?/g, '\n').trim()
      const head = /^(#{2,3})\s+(.+)$/.exec(section.split('\n')[0] ?? '')
      if (!head) return textResult('Refused: the part starts with its heading, "## …" or "### Task N: …".', true)
      const plan = mergeSection(String(db.prepare('select plan from ticket where id = ?').get(TICKET)?.plan ?? ''), section)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), TICKET)
      return textResult(`« ${head[2].trim()} » is in the plan.`)
    }

    case 'plan_check': {
      const plan = String(db.prepare('select plan from ticket where id = ?').get(TICKET)?.plan ?? '')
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
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(lines.join('\n'), now(), TICKET)
      const left = lines.slice(heading, end).filter((l) => /^\s*- \[ \]/.test(l)).length
      return textResult(left ? `Ticked. ${left} box(es) left in task ${n}.` : `Ticked. Task ${n} has every box ticked.`)
    }

    case 'plan_write': {
      const plan = String(a.plan ?? '').trim()
      if (!plan) return textResult('Refusé : le plan est vide.', true)
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(plan, now(), TICKET)
      return textResult('Plan écrit.')
    }

    case 'ask': {
      if (!FOLDER) return textResult("Jarvis n'a pas indiqué où déposer les questions.", true)
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      writeFileSync(
        join(FOLDER, `ask-${qid}.json`),
        JSON.stringify({ session_id: SESSION, tool_name: 'ask', tool_input: a }),
        'utf8',
      )
      const answer = await waitForAnswer(qid)
      return textResult(
        answer ??
          "Personne n'a répondu dans l'heure. Reprends avec ta recommandation, et dis que tu l'as prise faute de réponse.",
      )
    }

    case 'preview': {
      const url = String(a.url ?? '').trim()
      /* Web only. A `file://` would give a page the right to read the disk from
         our window, and the agent already reads files with Read. */
      if (!/^https?:\/\//i.test(url)) {
        return textResult("Refusé : seules les adresses http:// et https:// s'affichent.", true)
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
        `C'est à l'écran, en onglet « ${title || url} », à côté du ticket. L'utilisateur peut le fermer quand il veut.`,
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
      if (!v) return textResult("L'utilisateur n'a pas ouvert l'onglet Figma de ce ticket. Les maquettes du projet sont dans ticket_read.")
      const server = framelinkOf(v.account)
      return textResult(
        [
          `L'utilisateur regarde : ${v.link}`,
          `fileKey : ${v.file_key}`,
          v.node_id ? `nodeId : ${v.node_id}` : "nodeId : aucun (tout le fichier, ou une page sans cadre choisi)",
          server
            ? `Lis-le avec get_figma_data du serveur ${server} (fileKey, nodeId).`
            : "Son compte Figma n'a pas d'accès MCP : tu ne peux pas le lire toi-même ; demande une capture si tu en as besoin.",
        ].join('\n'),
      )
    }

    case 'device': {
      const android = a.platform === 'android'
      const tool = android ? 'serve-emu' : 'serve-sim'
      /* Pinned version: serve-sim 0.1.47 removed `-d`, which its README still
         advertises, and a demo broke without anything changing on our side. */
      const pkg = android ? 'serve-emu' : 'serve-sim@0.1.47'
      const name = String(a.name ?? '').trim()
      let raw = ''
      try {
        raw = execFileSync(
          'npx',
          ['-y', pkg, ...(android ? ['-d'] : ['--detach', '-q']), ...(name ? [name] : [])],
          { encoding: 'utf8', timeout: 180000 },
        )
      } catch (e) {
        return textResult(
          `${tool} n'a pas démarré : ${String(e?.stderr || e?.message || e).slice(0, 400)}`,
          true,
        )
      }
      /* It announces its address as JSON on its last meaningful line. We only
         read that: the rest is startup chatter. */
      let announced = null
      for (const l of raw.split('\n').reverse()) {
        const t = l.trim()
        if (!t.startsWith('{')) continue
        try {
          announced = JSON.parse(t)
          break
        } catch {
          /* a line that starts with a brace without being JSON */
        }
      }
      if (!announced?.url) return textResult(`${tool} a démarré mais n'a pas dit où. Sortie : ${raw.slice(-400)}`, true)

      const title = name || (android ? 'Android' : 'Simulateur')
      // A session attached to no ticket: the device opens in Jarvis's tool area, beside its conversation.
      if (!ATTACHED_TICKET) {
        screenRequest('open-screen', JSON.stringify({ what: 'device', url: announced.url, device: announced.device ?? '', project: PROJECT || ticketProject(), session: SESSION }))
        return textResult(`The device is on screen, in Jarvis's tool area beside the conversation. Its identifier: ${announced.device ?? 'unknown'}. Pass it to axe or adb.`)
      }
      const existing = db.prepare('select id from preview where ticket = ? and url = ?').get(TICKET, announced.url)
      if (!existing) {
        db.prepare(
          'insert into preview (ticket, url, title, phase, opened_at) values (?, ?, ?, ?, ?)',
        ).run(TICKET, announced.url, title, PHASE, now())
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(now(), TICKET)
      return textResult(
        `L'appareil est à l'écran, en onglet « ${title} ». Identifiant : ${announced.device ?? 'inconnu'}. C'est lui que tu passes à axe ou adb.`,
      )
    }

    case 'release_read': {
      const l = db.prepare('select * from releases where id = ?').get(RELEASE_ID)
      if (!l) return textResult("Cette livraison n'existe pas.", true)
      const tickets = db
        .prepare(
          'select t.* from release_tickets lt join ticket t on t.id = lt.ticket where lt.release_id = ? order by t.number',
        )
        .all(RELEASE_ID)
      const pr = (t) =>
        !t.pr_url
          ? '(pas de PR)'
          : t.pr_state === 'MERGED'
            ? `${t.pr_url} (déjà fusionnée dans main)`
            : `${t.pr_url} (ouverte${t.pr_ci ? `, CI ${t.pr_ci === 'running' ? 'en cours' : t.pr_ci === 'green' ? 'verte' : t.pr_ci === 'red' ? 'rouge' : t.pr_ci}` : ''})`
      // The foundation says how it ships and what must hold.
      const own = (name) => {
        try {
          return readFileSync(join(l.worktree || '', '.jarvis', name), 'utf8').trim()
        } catch {
          return ''
        }
      }
      const howToShip = own('release.md')
      const guardrails = own('guardrails.md')
      return textResult(
        [
          `Livraison ${l.id} du projet ${l.project}, lancée le ${l.created_at.slice(0, 16).replace('T', ' ')}.`,
          '',
          `Tickets (${tickets.length}) :`,
          ...tickets.map((t) => `- ${displayIdOf(t)} · ${t.type} · ${t.title || 'Sans titre'} — PR ${pr(t)}`),
          '',
          `Livraison : ${howToShip || '(non dit — analyse le dépôt et propose .jarvis/release.md avant de rien fusionner)'}`,
          `Garde-fous : ${guardrails || '(non dit)'}`,
        ].join('\n'),
      )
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
      if (state !== 'done' && state !== 'failed') return textResult('Refusé : « state » vaut done ou failed.', true)
      if (!summary) return textResult('Refusé : dis ce qui est parti et ce qui reste, ou pourquoi ça a échoué.', true)
      const r = db
        .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
        .run(state, summary, now(), RELEASE_ID)
      if (r.changes === 0) return textResult('Cette livraison est déjà finie.', true)
      if (state === 'done') {
        const row = db.prepare('select progress from releases where id = ?').get(RELEASE_ID)
        db.prepare('update releases set progress = ? where id = ?').run(JSON.stringify(mergeProgress(row?.progress, { stage: 'done' }, now())), RELEASE_ID)
      }
      return textResult(
        state === 'done'
          ? "Livraison faite. Jarvis range ses tickets et son dossier ; tu peux t'arrêter."
          : "Livraison notée en échec. L'utilisateur décidera de la suite ; tu peux t'arrêter.",
      )
    }

    case 'ticket_state': {
      const state = String(a.state ?? '')
      if (!['working', 'to_test', 'waiting', 'ready'].includes(state))
        return textResult('Refused: state is working, to_test, waiting or ready.', true)
      const note = String(a.note ?? '').trim()
      if (!note) return textResult('Refused: one sentence for the person.', true)
      if (state === 'to_test') {
        // The person tests the latest plan: an attempt to test, with its steps.
        const latest = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(TICKET)
        const steps = latest ? db.prepare('select n, action, expected from demo_step where demo = ? order by n').all(latest.id) : []
        if (steps.length > 0 && latest.state !== 'toTest') {
          const id = db
            .prepare("insert into demo (ticket, attempt, state, priority, queued_at, planned_at, origin) values (?, ?, 'toTest', 0, ?, ?, 'fix')")
            .run(TICKET, latest.attempt + 1, now(), now()).lastInsertRowid
          const ins = db.prepare("insert into demo_step (demo, n, action, expected, status) values (?, ?, ?, ?, 'todo')")
          for (const e of steps) ins.run(id, e.n, e.action, e.expected)
        }
      }
      db.prepare('update ticket set life_state = ?, life_note = ?, life_parts = ?, life_at = ? where id = ?').run(
        state,
        note,
        '',
        now(),
        TICKET,
      )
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
      // In the ticket session: the scenario is written alone, before any demo. It goes into the
      // attempt waiting to be tested, or opens one.
      if (PHASE === 'ticket' && !runningDemo()) {
        const last = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(TICKET)
        if (!last || last.state !== 'toTest')
          db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, origin) values (?, ?, 'toTest', 0, ?, ?)").run(
            TICKET,
            (last?.attempt ?? 0) + 1,
            now(),
            last ? 'fix' : 'code',
          )
      }
      const d = runningDemo() ?? (PHASE === 'ticket' ? db.prepare("select * from demo where ticket = ? and state = 'toTest' order by id desc limit 1").get(TICKET) : null)
      if (!d) return textResult("Aucune démo en cours pour ce ticket : Jarvis ne t'a pas lancée pour ça.", true)
      const steps = Array.isArray(a.steps) ? a.steps : []
      if (steps.length === 0) return textResult('Refused: at least one step.', true)
      const cleanSteps = steps.map((e) => ({ action: String(e?.action ?? '').trim(), expected: String(e?.expected ?? '').trim() }))
      if (cleanSteps.some((e) => !e.action || !e.expected))
        return textResult('Refusé : chaque étape a une action ET un attendu observable.', true)
      const reportedCount = db
        .prepare("select count(*) as n from demo_step where demo = ? and status <> 'todo'")
        .get(d.id).n
      if (reportedCount > 0) return textResult('Refusé : des étapes sont déjà rapportées, le plan ne se réécrit plus.', true)
      db.exec('begin')
      try {
        db.prepare('delete from demo_step where demo = ?').run(d.id)
        // The state is written explicitly: the column's default predates the English rename.
        const ins = db.prepare("insert into demo_step (demo, n, action, expected, status) values (?, ?, ?, ?, 'todo')")
        cleanSteps.forEach((e, i) => ins.run(d.id, i + 1, e.action, e.expected))
        db.prepare('update demo set planned_at = ? where id = ?').run(now(), d.id)
        db.exec('commit')
      } catch (e) {
        db.exec('rollback')
        return textResult(`Le plan n'a pas pu être écrit : ${String(e?.message ?? e)}`, true)
      }
      if (d.state === 'toTest')
        return textResult(`Test plan written, ${cleanSteps.length} steps. Stop here: you don't start the app and you report no step.`)
      return textResult(
        `Plan écrit, ${cleanSteps.length} étapes. Mets l'appareil dans Jarvis (device) ou la page (preview) AVANT de lancer l'app, puis déroule et rapporte chaque étape avec demo_step.`,
      )
    }

    case 'demo_step': {
      const d = runningDemo()
      if (!d) return textResult("Aucune démo en cours pour ce ticket.", true)
      const n = Number(a.n)
      const step = db.prepare('select id from demo_step where demo = ? and n = ?').get(d.id, n)
      if (!step) return textResult(`Refusé : l'étape ${a.n} n'est pas dans le plan. Écris d'abord le plan avec demo_plan.`, true)
      const status = String(a.status ?? '')
      if (!['ok', 'failed', 'blocked'].includes(status)) return textResult('Refusé : « status » vaut ok, failed ou blocked.', true)
      const note = String(a.note ?? '').trim()
      if (status !== 'ok' && !note) return textResult('Refusé : une étape ratée ou bloquée dit ce que tu as vu, ou pourquoi.', true)
      let bytes = null
      let filePath = ''
      if (a.screenshot) {
        const raw = String(a.screenshot)
        filePath = raw.startsWith('/') ? raw : join(FOLDER, 'demo', raw)
        try {
          bytes = readFileSync(filePath)
        } catch {
          return textResult(`Refusé : la capture ${filePath} est introuvable. Prends-la, puis rapporte l'étape.`, true)
        }
        const png = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
        if (!png) return textResult('Refusé : la capture doit être une image PNG.', true)
        if (bytes.length > 15 * 1024 * 1024) return textResult('Refusé : la capture dépasse 15 Mo.', true)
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
      if (PHASE === 'ticket' && remaining.length === 0) {
        // Nobody chains a ticket the session carries: the attempt closes on its outcome here.
        const statuses = db.prepare('select status from demo_step where demo = ?').all(d.id).map((r) => r.status)
        const outcome = statuses.includes('blocked') ? 'blocked' : statuses.includes('failed') ? 'failed' : 'passed'
        db.prepare('update demo set state = ?, ended_at = ? where id = ?').run(outcome, now(), d.id)
      }
      return textResult(
        remaining.length === 0
          ? allOk
            ? "Toutes les étapes sont rapportées : la démo est finie. Arrête-toi maintenant, sans compte rendu ; Jarvis prend la suite."
            : "Toutes les étapes sont rapportées. Dernier geste : demo_summary — pourquoi, en une phrase, et ce que la personne doit faire pour que la prochaine tentative passe. Puis arrête-toi, sans compte rendu."
          : `Étape ${n} rapportée${bytes ? ', capture gardée' : ', sans capture'}. Reste : ${remaining.join(', ')}.`,
      )
    }

    case 'demo_summary': {
      // The latest attempt, even if Jarvis closed it as the session finished its turn.
      const d = runningDemo() ?? db.prepare('select * from demo where ticket = ? order by id desc limit 1').get(TICKET)
      if (!d) return textResult('Aucune démo pour ce ticket.', true)
      const why = String(a.why ?? '').trim()
      if (!why) return textResult('Refusé : dis en une phrase pourquoi la démo bloque ou échoue.', true)
      const todo = (Array.isArray(a.todo) ? a.todo : []).map((x) => String(x).trim()).filter(Boolean)
      db.prepare('update demo set summary = ?, todo = ? where id = ?').run(why, JSON.stringify(todo), d.id)
      return textResult('Résumé gardé. Arrête-toi maintenant ; Jarvis prend la suite.')
    }

    case 'secret_list': {
      const project = PROJECT || ticketProject()
      if (!project) return textResult('Pas de projet pour cette session.', true)
      const links = new Set(db.prepare('select name from secret_link where project = ?').all(project).map((r) => r.name))
      const rows = db
        .prepare("select scope, name from secret where (scope = 'project' and project = ?) or scope = 'studio' order by name")
        .all(project)
        .filter((r) => r.scope === 'project' || links.has(r.name))
      return textResult(
        rows.length === 0
          ? 'Aucun secret pour ce projet. secret_request pour en demander un.'
          : `Dans ton environnement : ${rows.map((r) => `$${r.name}`).join(', ')}. Utilise-les par $NOM dans une commande ; ne les affiche jamais.`,
      )
    }

    case 'secret_request': {
      const project = PROJECT || ticketProject()
      if (!project) return textResult('Pas de projet pour cette session.', true)
      const name = String(a.name ?? '').trim()
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name)) return textResult('Refusé : un nom en MAJUSCULES_ET_SOULIGNÉS (TEST_PASSWORD).', true)
      const id = db
        .prepare('insert into secret_request (project, folder, session, name, why, created_at) values (?, ?, ?, ?, ?, ?)')
        .run(project, TICKET, SESSION, name, String(a.why ?? '').trim(), now()).lastInsertRowid
      // Wait for the person, like `ask`: the screen shows a card, the value goes to the store.
      const deadline = Date.now() + 55 * 60_000
      while (Date.now() < deadline) {
        const r = db.prepare('select answer from secret_request where id = ? and answered_at is not null').get(id)
        if (r) {
          if (r.answer === 'refused') return textResult(`La personne n'a pas donné ${name}. Fais sans, ou dis-le dans ton verdict.`)
          const file = join(FOLDER, 'secrets.env')
          return textResult(
            `${name} est dans la réserve du projet. Les prochaines sessions l'auront dans leur environnement. ` +
              `Pour une commande qui en a besoin maintenant : set -a; . '${file}'; set +a; <ta commande avec $${name}> (ce fichier ne se lit pas, il s'utilise ; il disparaît avec ta session). ` +
              "N'affiche jamais la valeur, ne l'écris dans aucun fichier, ne la commite pas.",
          )
        }
        await new Promise((res) => setTimeout(res, 1000))
      }
      return textResult(`Pas de réponse pour ${name} : fais sans, ou redemande plus tard.`, true)
    }

    case 'ticket_start': {
      const t = projectTicket(a.ticket)
      if (!t) return textResult(`No ticket ${a.ticket} on this project's board.`, true)
      if (t.id === TICKET) return textResult('That is the ticket this session carries.', true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        t.id, SESSION, 'start', 'requested', `depuis la session ${PHASE}`, now(),
      )
      return textResult(`${displayIdOf(t)} starts: its session opens in Jarvis. Give the person its link, alone on its line: [${displayIdOf(t)} · ${t.title}](jarvis://ticket/${t.id})`)
    }

    case 'ticket_pr': {
      const url = String(a.url ?? '').trim()
      const m = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/(\d+)/.exec(url)
      if (!m) return textResult('Refused: a GitHub PR link, https://github.com/<owner>/<repo>/pull/<n>.', true)
      const t = a.ticket ? projectTicket(a.ticket) : ATTACHED_TICKET ? db.prepare('select * from ticket where id = ?').get(TICKET) : null
      if (!t) return textResult(a.ticket ? `No ticket ${a.ticket} on this project's board.` : 'Name the ticket: this session carries none.', true)
      db.prepare("update ticket set pr = ?, pr_url = ?, pr_state = 'OPEN', updated_at = ? where id = ?").run(Number(m[1]), url, now(), t.id)
      return textResult(`PR #${m[1]} is linked to ${displayIdOf(t)}: the board follows its state.`)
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
      return textResult("L'écran de mise en place s'ouvre dans Jarvis. Dis-le à la personne en une phrase, et n'écris rien toi-même.")
    }

    case 'board_read': {
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      const LIFE = { working: 'en cours', to_test: 'à tester', waiting: 't’attend', ready: 'prêt pour la PR' }
      const stateOf = (t) =>
        t.pr_state === 'MERGED' ? 'dans main' : LIFE[t.life_state] ?? (t.phase === 'raw' ? 'à mettre au propre' : 'à faire')
      const wanted = String(a.ticket ?? '').trim()
      if (!wanted) {
        const rows = db
          .prepare('select * from ticket where project = ? order by coalesce(number, 0) desc, updated_at desc')
          .all(home)
        if (rows.length === 0) return textResult('The board has no ticket for this project.')
        return textResult(
          rows
            .map((t) => `${displayIdOf(t)} · ${t.type} · ${stateOf(t)}${t.pr_state ? ` · PR ${t.pr_state.toLowerCase()}` : ''} — ${t.title || '(sans titre)'}`)
            .join('\n'),
        )
      }
      const n = Number(/(\d+)\s*$/.exec(wanted)?.[1] ?? NaN)
      const t = db.prepare('select * from ticket where project = ? and number = ?').get(home, n)
      if (!t) return textResult(`No ticket ${wanted} on this project's board.`, true)
      const plan = t.plan?.trim() ? `\n\n# Plan\n\n${t.plan.trim()}` : ''
      const life = t.life_note ? `\n\n# Last declared by its session (${stateOf(t)})\n\n${t.life_note}` : ''
      return textResult(`${displayIdOf(t)} · ${t.type} · ${stateOf(t)}${t.pr_url ? ` · PR ${t.pr_url}` : ''}\n\n${t.body || '(empty)'}${plan}${life}`)
    }

    case 'ticket_create': {
      // In the session's project: a discussion's, a ticket's, a release's.
      const home = PROJECT || ticketProject()
      if (!home) return textResult('No project for this session.', true)
      const body = String(a.body ?? '').trim()
      const title = titleOf(body)
      if (!title) return textResult('Refusé : le corps doit commencer par « # titre ».', true)
      const type = a.type === 'bug' ? 'bug' : 'feature'
      const project = db.prepare('select slug from project where path = ?').get(home)
      if (!project) return textResult(`Projet inconnu de Jarvis : ${home}.`, true)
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
      db.prepare(
        `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, number, body)
         values (?, ?, ?, ?, ?, 'ready', ?, ?, (select coalesce(max(number), 0) + 1 from ticket where project = ?), ?)`,
      ).run(id, home, project.slug, type, title, at, at, home, fullBody)
      if (a.start === true)
        db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
          id, SESSION, 'start', 'requested', PHASE === 'ticket' ? `depuis le ticket ${TICKET}` : `depuis la session ${PHASE}`, at,
        )
      const row = db.prepare('select * from ticket where id = ?').get(id)
      // The link opens the ticket's page in Jarvis, from the terminal: a click on it.
      return textResult(
        `Ticket ${displayIdOf(row)} créé sur le board${a.start === true ? ', et son parcours démarre' : ', en À faire'} : « ${title} ».\n` +
          `Donne-le à la personne en lien Markdown, seul sur sa ligne (un clic ouvre le ticket dans Jarvis) : [${displayIdOf(row)} · ${title}](jarvis://ticket/${id})` +
          (shown.length ? `\n${shown.length} image(s) attached.` : '') +
          (refused.length ? `\nNot attached (not an image, or not found): ${refused.join(', ')}` : ''),
      )
    }

    case 'phase_done': {
      if (PHASE !== 'cleanup') return textResult('Outil réservé à la mise au propre.', true)
      /* Only the cleanup ends here: the ticket session declares its state with ticket_state.
         An empty ticket isn't cleaned up, and we say so: a silent refusal let
         the agent believe it was done. */
      const t = readTicket()
      if (String(t?.body ?? '').trim() === '') {
        return textResult('Refusé : le ticket est vide — écris-le avec ticket_write.', true)
      }
      db.prepare("update ticket set phase = 'ready', updated_at = ? where id = ? and phase = 'raw'").run(
        now(),
        TICKET,
      )
      return textResult("Le ticket est au propre. Ton travail est fini : n'écris plus rien sur ce ticket.")
    }

    default:
      return { content: [{ type: 'text', text: `Outil inconnu : ${name}` }], isError: true }
  }
})

await server.connect(new StdioServerTransport())
