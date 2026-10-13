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
/** A route step's possible verdicts (chain.yaml), passed by Jarvis. Empty: not a route step. */
const VERDICTS = arg('verdicts').split(',').filter(Boolean)
/** The ticket session (decision 021): every step's verdicts, `{ plan: [...], ... }`. Empty otherwise. */
const STEP_VERDICTS = (() => {
  try {
    return JSON.parse(arg('steps') || '{}')
  } catch {
    return {}
  }
})()
const ALL_VERDICTS = [...new Set([...VERDICTS, ...Object.values(STEP_VERDICTS).flat()])]
/** The step Jarvis last handed the ticket session: its « started » row, or null. */
const currentStep = () =>
  db.prepare("select id, step from verdict where ticket = ? and verdict = 'started' order by id desc limit 1").get(TICKET) ?? null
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

/** What was added to the ticket along the way, back when the atelier had phases. */
const amendments = () =>
  db
    .prepare("select phase, text, written_at from amendment where ticket = ? and target = 'ticket' order by id")
    .all(TICKET)

/** The ticket as it reads: its body, then what was added along the way. */
function renderTicket() {
  const t = readTicket()
  if (!t) return "Ce ticket n'existe pas."
  /* The plan lives apart from the request (its own tab), but whoever reads the
     ticket reads both: the request first, then the plan. */
  const body = t.plan?.trim() ? `${t.body || ''}\n\n# Plan\n\n${t.plan.trim()}\n` : t.body
  const added = amendments()
  if (added.length === 0) return body || ''
  const addedLines = added
    .map((a) => `- **${a.phase}**, ${a.written_at.slice(0, 16).replace('T', ' ')} — ${a.text}`)
    .join('\n')
  return `${body || ''}\n\n## Découvert en route\n\n${addedLines}\n`
}

/** The ticket's project: its path on disk, which names its sheet. */
/** A release session carries "release-<n>" in place of a ticket. */
const RELEASE_ID = PHASE === 'release' ? Number(TICKET.replace(/^release-/, '')) || 0 : 0

const ticketProject = () =>
  RELEASE_ID
    ? (db.prepare('select project from releases where id = ?').get(RELEASE_ID)?.project ?? '')
    : (db.prepare('select project from ticket where id = ?').get(TICKET)?.project ?? '')

/** "BAS-12": same derivation as shared/format.ts (shortId). */
const displayIdOf = (t) => {
  if (!t.number) return t.id
  const name = db.prepare('select name from project where path = ?').get(t.project)?.name ?? t.project.split('/').pop() ?? ''
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean)
  const raw = words.length === 0 ? 'TCK' : words.length >= 3 ? words.slice(0, 3).map((m) => m[0]).join('') : words.join('')
  return `${raw.slice(0, 3).toUpperCase()}-${t.number}`
}

/** Same rule as shared/demo.ts (hasPlainSecret): the sheet says WHERE, never what. */
const containsSecret = (t) => {
  const re = /\b(?:mot de passe|password|passwd|pwd|token|jeton|secret|api[_ -]?key|clé d'api)\b\s*(?:est|is|=|:)\s*["'`]?([^\s"'`]{6,})/gi
  for (const m of t.matchAll(re)) if (!/^[A-Z0-9_]+$/.test(m[1])) return true
  return false
}

/** A sheet change goes into its history, in this session's name. */
const recordSheetChange = (project, field, before, after, reason) =>
  db
    .prepare(
      `insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(project, field, before, after, PHASE, TICKET, reason, now())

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

/**
 * The sheet's parts, all free text (ticket 13). Same list and names as
 * shared/demo.ts (SHEET_PARTS, PART_LABELS).
 */
const SHEET_PARTS = ['launch', 'view', 'sign_in', 'verify', 'guardrails', 'release_process']
const PART_LABELS = {
  launch: 'Lancer',
  view: 'Voir',
  sign_in: 'Entrer',
  verify: 'Vérifier',
  guardrails: 'Garde-fous',
  release_process: 'Livraison',
}

/**
 * « Voir » as a sentence, for an old call that still sends the fixed values.
 * Same rule as shared/demo.ts (viewAsSentence): a list or a known value
 * becomes « Simulateur iOS et navigateur », free text is kept as written.
 */
const VIEWER_WORDS = {
  'ios-simulator': 'simulateur iOS',
  'android-emulator': 'émulateur Android',
  browser: 'navigateur',
  terminal: 'terminal',
  none: 'aucun',
}
const viewAsSentence = (raw) => {
  let items = null
  if (Array.isArray(raw)) items = raw
  else if (typeof raw === 'string') {
    const s = raw.trim()
    if (s.startsWith('[')) {
      try {
        const parsed = JSON.parse(s)
        if (Array.isArray(parsed)) items = parsed
      } catch {
        /* not a list: free text */
      }
    } else if (s && s.split(',').every((x) => x.trim() in VIEWER_WORDS)) items = s.split(',')
    if (items === null) return s
  } else return ''
  const words = [...new Set(items.map((x) => String(x).trim()))].map((x) => VIEWER_WORDS[x] ?? x).filter(Boolean)
  if (words.length === 0) return ''
  const sentence = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/** « Lancer » with an old call's « url » in it. Same rule as shared/demo.ts (withAddress). */
const withAddress = (launch, url) => {
  const u = url.trim()
  const l = launch.trim()
  if (!u || l.includes(u)) return l
  return l ? `${l}\n\nAdresse : ${u}` : `Adresse : ${u}`
}

const projectSheet = () => {
  const p = ticketProject()
  return p ? (db.prepare('select * from project_sheet where project = ?').get(p) ?? null) : null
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
 * Only two rules, and they're enough: a title, and sections. A ticket you
 * can't skim forces you to reread everything to find "when does it happen".
 */
const SECTION_TITLES = [
  'Le besoin',
  'Le symptôme',
  'Quand ça arrive',
  "Quand c'est réglé",
  "Ce qui a été dit d'autre",
  'Pièces jointes',
]

/** The curly and the straight apostrophe are equivalent: the AI writes either. */
const normalizeApostrophes = (t) => t.replace(/’/g, "'")

function whatIsMissing(body) {
  const lines = body.split('\n')
  const title = (lines[0] ?? '').trim()
  if (!title.startsWith('# ') || title.length < 4) {
    return "la première ligne doit être le titre, au format « # mon titre »."
  }
  const sections = lines.filter((l) => /^##\s+\S/.test(l))
  if (sections.length === 0) {
    return (
      'le ticket n’a aucune section. Range le texte sous des titres de niveau 2, ' +
      `pris dans cette liste et dans cet ordre : ${SECTION_TITLES.map((t) => `« ## ${t} »`).join(', ')}. ` +
      'Prends ceux qui ont vraiment quelque chose dessous et saute les autres — deux suffisent souvent.'
    )
  }
  const unknownSections = sections
    .map((l) => l.replace(/^##\s+/, '').trim())
    .filter((t) => !SECTION_TITLES.includes(normalizeApostrophes(t)))
  if (unknownSections.length > 0) {
    return (
      `section${unknownSections.length > 1 ? 's' : ''} inconnue${unknownSections.length > 1 ? 's' : ''} : ` +
      `${unknownSections.map((t) => `« ${t} »`).join(', ')}. ` +
      `Les titres possibles sont : ${SECTION_TITLES.map((t) => `« ${t} »`).join(', ')}.`
    )
  }
  return null
}

/**
 * The ticket's attachments, with their PATH ON DISK.
 *
 * The ticket cites them as "atelier://image/…", an address the interface can
 * display and no agent can open. Without this list, a screenshot became
 * invisible after the cleanup: the cleanup read it, the workflow no longer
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

const TOOLS = [
  {
    name: 'ask',
    description:
      "Poser une ou plusieurs questions à l'utilisateur et ATTENDRE ses réponses. Elles s'affichent dans son interface, pas dans le terminal. Donne toujours ta recommandation en PREMIÈRE option, avec son coût dans la description. RÈGLE DE FORME, elle compte autant que le fond : « question » ne contient QUE la question, une phrase interrogative. Tout ce qu'il faut savoir pour trancher va dans « context », en Markdown, avec des listes et des sauts de ligne. Un paragraphe de quinze lignes où la question est noyée à la fin ne se lit pas, et on répond mal à ce qu'on n'a pas lu.",
    inputSchema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              header: { type: 'string', description: 'deux ou trois mots : de quoi il s\'agit' },
              question: {
                type: 'string',
                description:
                  "LA QUESTION SEULE : une phrase interrogative, 20 mots au plus. Pas d'exposé, pas d'énumération, pas de proposition détaillée — tout ça va dans « context ».",
              },
              context: {
                type: 'string',
                description:
                  "Facultatif, en Markdown : ce qu'il faut savoir pour trancher. Une liste à puces plutôt qu'un paragraphe, un extrait de code en bloc clôturé, un tableau si on compare. C'est ici que va la découpe proposée, l'état des lieux, les contraintes.",
              },
              multiSelect: { type: 'boolean' },
              options: {
                type: 'array',
                minItems: 2,
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    description: {
                      type: 'string',
                      description: 'pourquoi, et « Coût : » ce que ça coûte si on la suit',
                    },
                  },
                  required: ['label'],
                },
              },
            },
            required: ['header', 'question', 'options'],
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
      "Ouvrir, dans Jarvis, l'écran de mise en place de ce projet (le skill setup y écrit la fondation avec la personne, sur sa branche). À appeler quand la personne demande une mise en place, une fondation, ou de « réécrire » une pièce de .jarvis/ : la discussion ne l'écrit jamais elle-même.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ticket_create',
    description:
      "Créer un ticket sur le board de Jarvis, depuis la discussion : déjà accepté (la personne l'a demandé). Le corps commence par « # titre ». start: true lance son parcours tout de suite (« et lance-le »). Une fois par ticket ; plusieurs sujets, plusieurs appels.",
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
    name: 'verdict',
    description:
      PHASE === 'ticket'
        ? `Rendre le verdict de l'étape en cours, quand elle est finie et écrite dans le ticket. Jarvis le lit et t'envoie l'étape suivante, ou fait attendre la personne. Les verdicts de chaque étape : ${Object.entries(STEP_VERDICTS).map(([s, v]) => `${s} (${v.join(', ')})`).join(' ; ')}.`
        : "Rendre le verdict de ton étape, une seule fois, quand tout est écrit dans le ticket (ticket_write). Jarvis le lit et lance l'étape suivante dans une session neuve, ou fait attendre la personne. Après le verdict, ton travail est fini : n'écris plus rien.",
    inputSchema: {
      type: 'object',
      properties: {
        verdict: {
          type: 'string',
          ...(ALL_VERDICTS.length ? { enum: ALL_VERDICTS } : {}),
          description: 'le verdict, tel que ton étape le définit',
        },
        note: {
          type: 'string',
          description: "une ligne : la raison, ou la question qui fait attendre la personne",
        },
      },
      required: ['verdict'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_state',
    description:
      "Say where the ticket you carry stands (jarvis:ticket skill). Jarvis shows it as is on the board: nothing else computes it. working: you are at it; to_test: the hand-off is written, the person tests (give the parts to launch); waiting: you can't go on without the person (say the exact gesture); ready: everything worked, the person can open the PR. Call it on every change, and always before you stop.",
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'string', enum: ['working', 'to_test', 'waiting', 'ready'] },
        note: { type: 'string', description: "one sentence for the person, in the ticket's language: where you are, or what you need from them" },
        parts: {
          type: 'array',
          items: { type: 'string' },
          description: 'for to_test: the parts of .jarvis/jarvis.yaml the ticket touches, to launch for testing (app, bo…)',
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
      "Lire le ticket : son type (bug ou feature) en première ligne, son corps tel qu'il a été validé, ce qui a été découvert en route, et le CHEMIN SUR LE DISQUE de ses pièces jointes — que tu ouvres avec Read, parce qu'une capture fait partie de la demande. À faire avant toute autre chose.",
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
      },
      required: ['body'],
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
    name: 'workflow_read',
    description:
      "Lire ce que le workflow a écrit pour ce ticket, tel que Jarvis l'a gardé : la spec, le plan, le journal (avec ses décisions « Ruling: ») et les rapports de tâches, dernière version de chacun. C'est ce qui dit ce qui a été fait, et ce qui a été décidé sans l'utilisateur.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'project_sheet_read',
    description:
      "Lire la fiche du projet, en parties de texte libre : Lancer (launch), Voir (view), Entrer (sign_in), Vérifier (verify), Garde-fous (guardrails, ce qu'aucun agent ne fait), Livraison (release_process, comment il part en prod), et si elle a été essayée. Avec « part », une seule partie. Dit aussi quand elle manque.",
    inputSchema: {
      type: 'object',
      properties: {
        part: {
          type: 'string',
          enum: SHEET_PARTS,
          description: 'facultatif : la seule partie à lire ; sans, la fiche entière',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'project_sheet_write',
    description:
      "Enregistrer la fiche du projet, ENTIÈRE, une fois ESSAYÉE : tu as lancé l'app comme elle le dit, tu y es entré, tu as pris une capture. Aucun secret : elle dit où le trouver (« .env.local, TEST_PASSWORD »), un secret écrit en clair est refusé. Chaque partie est un texte libre, un paragraphe par sous-projet s'il y en a plusieurs ; laisse vide ce qui ne s'applique pas.",
    inputSchema: {
      type: 'object',
      properties: {
        launch: {
          type: 'string',
          description: "Lancer : comment lancer l'app — commande, appareil, environnement, et l'adresse locale à ouvrir s'il y en a une",
        },
        view: {
          anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
          description:
            "Voir : où l'on voit le résultat, en texte (« l'app sur le simulateur iOS, le back-office dans le navigateur »). Tu ouvres toi-même le simulateur (device) ou la page (preview)",
        },
        url: { type: 'string', description: "ancien champ : une adresse donnée ici rejoint « Lancer »" },
        sign_in: { type: 'string', description: 'Entrer : comment y entrer — le compte de test, et où trouver son secret' },
        verify: { type: 'string', description: "Vérifier : comment vérifier que rien n'est cassé — les commandes de tests" },
        guardrails: {
          type: 'string',
          description:
            'Garde-fous : ce qu’aucun agent ne fait, même celui qui livre — rien qui puisse causer des soucis en prod ; ce qu’un seul agent a le droit de faire, écrit avec son nom (« la version : seule la livraison la change »)',
        },
        release_process: {
          type: 'string',
          description:
            'Livraison, facultatif : comment ce projet part en prod. Absent, ce qui est écrit est gardé tel quel.',
        },
        trial: {
          type: 'string',
          description: "ce que tu as essayé et vu avant d'enregistrer : « lancée sur iPhone 16, connectée avec le compte de test, capture de l'accueil »",
        },
      },
      required: ['launch', 'trial'],
      additionalProperties: false,
    },
  },
  {
    name: 'project_sheet_propose',
    description:
      "Proposer de réécrire UNE partie de la fiche du projet, qui existe déjà. Tu ne la modifies jamais toi-même : une carte s'affiche chez l'utilisateur avec l'avant, l'après, ton pourquoi et ta preuve, et tu ATTENDS sa réponse — Accepter, Refuser, ou son propre texte. Propose quand ce que dit la fiche n'a pas marché et que tu as trouvé ce qui marche, ou qu'un piège daté (« au 2026-10-10 : … ») n'existe plus. Aucun secret : la fiche dit où le trouver.",
    inputSchema: {
      type: 'object',
      properties: {
        field: {
          type: 'string',
          enum: SHEET_PARTS,
          description:
            'la partie à réécrire : launch (Lancer), view (Voir), sign_in (Entrer), verify (Vérifier), guardrails (Garde-fous), release_process (Livraison)',
        },
        value: {
          type: 'string',
          description: 'le texte ENTIER de la partie après modification, en texte libre',
        },
        reason: { type: 'string', description: "ce qui n'a pas marché, ou ce qui a changé, en une ou deux phrases" },
        evidence: { type: 'string', description: "facultatif : ce que tu as essayé et vu avec la nouvelle valeur" },
      },
      required: ['field', 'value', 'reason'],
      additionalProperties: false,
    },
  },
  {
    name: 'release_read',
    description:
      "Lire TA livraison : le projet, les tickets cochés et leur PR (ouverte ou déjà fusionnée, l'état de la CI ; la ligne Rétrocompatibilité est dans le corps de chaque PR, que tu lis avec `gh pr view`), puis la fiche du projet — sa partie Livraison, qui dit comment ce projet part en prod, et ses garde-fous.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'release_finish',
    description:
      "Déclarer la livraison finie : `done` quand la partie Livraison dit que c'est fini (chez une app : souvent sur TestFlight et la piste interne), `failed` quand tu ne peux pas aller au bout. Dans « summary », ce qui est parti et ce qui reste à faire à la main. Une fois, à la fin.",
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
    name: 'demo_plan',
    description:
      "Écrire le plan de vérification de la démo : 3 à 6 étapes tirées du TICKET, chacune un geste du client et ce qu'il doit voir à l'écran. Avant de toucher à l'app. Se réécrit tant qu'aucune étape n'est rapportée.",
    inputSchema: {
      type: 'object',
      properties: {
        steps: {
          type: 'array',
          minItems: 3,
          maxItems: 6,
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
      "Rapporter une étape du plan, dès qu'elle est faite. `ok` : l'attendu est à l'écran. `failed` : autre chose est à l'écran — la note dit quoi et comment le reproduire. `blocked` : impossible de vérifier (l'app ne se lance pas, la fiche ne dit pas comment entrer, l'appareil ne démarre pas) — la note dit pourquoi. Une capture par étape : le chemin d'un PNG.",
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
      "Dire que le ticket est au propre : il devient prêt pour le workflow, et ta session est finie. N'appelle cet outil qu'une fois le ticket écrit avec ticket_write — il refuse un ticket vide, en disant pourquoi.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  // ── Creating a project (ticket 15): each decision written, with its why ──
  {
    name: 'creation_read',
    description:
      "Lire le projet tel qu'il est écrit : chaque décision, sa valeur, son pourquoi, et son état — « proposée » (par toi) ou « retenue » (l'utilisateur l'a corrigée ou confirmée : tu ne la changes plus sans lui demander).",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'creation_project_set',
    description:
      "Écrire une décision sur le projet lui-même, avec son pourquoi en une phrase. « name » : court, en minuscules, avec des tirets (fitcoach) ; le dossier et le dépôt le prennent. « location » : le dossier où il sera créé, chemin absolu ou en ~/. « org » : l'organisation GitHub du dépôt (Les-Ignobles par défaut, celle du client si l'utilisateur le dit). « visibility » : private (par défaut) ou public. « workflow » : le workflow proposé par défaut.",
    inputSchema: {
      type: 'object',
      properties: {
        field: { type: 'string', enum: ['name', 'location', 'org', 'visibility', 'workflow'] },
        value: { type: 'string' },
        why: { type: 'string', description: "pourquoi, en une phrase : c'est ce que l'utilisateur lit à l'écran" },
        confirmed: {
          type: 'boolean',
          description: "seulement pour changer une décision RETENUE, après que l'utilisateur l'a accepté par ask",
        },
      },
      required: ['field', 'value', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_part_set',
    description:
      "Poser ou modifier une PARTIE du projet (une landing, une app mobile, un backend…) : son libellé, son dossier, son pourquoi ; et, quand tu les proposes, sa stack et son architecture, chacune avec son pourquoi. Une partie nouvelle demande label, folder et why ; ensuite, ne passe que ce qui change. Le dossier est relatif à la racine : apps/mobile, services/payments, backend/firebase, ou « . » pour un projet d'une seule partie. La stack porte le nom du catalogue quand il y est : Flutter, Next.js, Nuxt, Expo, React Native, NestJS, AdonisJS, Node.js, Supabase, Firebase, Laravel, Python. L'architecture : une architecture reconnue dite en une phrase, ou « À concevoir ».",
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'court, en minuscules, avec des tirets : mobile, landing, payments' },
        label: { type: 'string', description: 'son nom pour l’utilisateur : « App mobile »' },
        folder: { type: 'string' },
        why: { type: 'string', description: 'pourquoi cette partie existe, en une phrase' },
        kept: {
          type: 'boolean',
          description: "projet IMPORTÉ seulement : garder (true) ou écarter (false) un sous-projet détecté — un outil, un exemple, une maquette abandonnée",
        },
        stack: {
          type: 'object',
          properties: { value: { type: 'string' }, why: { type: 'string' } },
          required: ['value', 'why'],
          additionalProperties: false,
        },
        architecture: {
          type: 'object',
          properties: { value: { type: 'string' }, why: { type: 'string' } },
          required: ['value', 'why'],
          additionalProperties: false,
        },
        confirmed: {
          type: 'boolean',
          description: "seulement pour changer une décision RETENUE, après que l'utilisateur l'a accepté par ask",
        },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_part_remove',
    description:
      "Retirer une partie, avec sa stack et son architecture : quand l'utilisateur change d'avis ou qu'une autre partie la remplace. Dis pourquoi.",
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        why: { type: 'string' },
        confirmed: { type: 'boolean', description: "seulement si la partie porte une décision RETENUE, après accord par ask" },
      },
      required: ['id', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_choice_set',
    description:
      "Écrire un CHOIX STRUCTURANT : un choix qui compte pour toute la suite (« Micro-services » → « pour le backend », « Stripe » → « paiement sur la landing »), avec son pourquoi. Une dizaine au plus. `remove: true` le retire.",
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'court, en minuscules, avec des tirets' },
        title: { type: 'string', description: 'le choix en deux ou trois mots' },
        value: { type: 'string', description: 'ce qui est choisi, en quelques mots' },
        why: { type: 'string' },
        remove: { type: 'boolean' },
        confirmed: { type: 'boolean', description: "seulement pour changer un choix RETENU, après accord par ask" },
      },
      required: ['id', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_mcp_set',
    description:
      "Proposer un SERVEUR MCP qui sert CE projet (sa stack, ses dépendances, les services dont il parle), avec son usage pour les agents en une phrase. Un serveur du catalogue de Jarvis (supabase, firebase, figma, posthog…) reprend sa configuration officielle et ses variables : donne seulement son nom (l'id du catalogue) et son usage. Un serveur hors catalogue demande sa configuration (`config`, telle qu'elle ira dans .mcp.json) et sa source (la page officielle). Un jeton n'est JAMAIS une valeur : toujours `${NOM_DE_VARIABLE}` dans la configuration, et le nom dans `vars`. Rien « au cas où ». `remove: true` le retire.",
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: "le nom du serveur, en minuscules : l'id du catalogue quand il y est" },
        usage: { type: 'string', description: 'à quoi il servira aux agents, en une phrase' },
        vars: {
          type: 'array',
          items: { type: 'string' },
          description: 'les variables d’environnement de ses jetons (STRIPE_SECRET_KEY) ; jamais leur valeur',
        },
        config: { type: 'object', description: 'hors catalogue : { "type": "http", "url": … } ou { "command": …, "args": [ … ] }' },
        source: { type: 'string', description: 'hors catalogue : la page officielle de cette configuration' },
        remove: { type: 'boolean' },
        confirmed: { type: 'boolean', description: "seulement pour retirer un serveur RETENU, après accord par ask" },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_figma_set',
    description:
      "Rattacher au projet un fichier ou un dossier FIGMA (un lien figma.com collé par l'utilisateur), avec son nom et son pourquoi : il deviendra un fichier Figma du projet dans Jarvis. S'il n'y a pas de maquette, note-le avec `none: true` : elles pourront venir plus tard. `remove: true` retire un lien.",
    inputSchema: {
      type: 'object',
      properties: {
        link: { type: 'string', description: 'le lien figma.com/design/…, /file/…, ou un dossier /files/…/project/…' },
        name: { type: 'string', description: 'facultatif : son nom, tiré du lien sinon' },
        why: { type: 'string', description: 'ce que ce fichier contient pour le projet, en une phrase' },
        account: {
          type: 'string',
          description: "le compte Figma d'où vient ce lien (son nom dans Jarvis) ; deviné s'il n'y en a qu'un, à demander s'il y en a plusieurs",
        },
        none: { type: 'boolean', description: "pas de maquette pour l'instant" },
        remove: { type: 'boolean' },
        confirmed: { type: 'boolean', description: "seulement pour changer un lien RETENU, après accord par ask" },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'creation_sheet_propose',
    description:
      "Proposer UNE partie de la FICHE du projet, celle qui dit aux agents comment travailler dessus : « launch » (Lancer : la commande, l'appareil, l'environnement, l'adresse locale), « view » (Voir : où l'on voit le résultat), « sign_in » (Entrer : le compte de test, et où trouver son secret), « verify » (Vérifier : les commandes de tests), « guardrails » (Garde-fous : ce qu'aucun agent ne fait), « release_process » (Livraison : comment il part en prod). Texte libre, un paragraphe par sous-projet s'il y en a plusieurs ; tiré du dépôt (README, package.json, CI, scripts). Elle s'affiche à l'écran : l'utilisateur l'accepte ou la corrige, rien n'entre dans la fiche sans son accord. Si le projet a déjà une fiche (creation_read la montre), ne propose que ce qui change, le texte ENTIER de la partie. Aucun secret : la fiche dit où le trouver.",
    inputSchema: {
      type: 'object',
      properties: {
        part: { type: 'string', enum: SHEET_PARTS },
        text: { type: 'string', description: 'le texte entier de la partie' },
        why: { type: 'string', description: "d'où tu le tiens, ou ce qui change, en une phrase : c'est ce que l'utilisateur lit à côté" },
      },
      required: ['part', 'text', 'why'],
      additionalProperties: false,
    },
  },
  {
    name: 'creation_manifest_set',
    description:
      "Écrire une partie du MANIFESTE du projet, en Markdown court : « product » (à quoi sert le projet, pour qui, ce qu'il sait faire à grands traits), « tech » (stacks, librairies, commandes), « structure » (les parties, l'architecture de chacune, les conventions), « choices » (une ligne par choix structurant, avec son pourquoi). L'état présent, pas l'histoire : chaque ligne doit servir aux agents qui le liront à chaque session.",
    inputSchema: {
      type: 'object',
      properties: {
        part: { type: 'string', enum: ['product', 'tech', 'structure', 'choices'] },
        text: { type: 'string' },
        why: { type: 'string', description: 'facultatif : ce qui a changé, en une phrase' },
        confirmed: { type: 'boolean', description: "seulement pour réécrire une partie RETENUE, après accord par ask" },
      },
      required: ['part', 'text'],
      additionalProperties: false,
    },
  },
]

// ── Creating a project (ticket 15) ──────────────────────────────────────────
//
// The session writes the project draft decision by decision; the screen reads
// it. Same keys and rules as shared/creation.ts, repeated here because this
// server runs as plain Node. A decision the user KEPT (corrected or confirmed
// on screen) is never rewritten silently: the refusal sends the session to ask.

/** A creation session carries "creation-<n>" in place of a ticket. */
const CREATION_ID = PHASE === 'creation' ? Number(TICKET.replace(/^creation-/, '')) || 0 : 0
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const FOLDER_PATTERN = /^(?:\.|[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*)$/
const ORG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]*$/
const SERVER_PATTERN = /^[a-z0-9][a-z0-9._-]*$/
const PROJECT_FIELD_WORDS = {
  name: 'le nom',
  location: "l'emplacement",
  org: "l'organisation du dépôt",
  visibility: 'la visibilité du dépôt',
  workflow: 'le workflow',
}
const MANIFEST_WORDS = { product: 'Produit', tech: 'Technique', structure: 'Structure', choices: 'Choix structurants' }

const creationIsOpen = () => db.prepare('select state from creation where id = ?').get(CREATION_ID)?.state === 'open'

/**
 * An imported project (ticket 17): its folder, or '' for a creation. It is
 * described as it is: no part is created, none moves, nor does the project.
 */
const importedProject = () => {
  try {
    const c = db.prepare('select mode, project from creation where id = ?').get(CREATION_ID)
    return c?.mode === 'import' ? c.project || '' : null
  } catch {
    return null
  }
}
const AS_IT_IS =
  "en import, tu décris le projet tel qu'il est : les sous-projets sont ceux que Jarvis a détectés (creation_read). Tu peux garder ou écarter l'un d'eux (kept), dire son rôle (why), son libellé, sa stack et son architecture ; jamais en créer un ni le déplacer. Si la détection en a manqué un, dis-le à l'utilisateur : il le coche dans l'arbre."
const partData = (r) => {
  try {
    return JSON.parse(r?.data || '{}') ?? {}
  } catch {
    return {}
  }
}
/** The project's sheet as it is in Jarvis, for an imported project; null otherwise. */
const currentSheet = () => {
  const p = importedProject()
  return p ? (db.prepare('select * from project_sheet where project = ?').get(p) ?? null) : null
}
const decisionAt = (key) => db.prepare('select * from creation_decision where creation = ? and key = ?').get(CREATION_ID, key) ?? null
const refused = (why) => textResult(`Refusé : ${why}`, true)
const WHY_MISSING = "dis pourquoi, en une phrase (« why ») : c'est ce que l'utilisateur lit à l'écran, à côté de la valeur."
const CLOSED = "ce brouillon de projet est fermé (abandonné, ou déjà créé). Arrête-toi."

/** Why a value doesn't fit its decision; null when it does. Same rules as shared/creation.ts (invalidValue). */
function invalidCreationValue(key, value) {
  if (value === '') return 'la valeur est vide.'
  if (key === 'project.name' && !ID_PATTERN.test(value)) return 'le nom est court, en minuscules, avec des tirets (fitcoach, coach-pro).'
  if (key === 'project.org' && !ORG_PATTERN.test(value)) return "l'organisation est un nom GitHub, sans espace (Les-Ignobles)."
  if (key === 'project.location' && !/^(?:\/|~\/)/.test(value)) return "l'emplacement est un chemin absolu, ou qui commence par ~/."
  if (key === 'project.visibility' && value !== 'private' && value !== 'public') return 'la visibilité vaut private ou public.'
  if (/^part\.[^.]+$/.test(key) && !FOLDER_PATTERN.test(value))
    return 'le dossier est un chemin relatif dans le projet (apps/mobile, services/api), ou « . » pour la racine.'
  return null
}

// ── The MCP servers and the Figma files of the project ──

const VAR_PATTERN = /^[A-Z][A-Z0-9_]*$/

/**
 * Jarvis's MCP catalogue (shared/mcp.ts), written next to the session's
 * questions by Jarvis when it starts the session: this server can't import it.
 */
const catalogue = () => {
  try {
    const l = JSON.parse(readFileSync(join(FOLDER, 'mcp-catalogue.json'), 'utf8'))
    return Array.isArray(l) ? l : []
  } catch {
    return []
  }
}
const catalogueEntry = (name) => catalogue().find((c) => c.id === name) ?? null

/** The `${VAR}`s a configuration reads. Same rule as shared/mcp.ts (varsOf). */
const varsIn = (config) => [...new Set([...JSON.stringify(config ?? {}).matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1]))]

/** A known token format, or a JWT. Same as shared/mcp.ts (TOKEN). */
const PLAIN_TOKEN = /(?<![A-Za-z0-9])(?:sbp_|figd_|sk-|sk_live_|sk_test_|rk_live_|ghp_|gho_|github_pat_|phx_|pat_|eyJ)[A-Za-z0-9._-]{8,}/

/** What's wrong with a configuration given by the session; null when it holds. */
function invalidServerConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return '« config » est un objet, tel qu’il ira dans .mcp.json.'
  const remote = typeof config.url === 'string'
  const local = typeof config.command === 'string'
  if (remote === local) return '« config » a soit une adresse (url), soit une commande (command).'
  if (remote && !/^https?:\/\//.test(config.url)) return "l'adresse du serveur commence par http:// ou https://."
  if (local && config.args !== undefined && !(Array.isArray(config.args) && config.args.every((x) => typeof x === 'string')))
    return '« args » est une liste de textes.'
  if (PLAIN_TOKEN.test(JSON.stringify(config)))
    return 'un jeton est écrit en clair dans la configuration : mets ${NOM_DE_VARIABLE} à sa place, et le nom dans « vars ».'
  return null
}

/**
 * A Figma link's id: the file key, or `project-<n>` for a folder; null for
 * anything else. Same links as shared/figma.ts (isFigmaLink) and
 * shared/creation.ts (isFigmaFolderLink).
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

/** A readable name from the link. Same as shared/figma.ts (nameFromLink). */
function figmaNameOf(link) {
  try {
    const segments = new URL(link).pathname.split('/').filter(Boolean)
    const raw = segments[0] === 'files' ? segments.at(-1) : segments[2]
    return raw && !/^\d+$/.test(raw) ? decodeURIComponent(raw).replace(/[-_]+/g, ' ').trim() : 'Fichier Figma'
  } catch {
    return 'Fichier Figma'
  }
}

/** The KEPT decisions a set of writes would change, unless the user agreed through ask. */
function keptConflicts(writes, confirmed) {
  if (confirmed) return []
  return writes.flatMap((w) => {
    const r = decisionAt(w.key)
    return r && r.state === 'kept' && (w.remove || r.value !== w.value) ? [r] : []
  })
}

const keptRefusal = (rows) =>
  refused(
    `${rows.map((r) => `« ${r.value} » (${r.key})`).join(', ')} : ${rows.length > 1 ? 'retenus' : 'retenu'} par l'utilisateur, qui l'a corrigé ou confirmé à l'écran. ` +
      "Ne le change pas de toi-même : demande-lui avec ask, en disant pourquoi ; s'il accepte, rappelle cet outil avec « confirmed: true ».",
  )

/** Apply writes and removals at once: a call is written whole, or not at all. */
function applyWrites(writes, confirmed) {
  const at = now()
  db.exec('begin')
  try {
    let position = db.prepare('select coalesce(max(position), 0) as p from creation_decision where creation = ?').get(CREATION_ID).p
    for (const w of writes) {
      if (w.remove) {
        db.prepare('delete from creation_decision where creation = ? and (key = ? or key like ?)').run(
          CREATION_ID,
          w.key,
          w.withChildren ? `${w.key}.%` : w.key,
        )
        continue
      }
      const r = decisionAt(w.key)
      if (r && r.state === 'kept' && r.value === w.value) continue
      if (r) {
        db.prepare(
          "update creation_decision set label = ?, value = ?, why = ?, data = ?, state = ?, by = 'ai', updated_at = ? where creation = ? and key = ?",
        ).run(w.label ?? r.label, w.value, w.why, w.data ?? r.data, r.state === 'kept' && confirmed && !w.reopen ? 'kept' : 'proposed', at, CREATION_ID, w.key)
      } else {
        position += 1
        db.prepare(
          `insert into creation_decision (creation, key, label, value, why, data, state, by, position, updated_at)
           values (?, ?, ?, ?, ?, ?, 'proposed', 'ai', ?, ?)`,
        ).run(CREATION_ID, w.key, w.label ?? '', w.value, w.why, w.data ?? '', position, at)
      }
    }
    db.prepare('update creation set updated_at = ? where id = ?').run(at, CREATION_ID)
    db.exec('commit')
  } catch (e) {
    db.exec('rollback')
    throw e
  }
}

/** Check, refuse what the user kept, write: the common end of every creation tool. */
function writeDecisions(writes, confirmed, done) {
  for (const w of writes) {
    if (w.remove) continue
    const invalid = invalidCreationValue(w.key, w.value)
    if (invalid) return refused(invalid)
    if (!w.why && !w.whyOptional) return refused(WHY_MISSING)
  }
  const kept = keptConflicts(writes, confirmed)
  if (kept.length > 0) return keptRefusal(kept)
  applyWrites(writes, confirmed)
  return textResult(`${done} C'est à l'écran.`)
}

/** The draft as the session reads it back. */
function renderCreation() {
  const rows = db.prepare('select * from creation_decision where creation = ? order by position, key').all(CREATION_ID)
  const state = (r) => (r.state === 'kept' ? `retenue${r.by === 'you' ? ' (corrigée par l’utilisateur)' : ''}` : 'proposée')
  const line = (r, name) => `- ${name} : ${r.value.replace(/\n/g, ' ↵ ')} — ${state(r)}${r.why ? ` — ${r.why}` : ''}`
  const of = (re) => rows.filter((r) => re.test(r.key))
  const section = (title, lines) => ['', title, ...(lines.length > 0 ? lines : ['(rien encore)'])]
  const imported = importedProject()
  const keptWord = (p) => (imported === null ? '' : partData(p).kept === false ? ' [écarté]' : ' [gardé]')
  const sheet = imported ? currentSheet() : null
  return [
    "Le projet tel qu'il est écrit. « retenue » : l'utilisateur l'a corrigée ou confirmée ; ne la change pas sans lui demander.",
    ...(imported !== null
      ? [
          '',
          `PROJET IMPORTÉ : ${imported}. Tu le décris tel qu'il est, sans rien restructurer ; un problème vu se signale à l'utilisateur, il pourra devenir un ticket.`,
          'Les sous-projets ci-dessous sont ceux que Jarvis a détectés : [gardé] coché dans l\'arbre, [écarté] non.',
        ]
      : []),
    ...section('LE PROJET', of(/^project\./).map((r) => line(r, r.key.slice(8)))),
    ...section(
      'LES PARTIES',
      of(/^part\.[^.]+$/).flatMap((p) => [
        `${line(p, `${p.key.slice(5)} « ${p.label} »`)}${keptWord(p)}`,
        ...rows
          .filter((r) => r.key === `${p.key}.stack` || r.key === `${p.key}.architecture`)
          .map((r) => `  ${line(r, r.key.split('.').pop())}`),
      ]),
    ),
    ...section('CHOIX STRUCTURANTS', of(/^choice\./).map((r) => line(r, `${r.key.slice(7)} « ${r.label} »`))),
    ...section(
      'SERVEURS MCP',
      of(/^mcp\./).map((r) => {
        let vars = []
        try {
          vars = JSON.parse(r.data || '{}').vars ?? []
        } catch {
          /* no data */
        }
        return `${line(r, r.key.slice(4))}${vars.length > 0 ? ` — jetons : ${vars.join(', ')}` : ''}`
      }),
    ),
    ...section(
      'FIGMA',
      of(/^figma\./).map((r) => {
        if (r.key === 'figma.none') return `- pas de maquette pour l'instant — ${state(r)}`
        let slug = ''
        try {
          slug = JSON.parse(r.data || '{}').account ?? ''
        } catch {
          /* no data */
        }
        const acc = figmaAccountsList().find((x) => x.slug === slug)
        const server = acc && acc.mcp ? `figma-${acc.slug}` : ''
        return `${line(r, r.label || r.key.slice(6))}${acc ? ` — compte ${acc.name}${server ? `, lu par ${server}` : ', sans accès MCP'}` : ''}`
      }),
    ),
    ...section('LE MANIFESTE', of(/^manifest\./).map((r) => line(r, MANIFEST_WORDS[r.key.slice(9)] ?? r.key))),
    ...(sheet
      ? section(
          'LA FICHE ACTUELLE DU PROJET (dans Jarvis ; propose seulement ce qui change)',
          SHEET_PARTS.map((p) => `- ${PART_LABELS[p]} : ${String(sheet[p] ?? '').trim().replace(/\n/g, ' ↵ ') || '(non dit)'}`),
        )
      : []),
    ...section(
      'LA FICHE PROPOSÉE',
      of(/^sheet\./).map((r) => `- ${PART_LABELS[r.key.slice(6)] ?? r.key} : ${r.value.replace(/\n/g, ' ↵ ')} — ${r.state === 'kept' ? 'acceptée' : 'à accepter par l’utilisateur'}`),
    ),
  ].join('\n')
}

/**
 * A sub-project of an imported project, described (ticket 17): its label, its
 * role (why), kept or set aside, its stack and architecture. It exists — the
 * detection found it — and its folder doesn't move. What the user decided on
 * screen (kept or set aside) is not taken back without asking.
 */
function describeImportedPart(id, existing, { label, folder, why }, a) {
  if (!existing) return refused(AS_IT_IS)
  if (folder !== undefined && folder !== existing.value) return refused(AS_IT_IS)
  if (label === '') return refused('le libellé est vide.')
  const confirmed = a.confirmed === true
  const subs = []
  for (const sub of ['stack', 'architecture']) {
    if (a[sub] === undefined) continue
    subs.push({ key: `part.${id}.${sub}`, value: String(a[sub]?.value ?? '').trim(), why: String(a[sub]?.why ?? '').trim() })
  }
  for (const w of subs) {
    if (!w.value) return refused('la valeur est vide.')
    if (!w.why) return refused(WHY_MISSING)
  }
  const data = partData(existing)
  const keptChange = typeof a.kept === 'boolean' && a.kept !== (data.kept !== false)
  const partChange = label !== undefined || why !== undefined || keptChange
  if (!partChange && subs.length === 0) return refused('rien à écrire : passe ce qui change (label, why, kept, stack, architecture).')
  const conflicts = [...(keptChange && existing.state === 'kept' && !confirmed ? [existing] : []), ...keptConflicts(subs, confirmed)]
  if (conflicts.length > 0) return keptRefusal(conflicts)
  if (partChange) {
    db.prepare('update creation_decision set label = ?, why = ?, data = ?, by = ?, updated_at = ? where creation = ? and key = ?').run(
      label ?? existing.label,
      why ?? existing.why,
      JSON.stringify(keptChange ? { ...data, kept: a.kept } : data),
      existing.state === 'kept' ? existing.by : 'ai',
      now(),
      CREATION_ID,
      existing.key,
    )
  }
  if (subs.length > 0) applyWrites(subs, confirmed)
  else db.prepare('update creation set updated_at = ? where id = ?').run(now(), CREATION_ID)
  const what = [keptChange ? (a.kept ? 'gardé' : 'écarté') : '', label, ...subs.map((w) => `${w.key.split('.').pop()} ${w.value}`)].filter(Boolean)
  return textResult(`Écrit : sous-projet ${id}${what.length > 0 ? ` → ${what.join(', ')}` : ''}. C'est à l'écran.`)
}

const server = new Server(
  { name: 'atelier', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

/* Each session sees the tools of its job, and only those.
   `phase_done` belongs to the cleanup only: the workflow doesn't end that way,
   and showing it would invite it to use it. The demo reads the ticket without
   being able to write it, and only it has the project sheet and its reports. */
const TOOLS_BY_PHASE = {
  cleanup: ['ask', 'ticket_read', 'ticket_write', 'preview', 'device', 'phase_done', 'figma_current'],
  workflow: ['ask', 'ticket_read', 'ticket_write', 'preview', 'device', 'figma_current'],
  demo: [
    'ask', 'ticket_read', 'preview', 'device', 'workflow_read', 'figma_current',
    'project_sheet_read', 'project_sheet_write', 'project_sheet_propose', 'demo_plan', 'demo_step', 'demo_summary',
    'secret_request', 'secret_list',
  ],
  // The release touches no ticket: it reads its batch and the sheet, proposes, asks, finishes.
  // A free discussion: it asks, and creates tickets when told to.
  discussion: ['ask', 'ticket_create', 'setup_open', 'secret_request', 'secret_list'],
  // The setup: it asks; the foundation is written as files in its worktree.
  setup: ['ask', 'secret_request', 'secret_list'],
  // The route's steps (chain.yaml): each reads and writes its ticket, then hands back its verdict.
  plan: ['ask', 'ticket_read', 'ticket_write', 'plan_write', 'preview', 'figma_current', 'verdict', 'secret_request', 'secret_list'],
  implement: ['ask', 'ticket_read', 'ticket_write', 'plan_write', 'preview', 'device', 'figma_current', 'verdict', 'secret_request', 'secret_list'],
  review: ['ask', 'ticket_read', 'ticket_write', 'figma_current', 'verdict'],
  foundation: ['ask', 'ticket_read', 'ticket_write', 'verdict'],
  // The ticket session (decision 021): every step's tools, the demo's for its subagent.
  ticket: [
    'ask', 'ticket_read', 'ticket_write', 'plan_write', 'preview', 'device', 'figma_current', 'verdict',
    'secret_request', 'secret_list', 'workflow_read',
    'project_sheet_read', 'project_sheet_write', 'project_sheet_propose', 'demo_plan', 'demo_step', 'demo_summary',
  ],
  release: ['ask', 'project_sheet_read', 'project_sheet_propose', 'release_read', 'release_finish', 'secret_request', 'secret_list'],
  // Creating a project: it asks and writes decisions, and touches nothing else.
  creation: [
    'ask', 'creation_read', 'creation_project_set', 'creation_part_set', 'creation_part_remove',
    'creation_choice_set', 'creation_mcp_set', 'creation_figma_set', 'creation_manifest_set', 'creation_sheet_propose',
  ],
}
/** A ticket the session carries with jarvis:ticket: it declares its state, no verdict (Jarvis chains nothing). */
const SKILL_DRIVEN = PHASE === 'ticket' && db.prepare('select driver from ticket where id = ?').get(TICKET)?.driver === 'skill'
const ALLOWED = new Set(
  SKILL_DRIVEN
    ? [...TOOLS_BY_PHASE.ticket.filter((n) => n !== 'verdict'), 'ticket_state', 'secret_set']
    : (TOOLS_BY_PHASE[PHASE] ?? TOOLS_BY_PHASE.workflow),
)
const SESSION_TOOLS = TOOLS.filter((o) => ALLOWED.has(o.name))

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SESSION_TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: a = {} } = request.params
  if (TOOLS.some((o) => o.name === name) && !ALLOWED.has(name))
    return textResult(`Outil réservé à une autre session que la tienne : ${name}.`, true)
  switch (name) {
    case 'ticket_read': {
      /* The type first: the workflow's instructions depend on it (a bug is
         decided alone, a feature keeps the interview). */
      const type = readTicket()?.type ?? 'feature'
      return textResult(
        `Type du ticket : ${type}\n\n${renderTicket() || '(le ticket est vide)'}${attachments()}${designs()}`,
      )
    }

    case 'ticket_write': {
      /* The plan comes back with ticket_read, under « # Plan »: a step that
         rewrites the whole ticket from it must not copy it into the request. */
      const body = String(a.body ?? '').split(/^# Plan[ \t]*$/m)[0].trimEnd()
      /* THE SHAPE IS ENFORCED, NOT REQUESTED.
         We described it in the role and in the skill, and still got walls of
         text without a single heading — an instruction you hope is followed
         always ends up not being. Here it becomes a write condition: the
         refusal says what's missing, and the agent fixes it instead of moving on. */
      const missing = whatIsMissing(body)
      if (missing) return textResult(`Refusé : ${missing}`, true)
      /* The type is judged from the request, and the cleanup reads it first:
         a bug created as a "feature" changed the workflow's instructions (a bug
         is decided alone, a feature keeps the interview). */
      const type = a.type === 'bug' || a.type === 'feature' ? a.type : null
      if (a.type !== undefined && type === null)
        return textResult('Refusé : « type » vaut « bug » ou « feature ».', true)
      db.prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?').run(
        body,
        titleOf(body),
        now(),
        TICKET,
      )
      const previousType = readTicket()?.type
      if (type && type !== previousType)
        db.prepare('update ticket set type = ?, updated_at = ? where id = ?').run(type, now(), TICKET)
      return textResult(type && type !== previousType ? `Ticket écrit, type changé : ${previousType} → ${type}.` : 'Ticket écrit.')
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

    case 'workflow_read': {
      /* The latest version of each kept document: the atelier stores them in
         the database as work goes on, and the worktree may no longer have them
         (superpowers deletes its journal). */
      const docs = db
        .prepare(
          `select d.path, d.type, d.content, d.written_at from document d
           where d.ticket = ? and d.id = (
             select id from document x where x.ticket = d.ticket and x.path = d.path
             order by x.written_at desc, x.id desc limit 1)
           order by case d.type when 'other' then 0 when 'plan' then 1 else 2 end, d.path`,
        )
        .all(TICKET)
      if (docs.length === 0)
        return textResult(`Le workflow n'a rien écrit que Jarvis ait gardé. Lis \`git log\` de la branche.${designs()}`)
      const MAX = 20000
      return textResult(
        docs
          .map((d) => {
            const c = d.content.length > MAX ? `${d.content.slice(0, MAX)}\n\n[… coupé, ${d.content.length} caractères]` : d.content
            return `═══ ${d.path} (${d.type}, ${d.written_at.slice(0, 16).replace('T', ' ')}) ═══\n\n${c}`
          })
          .join('\n\n') + designs(),
      )
    }

    case 'project_sheet_read': {
      const part = a.part === undefined ? null : String(a.part)
      if (part !== null && !SHEET_PARTS.includes(part))
        return textResult(`Refusé : « part » vaut ${SHEET_PARTS.join(', ')}.`, true)
      const f = projectSheet()
      if (!f || SHEET_PARTS.every((p) => !String(f[p] ?? '').trim()))
        return textResult(
          "Ce projet n'a pas encore de fiche. Construis-la avant la démo : lis le dépôt, pose à l'utilisateur ce que le code ne dit pas (par `ask`, une carte par tour), ESSAIE-la — lance l'app, entre, prends une capture —, puis enregistre-la avec project_sheet_write.",
        )
      const line = (p) => `${PART_LABELS[p]} : ${String(f[p] ?? '').trim() || '(non dit)'}`
      if (part !== null) return textResult(line(part))
      return textResult(
        [
          ...SHEET_PARTS.map(line),
          '',
          f.tried_at
            ? `Essayée le ${f.tried_at.slice(0, 16).replace('T', ' ')} : ${f.trial || '(sans détail)'}`
            : "Jamais essayée par une démo : si elle te fait défaut, propose la correction avec project_sheet_propose après l'avoir essayée.",
        ].join('\n'),
      )
    }

    case 'project_sheet_write': {
      // An old call still works: « view » as fixed values (a list, or one
      // value) becomes a sentence, an « url » joins « Lancer ».
      const view = viewAsSentence(a.view ?? '')
      const launch = withAddress(String(a.launch ?? ''), String(a.url ?? ''))
      const [signIn, verify, guardrails, trial, release] = ['sign_in', 'verify', 'guardrails', 'trial', 'release_process'].map(
        (k) => String(a[k] ?? '').trim(),
      )
      const fieldValues = [launch, view, signIn, verify, guardrails, trial, release]
      if (!trial)
        return textResult("Refusé : essaie la fiche avant de l'enregistrer — lance l'app, entre, prends une capture — et dis-le dans « trial ».", true)
      // Same rule as shared/demo.ts (hasPlainSecret): the sheet says WHERE, never what.
      const re = /\b(?:mot de passe|password|passwd|pwd|token|jeton|secret|api[_ -]?key|clé d'api)\b\s*(?:est|is|=|:)\s*["'`]?([^\s"'`]{6,})/gi
      for (const t of fieldValues)
        for (const m of t.matchAll(re))
          if (!/^[A-Z0-9_]+$/.test(m[1]))
            return textResult(
              "Refusé : un secret est écrit en clair. La fiche dit où le trouver (« dans .env.local, TEST_PASSWORD », « dans le trousseau, entrée basta-test »), jamais le secret lui-même.",
              true,
            )
      const project = ticketProject()
      if (!project) return textResult("Ce ticket n'a pas de projet.", true)
      // An existing sheet isn't rewritten in one go: every change goes through the user.
      const existing = db.prepare('select view, launch from project_sheet where project = ?').get(project)
      if (existing && (String(existing.view ?? '').trim() || String(existing.launch ?? '').trim()))
        return textResult(
          "Refusé : ce projet a déjà une fiche. Propose chaque changement avec project_sheet_propose : l'utilisateur l'accepte ou non.",
          true,
        )
      db.prepare(
        `insert into project_sheet (project, view, launch, sign_in, verify, guardrails, trial, tried_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(project) do update set view = excluded.view, launch = excluded.launch,
           sign_in = excluded.sign_in, verify = excluded.verify, guardrails = excluded.guardrails,
           trial = excluded.trial, tried_at = excluded.tried_at, updated_at = excluded.updated_at`,
      ).run(project, view, launch, signIn, verify, guardrails, trial, now(), now())
      if (a.release_process !== undefined)
        db.prepare('update project_sheet set release_process = ? where project = ?').run(release, project)
      const newValues = { launch, view, sign_in: signIn, verify, guardrails, release_process: release }
      for (const [field, value] of Object.entries(newValues))
        if (value) recordSheetChange(project, field, '', value, `Fiche construite et essayée : ${trial}`)
      return textResult("Fiche enregistrée. Elle servira aux démos suivantes de ce projet. Reprends la démo.")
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
      const f = db.prepare('select * from project_sheet where project = ?').get(l.project)
      // The foundation, when the project has one, says how it ships and what must hold.
      const own = (name) => {
        try {
          return readFileSync(join(l.worktree || '', '.jarvis', name), 'utf8').trim()
        } catch {
          return ''
        }
      }
      const howToShip = own('release.md') || f?.release_process
      const guardrails = own('guardrails.md') || f?.guardrails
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

    case 'release_finish': {
      const state = String(a.state ?? '')
      const summary = String(a.summary ?? '').trim()
      if (state !== 'done' && state !== 'failed') return textResult('Refusé : « state » vaut done ou failed.', true)
      if (!summary) return textResult('Refusé : dis ce qui est parti et ce qui reste, ou pourquoi ça a échoué.', true)
      const r = db
        .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
        .run(state, summary, now(), RELEASE_ID)
      if (r.changes === 0) return textResult('Cette livraison est déjà finie.', true)
      return textResult(
        state === 'done'
          ? "Livraison faite. Jarvis range ses tickets et son dossier ; tu peux t'arrêter."
          : "Livraison notée en échec. L'utilisateur décidera de la suite ; tu peux t'arrêter.",
      )
    }

    case 'project_sheet_propose': {
      const field = String(a.field ?? '')
      const value = String(a.value ?? '').trim()
      const reason = String(a.reason ?? '').trim()
      if (!SHEET_PARTS.includes(field)) return textResult(`Refusé : « field » est une partie : ${SHEET_PARTS.join(', ')}.`, true)
      if (!reason) return textResult('Refusé : dis pourquoi tu proposes ce changement.', true)
      if (containsSecret(value))
        return textResult("Refusé : un secret est écrit en clair. La fiche dit où le trouver, jamais le secret lui-même.", true)
      if (!FOLDER) return textResult("Jarvis n'a pas indiqué où déposer la carte.", true)
      const project = ticketProject()
      const f = project ? db.prepare('select * from project_sheet where project = ?').get(project) : null
      if (!f) return textResult("Ce projet n'a pas encore de fiche : construis-la d'abord avec project_sheet_write.", true)
      const before = String(f[field] ?? '')
      if (before === value) return textResult('Rien à proposer : la partie dit déjà exactement ça.')
      const codeBlock = (t) => (t ? '```\n' + t + '\n```' : '_(vide)_')
      const proof = String(a.evidence ?? '').trim()
      const author = PHASE === 'demo' ? 'La démo' : PHASE === 'release' ? 'La livraison' : 'La session'
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      writeFileSync(
        join(FOLDER, `ask-${qid}.json`),
        JSON.stringify({
          session_id: SESSION,
          tool_name: 'ask',
          tool_input: {
            questions: [
              {
                header: 'Fiche projet',
                question: `${author} propose de modifier « ${PART_LABELS[field]} » : on l'accepte ?`,
                context: [
                  `**Avant**\n\n${codeBlock(before)}`,
                  `**Après**\n\n${codeBlock(value)}`,
                  `**Pourquoi** : ${reason}`,
                  ...(proof ? [`**Essayé** : ${proof}`] : []),
                  "Pour modifier le texte, écris ta version à la place d'un choix.",
                ].join('\n\n'),
                options: [
                  { label: 'Accepter', description: 'La fiche prend la nouvelle valeur ; l’ancienne reste dans l’historique.' },
                  { label: 'Refuser', description: 'La fiche ne change pas.' },
                ],
              },
            ],
          },
        }),
        'utf8',
      )
      const raw = await waitForAnswer(qid)
      if (raw === null)
        return textResult("Personne n'a répondu dans l'heure : la fiche ne change pas. Continue avec ce qui marche, et dis-le dans ton rapport.")
      const answer = (raw.split(/Réponse :/).at(-1) ?? '').trim()
      if (/^refuser$/i.test(answer)) return textResult("Proposition refusée : la fiche ne change pas. Continue sans, et dis-le dans ton rapport.")
      const finalValue = /^accepter$/i.test(answer) ? value : answer
      if (!finalValue || containsSecret(finalValue)) return textResult('La réponse ne peut pas aller dans la fiche : elle ne change pas.')
      db.prepare(`update project_sheet set ${field} = ?, updated_at = ? where project = ?`).run(finalValue, now(), project)
      recordSheetChange(project, field, before, finalValue, reason)
      return textResult(
        finalValue === value
          ? `Proposition acceptée : « ${PART_LABELS[field]} » est à jour dans la fiche.`
          : `Proposition modifiée par l'utilisateur : « ${PART_LABELS[field]} » vaut maintenant :\n${finalValue}`,
      )
    }

    case 'ticket_state': {
      const state = String(a.state ?? '')
      if (!['working', 'to_test', 'waiting', 'ready'].includes(state))
        return textResult('Refused: state is working, to_test, waiting or ready.', true)
      const note = String(a.note ?? '').trim()
      if (!note) return textResult('Refused: one sentence for the person.', true)
      const parts = (Array.isArray(a.parts) ? a.parts : []).map((x) => String(x).trim()).filter(Boolean)
      if (state === 'to_test') {
        // The person tests the latest plan: an attempt to test, with its steps.
        const latest = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(TICKET)
        const steps = latest ? db.prepare('select n, action, expected from demo_step where demo = ? order by n').all(latest.id) : []
        if (steps.length === 0) return textResult('Refused: no test plan. A fresh subagent writes it first (demo_plan).', true)
        if (latest.state !== 'toTest') {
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
        parts.join(','),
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
      const project = PROJECT || db.prepare('select project from ticket where id = ?').get(TICKET)?.project || ''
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
      /* In the ticket session, a demo replayed from the conversation (the
         person answered what it saw) opens the next attempt itself. */
      if (!runningDemo() && PHASE === 'ticket' && !SKILL_DRIVEN) {
        const last = db.prepare('select attempt, state from demo where ticket = ? order by id desc limit 1').get(TICKET)
        if (last && !['queued', 'running'].includes(last.state))
          db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, started_at, session, origin) values (?, ?, 'running', 0, ?, ?, ?, 'session')").run(
            TICKET,
            last.attempt + 1,
            now(),
            now(),
            SESSION,
          )
      }
      // A ticket carried by jarvis:ticket: the scenario is written alone, before any demo. It goes
      // into the attempt waiting to be tested, or opens one.
      if (SKILL_DRIVEN && !runningDemo()) {
        const last = db.prepare('select id, state, attempt from demo where ticket = ? order by id desc limit 1').get(TICKET)
        if (!last || last.state !== 'toTest')
          db.prepare("insert into demo (ticket, attempt, state, priority, queued_at, origin) values (?, ?, 'toTest', 0, ?, ?)").run(
            TICKET,
            (last?.attempt ?? 0) + 1,
            now(),
            last ? 'fix' : 'code',
          )
      }
      const d = runningDemo() ?? (SKILL_DRIVEN ? db.prepare("select * from demo where ticket = ? and state = 'toTest' order by id desc limit 1").get(TICKET) : null)
      if (!d) return textResult("Aucune démo en cours pour ce ticket : Jarvis ne t'a pas lancée pour ça.", true)
      const steps = Array.isArray(a.steps) ? a.steps : []
      if (steps.length < 3 || steps.length > 6) return textResult('Refusé : un plan de vérification tient en 3 à 6 étapes.', true)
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
      if (SKILL_DRIVEN && remaining.length === 0) {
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
      const project = PROJECT || db.prepare('select project from ticket where id = ?').get(TICKET)?.project || ''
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
      const project = PROJECT || db.prepare('select project from ticket where id = ?').get(TICKET)?.project || ''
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

    case 'setup_open': {
      if (!PROJECT) return textResult('Outil réservé à la discussion libre.', true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        TICKET, SESSION, 'open-setup', 'requested', PROJECT, now(),
      )
      return textResult("L'écran de mise en place s'ouvre dans Jarvis. Dis-le à la personne en une phrase, et n'écris rien toi-même.")
    }

    case 'ticket_create': {
      if (!PROJECT) return textResult('Outil réservé à la discussion libre.', true)
      const body = String(a.body ?? '').trim()
      const title = titleOf(body)
      if (!title) return textResult('Refusé : le corps doit commencer par « # titre ».', true)
      const type = a.type === 'bug' ? 'bug' : 'feature'
      const project = db.prepare('select slug from project where path = ?').get(PROJECT)
      if (!project) return textResult(`Projet inconnu de Jarvis : ${PROJECT}.`, true)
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
        `insert into ticket (id, project, slug, type, title, phase, criteria_done, criteria_total, valid, created_at, updated_at, number, body)
         values (?, ?, ?, ?, ?, 'ready', 0, 0, 1, ?, ?, (select coalesce(max(number), 0) + 1 from ticket where project = ?), ?)`,
      ).run(id, PROJECT, project.slug, type, title, at, at, PROJECT, fullBody)
      if (a.start === true)
        db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
          id, SESSION, 'start', 'requested', 'depuis la discussion', at,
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

    case 'verdict': {
      if (PHASE === 'ticket') {
        /* The step in progress is the one Jarvis handed last. A verdict given
           again for the same step (after a wait, after the person spoke) is
           taken, once Jarvis has read the previous one. */
        const cur = currentStep()
        if (!cur) return textResult("Jarvis ne t'a encore donné aucune étape.", true)
        const allowed = STEP_VERDICTS[cur.step] ?? []
        const v = String(a.verdict ?? '')
        if (!allowed.includes(v))
          return textResult(`Verdict inconnu pour l'étape ${cur.step} : « ${v} ». Possibles : ${allowed.join(', ')}.`, true)
        const pending = db
          .prepare("select count(*) as n from verdict where ticket = ? and step = ? and id > ? and handled = 0 and verdict <> 'started'")
          .get(TICKET, cur.step, cur.id)
        if (pending.n > 0) return textResult("Un verdict de cette étape attend déjà que Jarvis le lise. Attends son message.", true)
        db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
          TICKET,
          SESSION,
          cur.step,
          v,
          String(a.note ?? '').trim(),
          now(),
        )
        return textResult(`Verdict « ${v} » rendu pour l'étape ${cur.step}. Attends le message de Jarvis ; la personne peut aussi te parler d'ici là.`)
      }
      if (VERDICTS.length === 0) return textResult('Outil réservé aux étapes du parcours.', true)
      const v = String(a.verdict ?? '')
      if (!VERDICTS.includes(v))
        return textResult(`Verdict inconnu : « ${v} ». Possibles : ${VERDICTS.join(', ')}.`, true)
      const done = db
        .prepare("select count(*) as n from verdict where ticket = ? and session = ? and step = ?")
        .get(TICKET, SESSION, PHASE)
      if (done.n > 0) return textResult('Ton verdict est déjà rendu. Ton travail est fini.', true)
      db.prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)').run(
        TICKET,
        SESSION,
        PHASE,
        v,
        String(a.note ?? '').trim(),
        now(),
      )
      return textResult(`Verdict « ${v} » rendu. Ton travail est fini : n'écris plus rien sur ce ticket.`)
    }

    case 'phase_done': {
      if (PHASE !== 'cleanup') return textResult('Outil réservé à la mise au propre.', true)
      /* Only the cleanup ends here: the workflow has no phase in the atelier.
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

    case 'creation_read':
      return textResult(renderCreation())

    case 'creation_project_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const field = String(a.field ?? '')
      if (!(field in PROJECT_FIELD_WORDS)) return refused('« field » vaut name, location, org, visibility ou workflow.')
      if (field === 'location' && importedProject() !== null)
        return refused("l'emplacement d'un projet importé est son dossier, choisi par l'utilisateur : il ne change pas.")
      const value = String(a.value ?? '').trim()
      return writeDecisions(
        [{ key: `project.${field}`, value, why: String(a.why ?? '').trim() }],
        a.confirmed === true,
        `Écrit : ${PROJECT_FIELD_WORDS[field]} → ${value}.`,
      )
    }

    case 'creation_part_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const id = String(a.id ?? '').trim()
      if (!ID_PATTERN.test(id)) return refused("l'identifiant d'une partie est court, en minuscules, avec des tirets (mobile, landing, payments).")
      const key = `part.${id}`
      const existing = decisionAt(key)
      const opt = (v) => (v === undefined ? undefined : String(v).trim())
      const label = opt(a.label)
      const folder = opt(a.folder)
      const why = opt(a.why)
      if (importedProject() !== null) return describeImportedPart(id, existing, { label, folder, why }, a)
      if (!existing && (!label || !folder || !why))
        return refused(`la partie « ${id} » est nouvelle : donne son libellé (label), son dossier (folder) et son pourquoi (why).`)
      if (label === '') return refused('le libellé est vide.')
      const writes = []
      if (label !== undefined || folder !== undefined || why !== undefined) {
        const value = folder ?? existing.value
        if (existing && value !== existing.value && !why) return refused(WHY_MISSING)
        const twin = db
          .prepare("select key from creation_decision where creation = ? and key like 'part.%' and key not like 'part.%.%' and value = ? and key != ?")
          .get(CREATION_ID, value, key)
        if (twin && value !== '.') return refused(`le dossier ${value} est déjà celui de ${twin.key.slice(5)}.`)
        writes.push({ key, label: label ?? existing.label, value, why: why ?? existing.why })
      }
      for (const sub of ['stack', 'architecture']) {
        if (a[sub] === undefined) continue
        writes.push({ key: `${key}.${sub}`, value: String(a[sub]?.value ?? '').trim(), why: String(a[sub]?.why ?? '').trim() })
      }
      if (writes.length === 0) return refused('rien à écrire : passe ce qui change (label, folder, why, stack, architecture).')
      const what = writes.map((w) => (w.key === key ? w.value : `${w.key.split('.').pop()} ${w.value}`)).join(', ')
      return writeDecisions(writes, a.confirmed === true, `Écrit : partie ${id} → ${what}.`)
    }

    case 'creation_part_remove': {
      if (!creationIsOpen()) return refused(CLOSED)
      if (importedProject() !== null) return refused(`${AS_IT_IS} Pour l'écarter : creation_part_set avec « kept: false ».`)
      const id = String(a.id ?? '').trim()
      const key = `part.${id}`
      const all = db.prepare('select * from creation_decision where creation = ? and (key = ? or key like ?)').all(CREATION_ID, key, `${key}.%`)
      if (all.length === 0) return refused(`il n'y a pas de partie « ${id} ».`)
      if (!String(a.why ?? '').trim()) return refused(WHY_MISSING)
      const kept = a.confirmed === true ? [] : all.filter((r) => r.state === 'kept')
      if (kept.length > 0) return keptRefusal(kept)
      applyWrites([{ key, remove: true, withChildren: true }], true)
      return textResult(`Partie ${id} retirée, avec sa stack et son architecture. C'est à l'écran.`)
    }

    case 'creation_choice_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const id = String(a.id ?? '').trim()
      if (!ID_PATTERN.test(id)) return refused("l'identifiant d'un choix est court, en minuscules, avec des tirets.")
      const key = `choice.${id}`
      const existing = decisionAt(key)
      if (a.remove === true) {
        if (!existing) return textResult(`Il n'y avait pas de choix « ${id} » : rien à retirer.`)
        return writeDecisions([{ key, remove: true }], a.confirmed === true, `Choix « ${existing.label || id} » retiré.`)
      }
      const title = String(a.title ?? existing?.label ?? '').trim()
      if (!title) return refused('donne le choix en deux ou trois mots (« title »).')
      const value = String(a.value ?? '').trim()
      return writeDecisions(
        [{ key, label: title, value, why: String(a.why ?? '').trim() }],
        a.confirmed === true,
        `Écrit : choix « ${title} » → ${value}.`,
      )
    }

    case 'creation_mcp_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const name = String(a.name ?? '').trim()
      if (!SERVER_PATTERN.test(name)) return refused('le nom du serveur est en minuscules, sans espace (stripe, figma).')
      const key = `mcp.${name}`
      if (a.remove === true) {
        if (!decisionAt(key)) return textResult(`Le serveur ${name} n'était pas proposé : rien à retirer.`)
        return writeDecisions([{ key, remove: true }], a.confirmed === true, `Serveur ${name} retiré.`)
      }
      const usage = String(a.usage ?? '').trim()
      if (!usage) return refused("dis à quoi il servira aux agents, en une phrase (« usage ») : c'est ce que l'utilisateur lit à l'écran.")
      const given = Array.isArray(a.vars) ? a.vars.map((v) => String(v).trim()).filter(Boolean) : []
      const badVar = given.find((v) => !VAR_PATTERN.test(v))
      if (badVar) return refused(`« ${badVar} » n'est pas un nom de variable : des majuscules, des chiffres et _ (STRIPE_SECRET_KEY).`)
      const entry = catalogueEntry(name)
      let config = a.config ?? null
      let source = String(a.source ?? '').trim()
      if (config === null) {
        if (!entry)
          return refused(
            `${name} n'est pas dans le catalogue de Jarvis (${catalogue().map((c) => c.id).join(', ') || 'vide'}) : donne sa configuration (config) et sa source (source, la page officielle).`,
          )
        config = entry.template
        source ||= entry.docs ?? ''
      } else {
        const problem = invalidServerConfig(config)
        if (problem) return refused(problem)
        if (!entry && !source) return refused('donne la source de cette configuration (« source », la page officielle).')
      }
      // The variables the configuration reads, plus those given.
      const vars = [...new Set([...(entry && a.config === undefined ? entry.vars : []), ...given, ...varsIn(config)])]
      return writeDecisions(
        [{ key, value: name, why: usage, data: JSON.stringify({ vars, config, source }) }],
        a.confirmed === true,
        `Écrit : serveur MCP ${name}${vars.length > 0 ? `, jetons dans ${vars.join(', ')}` : ''}.`,
      )
    }

    case 'creation_figma_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const links = () => db.prepare("select key from creation_decision where creation = ? and key like 'figma.%' and key != 'figma.none'").all(CREATION_ID)
      if (a.none === true) {
        if (links().length > 0) return refused('des fichiers Figma sont rattachés : retire-les d’abord (remove: true) si l’utilisateur n’en veut plus.')
        return writeDecisions(
          [{ key: 'figma.none', value: 'aucune', why: String(a.why ?? '').trim(), whyOptional: true }],
          a.confirmed === true,
          'Noté : pas de maquette pour l’instant.',
        )
      }
      const link = String(a.link ?? '').trim()
      const id = figmaIdOf(link)
      if (!id) return refused('un lien Figma est attendu : figma.com/design/…, /file/…, ou un dossier /files/…/project/….')
      const key = `figma.${id}`
      if (a.remove === true) {
        if (!decisionAt(key)) return textResult("Ce lien n'était pas rattaché : rien à retirer.")
        return writeDecisions([{ key, remove: true }], a.confirmed === true, 'Lien Figma retiré.')
      }
      const name = String(a.name ?? '').trim() || figmaNameOf(link)
      // Each link keeps its account: given, guessed when there's only one, asked when there are several.
      const accounts = figmaAccountsList()
      let account = ''
      if (accounts.length > 0) {
        const wanted = String(a.account ?? '').trim().toLowerCase()
        const names = accounts.map((x) => x.name).join(', ')
        if (wanted) {
          const found = accounts.find((x) => x.name.toLowerCase() === wanted || x.slug === wanted)
          if (!found) return refused(`ce compte Figma n'existe pas dans Jarvis. Les comptes : ${names}.`)
          account = found.slug
        } else if (accounts.length === 1) account = accounts[0].slug
        else return refused(`plusieurs comptes Figma (${names}) : demande à l'utilisateur de quel compte vient ce lien, puis passe « account ».`)
      }
      const writes = [
        { key, label: name, value: link, why: String(a.why ?? '').trim(), ...(account ? { data: JSON.stringify({ account }) } : {}) },
      ]
      // A design attached: « no design » no longer holds.
      if (decisionAt('figma.none')) writes.push({ key: 'figma.none', remove: true })
      return writeDecisions(writes, a.confirmed === true, `Écrit : Figma → ${name}.`)
    }

    case 'creation_sheet_propose': {
      if (!creationIsOpen()) return refused(CLOSED)
      const part = String(a.part ?? '')
      if (!SHEET_PARTS.includes(part)) return refused(`« part » est une partie de la fiche : ${SHEET_PARTS.join(', ')}.`)
      const text = String(a.text ?? '').trim()
      const why = String(a.why ?? '').trim()
      if (!text) return refused('le texte de la partie est vide.')
      if (!why) return refused(WHY_MISSING)
      if (containsSecret(text))
        return refused("un secret est écrit en clair. La fiche dit où le trouver (« dans .env.local, TEST_PASSWORD »), jamais le secret lui-même.")
      if (String(currentSheet()?.[part] ?? '').trim() === text)
        return textResult(`Rien à proposer : la fiche dit déjà exactement ça pour « ${PART_LABELS[part]} ».`)
      // Nothing enters the sheet here: the user accepts or corrects it on screen.
      // A new text for an accepted part is a new proposal, to accept again.
      applyWrites([{ key: `sheet.${part}`, value: text, why, reopen: true }], true)
      return textResult(`Proposé : fiche, partie ${PART_LABELS[part]}. L'utilisateur l'accepte ou la corrige à l'écran ; rien n'entre dans la fiche sans son accord.`)
    }

    case 'creation_manifest_set': {
      if (!creationIsOpen()) return refused(CLOSED)
      const part = String(a.part ?? '')
      if (!(part in MANIFEST_WORDS)) return refused('« part » vaut product, tech, structure ou choices.')
      return writeDecisions(
        [{ key: `manifest.${part}`, value: String(a.text ?? '').trim(), why: String(a.why ?? '').trim(), whyOptional: true }],
        a.confirmed === true,
        `Écrit : manifeste, partie ${MANIFEST_WORDS[part]}.`,
      )
    }

    default:
      return { content: [{ type: 'text', text: `Outil inconnu : ${name}` }], isError: true }
  }
})

await server.connect(new StdioServerTransport())
