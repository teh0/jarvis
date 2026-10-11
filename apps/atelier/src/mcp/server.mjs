#!/usr/bin/env node
/**
 * Le serveur MCP de l'atelier.
 *
 * Il donne à une session l'accès aux données de SON ticket, et à rien d'autre :
 * l'identifiant est passé en argument au lancement, jamais choisi par l'agent.
 *
 * Son intérêt n'est pas le rangement, c'est que les règles deviennent
 * OPPOSABLES. Tant que le ticket était un fichier, « n'écrase jamais ce qui
 * existe » était une consigne qu'on espérait suivie. Ici, la forme du ticket est
 * vérifiée à l'écriture, et une session ne voit que son ticket.
 *
 * Il tourne dans un processus node séparé, lancé par la session via son
 * .mcp.json. D'où l'absence de dépendance à l'atelier : il ne partage que la
 * base SQLite.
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
if (!TICKET || !DB_PATH) {
  console.error("atelier-mcp : --ticket et --db sont requis")
  process.exit(2)
}

const db = new DatabaseSync(DB_PATH)

const now = () => new Date().toISOString()

/** Le titre d'un ticket est sa première ligne « # … ». */
const titleOf = (body) => {
  const l = body.split('\n')[0] ?? ''
  return l.startsWith('# ') ? l.slice(2).trim() : ''
}

const readTicket = () =>
  db
    .prepare(
      'select title, body, phase, type from ticket where id = ?',
    )
    .get(TICKET) ?? null

/** Ce qui a été ajouté au ticket en route, du temps des phases de l'atelier. */
const amendments = () =>
  db
    .prepare("select phase, text, written_at from amendment where ticket = ? and target = 'ticket' order by id")
    .all(TICKET)

/** Le ticket tel qu'il se lit : son corps, puis ce qui a été ajouté en route. */
function renderTicket() {
  const t = readTicket()
  if (!t) return "Ce ticket n'existe pas."
  const body = t.body
  const added = amendments()
  if (added.length === 0) return body || ''
  const addedLines = added
    .map((a) => `- **${a.phase}**, ${a.written_at.slice(0, 16).replace('T', ' ')} — ${a.text}`)
    .join('\n')
  return `${body || ''}\n\n## Découvert en route\n\n${addedLines}\n`
}

/** Le projet du ticket : son chemin sur le disque, qui nomme sa fiche. */
/** Une session de livraison porte « release-<n> » à la place d'un ticket. */
const RELEASE_ID = PHASE === 'release' ? Number(TICKET.replace(/^release-/, '')) || 0 : 0

const ticketProject = () =>
  RELEASE_ID
    ? (db.prepare('select project from releases where id = ?').get(RELEASE_ID)?.project ?? '')
    : (db.prepare('select project from ticket where id = ?').get(TICKET)?.project ?? '')

/** « BAS-12 » : même dérivation que shared/format.ts (identifiant). */
const displayIdOf = (t) => {
  if (!t.number) return t.id
  const name = db.prepare('select name from project where path = ?').get(t.project)?.name ?? t.project.split('/').pop() ?? ''
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean)
  const raw = words.length === 0 ? 'TCK' : words.length >= 3 ? words.slice(0, 3).map((m) => m[0]).join('') : words.join('')
  return `${raw.slice(0, 3).toUpperCase()}-${t.number}`
}

/** Même règle que shared/demo.ts (secretEnClair) : la fiche dit OÙ, jamais quoi. */
const containsSecret = (t) => {
  const re = /\b(?:mot de passe|password|passwd|pwd|token|jeton|secret|api[_ -]?key|clé d'api)\b\s*(?:est|is|=|:)\s*["'`]?([^\s"'`]{6,})/gi
  for (const m of t.matchAll(re)) if (!/^[A-Z0-9_]+$/.test(m[1])) return true
  return false
}

/** Une modification de la fiche entre dans son historique, au nom de cette session. */
const recordSheetChange = (project, field, before, after, reason) =>
  db
    .prepare(
      `insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(project, field, before, after, PHASE, TICKET, reason, now())

/**
 * La maquette à suivre : l'écran Figma du ticket, puis les fichiers Figma du
 * projet. Une base qui n'a pas encore passé la migration n'a ni l'un ni
 * l'autre : on se tait plutôt que d'échouer.
 */
function designs() {
  let screen = ''
  let files = []
  try {
    screen = db.prepare('select figma from ticket where id = ?').get(TICKET)?.figma ?? ''
  } catch {
    /* colonne absente */
  }
  try {
    const p = ticketProject()
    if (p) files = db.prepare('select name, link from figma_file where project = ? order by id').all(p)
  } catch {
    /* table absente */
  }
  if (!screen && files.length === 0) return ''
  return (
    `\n\n---\n\nLA MAQUETTE FIGMA. ` +
    (screen
      ? `L'écran de ce ticket : ${screen}\nC'est lui que tu suis. Lis-le avec le MCP Figma si tu l'as (get_design_context, get_screenshot sur ce lien).`
      : `Ce ticket n'a pas d'écran Figma à lui ; les fichiers du projet peuvent servir de référence.`) +
    (files.length > 0 ? `\nLes fichiers Figma du projet :\n${files.map((f) => `- ${f.name} : ${f.link}`).join('\n')}` : '')
  )
}

const projectSheet = () => {
  const p = ticketProject()
  return p ? (db.prepare('select * from project_sheet where project = ?').get(p) ?? null) : null
}

/** La démo que CETTE session fait : celle qui porte son identifiant, sinon celle en cours du ticket. */
const runningDemo = () =>
  (SESSION ? db.prepare("select * from demo where ticket = ? and session = ? and state = 'running'").get(TICKET, SESSION) : null) ??
  db.prepare("select * from demo where ticket = ? and state = 'running' order by id desc limit 1").get(TICKET) ??
  null

const textResult = (s, isError = false) => ({ content: [{ type: 'text', text: s }], isError: isError })

/**
 * Poser une question à l'humain et ATTENDRE sa réponse.
 *
 * Le hook `PreToolUse` savait déjà détourner `AskUserQuestion` vers l'interface,
 * mais il n'a qu'un canal pour répondre : le motif d'un REFUS. L'agent recevait
 * donc la réponse de l'utilisateur sous forme d'erreur rouge — ça marchait, ça
 * se lisait mal, et ça apprenait au modèle qu'un outil utile échoue.
 *
 * Ici c'est un outil à nous : il rend une réponse normale. Le rendez-vous reste
 * le même — un fichier déposé, un fichier attendu — donc l'interface n'a rien à
 * changer.
 */
const FOLDER = arg('dossier')

const waitForAnswer = async (qid) => {
  const q = join(FOLDER, `ask-${qid}.json`)
  const r = join(FOLDER, `ask-${qid}.reply`)
  // Une heure : c'est un humain qu'on attend, pas une machine.
  for (let i = 0; i < 7200; i += 1) {
    if (existsSync(r)) {
      const raw = readFileSync(r, 'utf8')
      rmSync(q, { force: true })
      rmSync(r, { force: true })
      try {
        // L'interface écrit la forme que le hook attendait ; on en tire le texte.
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
 * Ce qui manque à un ticket pour être lisible. Null quand il va bien.
 *
 * Deux règles seulement, et elles suffisent : un titre, et des sections. Un
 * ticket qui ne se survole pas oblige à tout relire pour retrouver « dans quel
 * cas ça arrive ».
 */
const SECTION_TITLES = [
  'Le besoin',
  'Le symptôme',
  'Quand ça arrive',
  "Quand c'est réglé",
  "Ce qui a été dit d'autre",
  'Pièces jointes',
]

/** L'apostrophe typographique et la droite se valent : l'IA écrit l'une ou l'autre. */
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
 * Les pièces jointes du ticket, avec leur CHEMIN SUR LE DISQUE.
 *
 * Le ticket les cite en « atelier://image/… », une adresse que l'interface sait
 * afficher et qu'aucun agent ne sait ouvrir. Sans cette liste, une capture
 * devenait invisible après la mise au propre : elle la lisait, le workflow ne
 * pouvait plus — alors que c'est lui qui en a le plus besoin.
 *
 * Le dossier fait partie de ceux que la session a le droit de lire.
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
    name: 'demander',
    description:
      "Poser une ou plusieurs questions à l'utilisateur et ATTENDRE ses réponses. Elles s'affichent dans son interface, pas dans le terminal. Donne toujours ta recommandation en PREMIÈRE option, avec son coût dans la description. RÈGLE DE FORME, elle compte autant que le fond : « question » ne contient QUE la question, une phrase interrogative. Tout ce qu'il faut savoir pour trancher va dans « contexte », en Markdown, avec des listes et des sauts de ligne. Un paragraphe de quinze lignes où la question est noyée à la fin ne se lit pas, et on répond mal à ce qu'on n'a pas lu.",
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
                  "LA QUESTION SEULE : une phrase interrogative, 20 mots au plus. Pas d'exposé, pas d'énumération, pas de proposition détaillée — tout ça va dans « contexte ».",
              },
              contexte: {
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
    name: 'apercu',
    description:
      "Montrer une page web à l'utilisateur DANS l'atelier, comme un onglet à côté du ticket et du plan. Sers-t'en dès que tu lances quelque chose qui s'ouvre dans un navigateur : un serveur de développement, une app Flutter en cible web, une page de documentation qu'on va lire ensemble, un rapport de couverture. Écrire « c'est sur http://localhost:8080 » dans le terminal oblige l'utilisateur à aller ouvrir un navigateur à côté ; cet outil le lui met sous les yeux. Rappelle-le avec la même URL ne crée pas de doublon.",
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: "l'adresse, http:// ou https://" },
        titre: {
          type: 'string',
          description: "deux ou trois mots pour l'onglet — « l'app », « la couverture »",
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
  },
  {
    name: 'appareil',
    description:
      "Démarrer un simulateur iOS ou un émulateur Android ET le montrer à l'utilisateur, en onglet dans l'atelier. Fait tout d'un coup : démarre le service de diffusion, et pose l'aperçu. Appelle-le AVANT de lancer l'app — sinon la fenêtre du Simulateur s'ouvre par-dessus le travail de l'utilisateur et y reste. Rend l'adresse de l'aperçu et l'identifiant de l'appareil, dont tu auras besoin pour `axe` ou `adb`.",
    inputSchema: {
      type: 'object',
      properties: {
        plateforme: { type: 'string', enum: ['ios', 'android'] },
        nom: {
          type: 'string',
          description: "facultatif : « iPhone 16 Pro ». Sans lui, l'appareil déjà démarré",
        },
      },
      required: ['plateforme'],
      additionalProperties: false,
    },
  },
  {
    name: 'workflow_lire',
    description:
      "Lire ce que le workflow a écrit pour ce ticket, tel que l'atelier l'a gardé : la spec, le plan, le journal (avec ses décisions « Ruling: ») et les rapports de tâches, dernière version de chacun. C'est ce qui dit ce qui a été fait, et ce qui a été décidé sans l'utilisateur.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'fiche_projet_lire',
    description:
      "Lire la fiche du projet : où l'on voit le résultat (voir), comment lancer, l'adresse web, comment entrer, comment vérifier, ses garde-fous (ce qu'aucun agent ne fait), comment il part en prod (livraison), et si elle a été essayée. Dit aussi quand elle manque.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'fiche_projet_ecrire',
    description:
      "Enregistrer la fiche du projet, ENTIÈRE, une fois ESSAYÉE : tu as lancé l'app comme elle le dit, tu y es entré, tu as pris une capture. Aucun secret : elle dit où le trouver (« .env.local, TEST_PASSWORD »), un secret écrit en clair est refusé. Les champs de texte sont libres ; laisse vide ce qui ne s'applique pas.",
    inputSchema: {
      type: 'object',
      properties: {
        voir: {
          type: 'string',
          enum: ['ios-simulator', 'android-emulator', 'browser', 'terminal', 'none'],
          description: "où l'on voit le résultat ; l'atelier ouvre le panneau qui va avec",
        },
        lancer: { type: 'string', description: "comment lancer l'app : commande, appareil, environnement" },
        url: { type: 'string', description: "facultatif : l'adresse à ouvrir, pour le navigateur" },
        entrer: { type: 'string', description: 'comment y entrer : le compte de test, et où trouver son secret' },
        verifier: { type: 'string', description: "comment vérifier que rien n'est cassé : la commande de tests" },
        garde_fous: {
          type: 'string',
          description:
            'ce qu’aucun agent ne fait, même celui qui livre : rien qui puisse causer des soucis en prod ; ce qu’un seul agent a le droit de faire, écrit avec son nom (« la version : seule la livraison la change »)',
        },
        livraison: {
          type: 'string',
          description:
            'facultatif : comment ce projet part en prod. Absent, ce qui est écrit est gardé tel quel.',
        },
        essai: {
          type: 'string',
          description: "ce que tu as essayé et vu avant d'enregistrer : « lancée sur iPhone 16, connectée avec le compte de test, capture de l'accueil »",
        },
      },
      required: ['voir', 'lancer', 'essai'],
      additionalProperties: false,
    },
  },
  {
    name: 'fiche_projet_proposer',
    description:
      "Proposer de modifier UN champ de la fiche du projet, qui existe déjà. Tu ne la modifies jamais toi-même : une carte s'affiche chez l'utilisateur avec l'avant, l'après, ton pourquoi et ta preuve, et tu ATTENDS sa réponse — Accepter, Refuser, ou son propre texte. Propose quand ce que dit la fiche n'a pas marché et que tu as trouvé ce qui marche, ou qu'un piège daté (« au 2026-10-10 : … ») n'existe plus. Aucun secret : la fiche dit où le trouver.",
    inputSchema: {
      type: 'object',
      properties: {
        champ: {
          type: 'string',
          enum: ['view', 'launch', 'url', 'sign_in', 'verify', 'guardrails', 'release_process'],
          description: 'le champ à changer',
        },
        valeur: { type: 'string', description: 'le texte ENTIER du champ après modification' },
        pourquoi: { type: 'string', description: "ce qui n'a pas marché, ou ce qui a changé, en une ou deux phrases" },
        preuve: { type: 'string', description: "facultatif : ce que tu as essayé et vu avec la nouvelle valeur" },
      },
      required: ['champ', 'valeur', 'pourquoi'],
      additionalProperties: false,
    },
  },
  {
    name: 'livraison_lire',
    description:
      "Lire TA livraison : le projet, les tickets cochés et leur PR (ouverte ou déjà fusionnée, l'état de la CI ; la ligne Rétrocompatibilité est dans le corps de chaque PR, que tu lis avec `gh pr view`), puis la fiche du projet — son champ Livraison, qui dit comment ce projet part en prod, et ses garde-fous.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'livraison_finir',
    description:
      "Déclarer la livraison finie : « faite » quand le champ Livraison dit que c'est fini (chez une app : souvent sur TestFlight et la piste interne), « echouee » quand tu ne peux pas aller au bout. Dans « resume », ce qui est parti et ce qui reste à faire à la main. Une fois, à la fin.",
    inputSchema: {
      type: 'object',
      properties: {
        etat: { type: 'string', enum: ['done', 'failed'] },
        resume: { type: 'string', description: "ce qui est parti, où, et ce qui reste à faire à la main ; ou pourquoi ça a échoué" },
      },
      required: ['etat', 'resume'],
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
        etapes: {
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
              attendu: {
                type: 'string',
                description: "ce qui s'observe à l'écran : « la liste affiche 1 petit-déjeuner, sans ligne à 0 »",
              },
            },
            required: ['action', 'attendu'],
            additionalProperties: false,
          },
        },
      },
      required: ['etapes'],
      additionalProperties: false,
    },
  },
  {
    name: 'demo_etape',
    description:
      "Rapporter une étape du plan, dès qu'elle est faite. `ok` : l'attendu est à l'écran. `echec` : autre chose est à l'écran — la note dit quoi et comment le reproduire. `bloque` : impossible de vérifier (l'app ne se lance pas, la fiche ne dit pas comment entrer, l'appareil ne démarre pas) — la note dit pourquoi. Une capture par étape : le chemin d'un PNG.",
    inputSchema: {
      type: 'object',
      properties: {
        n: { type: 'integer', minimum: 1, description: "le numéro de l'étape dans le plan" },
        statut: { type: 'string', enum: ['ok', 'failed', 'blocked'] },
        capture: {
          type: 'string',
          description: "le chemin d'une image PNG qui montre le résultat (absolu, ou relatif au dossier des captures)",
        },
        note: { type: 'string', description: "ce que tu as VU, en une ou deux phrases" },
      },
      required: ['n', 'statut', 'note'],
      additionalProperties: false,
    },
  },
  {
    name: 'phase_done',
    description:
      "Dire que le ticket est au propre : il devient prêt pour le workflow, et ta session est finie. N'appelle cet outil qu'une fois le ticket écrit avec ticket_write — il refuse un ticket vide, en disant pourquoi.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

const server = new Server(
  { name: 'atelier', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

/* Chaque session voit les outils de son métier, et seulement eux.
   `phase_done` n'appartient qu'à la mise au propre : le workflow ne finit pas
   par là, et le lui montrer l'inviterait à s'en servir. La démo lit le ticket
   sans pouvoir l'écrire, et elle seule a la fiche projet et ses rapports. */
const TOOLS_BY_PHASE = {
  cleanup: ['demander', 'ticket_read', 'ticket_write', 'apercu', 'appareil', 'phase_done'],
  workflow: ['demander', 'ticket_read', 'ticket_write', 'apercu', 'appareil'],
  demo: [
    'demander', 'ticket_read', 'apercu', 'appareil', 'workflow_lire',
    'fiche_projet_lire', 'fiche_projet_ecrire', 'fiche_projet_proposer', 'demo_plan', 'demo_etape',
  ],
  // La livraison ne touche à aucun ticket : elle lit son lot et la fiche, propose, demande, finit.
  release: ['demander', 'fiche_projet_lire', 'fiche_projet_proposer', 'livraison_lire', 'livraison_finir'],
}
const ALLOWED = new Set(TOOLS_BY_PHASE[PHASE] ?? TOOLS_BY_PHASE.workflow)
const SESSION_TOOLS = TOOLS.filter((o) => ALLOWED.has(o.name))

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: SESSION_TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: a = {} } = request.params
  if (TOOLS.some((o) => o.name === name) && !ALLOWED.has(name))
    return textResult(`Outil réservé à une autre session que la tienne : ${name}.`, true)
  switch (name) {
    case 'ticket_read': {
      /* Le type en tête : les consignes du workflow en dépendent (un bug se
         tranche seul, une feature garde l'entretien). */
      const type = readTicket()?.type ?? 'feature'
      return textResult(
        `Type du ticket : ${type}\n\n${renderTicket() || '(le ticket est vide)'}${attachments()}${designs()}`,
      )
    }

    case 'ticket_write': {
      const body = String(a.body ?? '')
      /* LA FORME EST IMPOSÉE, PAS DEMANDÉE.
         On la décrivait dans le rôle et dans la skill, et on recevait quand même
         des pavés sans un seul titre — une consigne qu'on espère suivie finit
         toujours par ne pas l'être. Ici elle devient une condition d'écriture :
         le refus dit ce qui manque, et l'agent corrige au lieu de passer. */
      const missing = whatIsMissing(body)
      if (missing) return textResult(`Refusé : ${missing}`, true)
      /* Le type se juge sur la demande, et c'est la mise au propre qui la lit
         en premier : un bug créé en « feature » changeait les consignes du
         workflow (un bug se tranche seul, une feature garde l'entretien). */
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

    case 'demander': {
      if (!FOLDER) return textResult("L'atelier n'a pas indiqué où déposer les questions.", true)
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      writeFileSync(
        join(FOLDER, `ask-${qid}.json`),
        JSON.stringify({ session_id: SESSION, tool_name: 'demander', tool_input: a }),
        'utf8',
      )
      const answer = await waitForAnswer(qid)
      return textResult(
        answer ??
          "Personne n'a répondu dans l'heure. Reprends avec ta recommandation, et dis que tu l'as prise faute de réponse.",
      )
    }

    case 'apercu': {
      const url = String(a.url ?? '').trim()
      /* Seulement du web. Un `file://` donnerait à une page le droit de lire le
         disque depuis notre fenêtre, et l'agent lit déjà les fichiers avec Read. */
      if (!/^https?:\/\//i.test(url)) {
        return textResult("Refusé : seules les adresses http:// et https:// s'affichent.", true)
      }
      const title = String(a.titre ?? '').trim()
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

    case 'appareil': {
      const android = a.plateforme === 'android'
      const tool = android ? 'serve-emu' : 'serve-sim'
      /* Version figée : serve-sim 0.1.47 a retiré `-d`, que son README annonce
         encore, et une démo cassait sans que rien ne change chez nous. */
      const pkg = android ? 'serve-emu' : 'serve-sim@0.1.47'
      const name = String(a.nom ?? '').trim()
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
      /* Il annonce son adresse en JSON sur sa dernière ligne utile. On ne lit
         que ça : le reste est du bavardage de démarrage. */
      let announced = null
      for (const l of raw.split('\n').reverse()) {
        const t = l.trim()
        if (!t.startsWith('{')) continue
        try {
          announced = JSON.parse(t)
          break
        } catch {
          /* ligne qui commence par une accolade sans être du JSON */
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

    case 'workflow_lire': {
      /* La dernière version de chaque document gardé : l'atelier les range en
         base au fil du travail, et le dossier de travail ne les a peut-être
         plus (superpowers efface son journal). */
      const docs = db
        .prepare(
          `select d.path, d.type, d.content, d.written_at from document d
           where d.ticket = ? and d.id = (
             select id from document x where x.ticket = d.ticket and x.path = d.path
             order by x.written_at desc, x.id desc limit 1)
           order by case d.type when 'autre' then 0 when 'plan' then 1 else 2 end, d.path`,
        )
        .all(TICKET)
      if (docs.length === 0)
        return textResult(`Le workflow n'a rien écrit que l'atelier ait gardé. Lis \`git log\` de la branche.${designs()}`)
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

    case 'fiche_projet_lire': {
      const f = projectSheet()
      if (!f || (!f.view && !f.launch))
        return textResult(
          "Ce projet n'a pas encore de fiche. Construis-la avant la démo : lis le dépôt, pose à l'utilisateur ce que le code ne dit pas (par `demander`, une carte par tour), ESSAIE-la — lance l'app, entre, prends une capture —, puis enregistre-la avec fiche_projet_ecrire.",
        )
      return textResult(
        [
          `Voir : ${f.view || '(non dit)'}`,
          `Lancer : ${f.launch || '(non dit)'}`,
          ...(f.url ? [`Adresse : ${f.url}`] : []),
          `Entrer : ${f.sign_in || '(non dit)'}`,
          `Vérifier : ${f.verify || '(non dit)'}`,
          `Garde-fous : ${f.guardrails || '(non dit)'}`,
          `Livraison : ${f.release_process || '(non dit)'}`,
          '',
          f.tried_at
            ? `Essayée le ${f.tried_at.slice(0, 16).replace('T', ' ')} : ${f.trial || '(sans détail)'}`
            : "Jamais essayée par une démo : si elle te fait défaut, propose la correction avec fiche_projet_proposer après l'avoir essayée.",
        ].join('\n'),
      )
    }

    case 'fiche_projet_ecrire': {
      const VIEWS = ['ios-simulator', 'android-emulator', 'browser', 'terminal', 'none']
      const view = String(a.voir ?? '')
      if (!VIEWS.includes(view)) return textResult(`Refusé : « voir » vaut ${VIEWS.join(', ')}.`, true)
      const fieldValues = ['lancer', 'url', 'entrer', 'verifier', 'garde_fous', 'essai', 'livraison'].map((k) =>
        String(a[k] ?? '').trim(),
      )
      const [launch, url, signIn, verify, guardrails, trial, release] = fieldValues
      if (!trial)
        return textResult("Refusé : essaie la fiche avant de l'enregistrer — lance l'app, entre, prends une capture — et dis-le dans « essai ».", true)
      if (url && !/^https?:\/\//i.test(url)) return textResult('Refusé : « url » commence par http:// ou https://.', true)
      // Même règle que shared/demo.ts (secretEnClair) : la fiche dit OÙ, jamais quoi.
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
      // Une fiche qui existe ne se réécrit pas d'un coup : chaque changement passe par l'utilisateur.
      const existing = db.prepare('select view, launch from project_sheet where project = ?').get(project)
      if (existing && (existing.view || existing.launch))
        return textResult(
          "Refusé : ce projet a déjà une fiche. Propose chaque changement avec fiche_projet_proposer : l'utilisateur l'accepte ou non.",
          true,
        )
      db.prepare(
        `insert into project_sheet (project, view, launch, url, sign_in, verify, guardrails, trial, tried_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(project) do update set view = excluded.view, launch = excluded.launch, url = excluded.url,
           sign_in = excluded.sign_in, verify = excluded.verify, guardrails = excluded.guardrails,
           trial = excluded.trial, tried_at = excluded.tried_at, updated_at = excluded.updated_at`,
      ).run(project, view, launch, url, signIn, verify, guardrails, trial, now(), now())
      if (a.livraison !== undefined)
        db.prepare('update project_sheet set release_process = ? where project = ?').run(release, project)
      const newValues = { view: view, launch: launch, url, sign_in: signIn, verify: verify, guardrails: guardrails, release_process: release }
      for (const [field, value] of Object.entries(newValues))
        if (value) recordSheetChange(project, field, '', value, `Fiche construite et essayée : ${trial}`)
      return textResult("Fiche enregistrée. Elle servira aux démos suivantes de ce projet. Reprends la démo.")
    }

    case 'livraison_lire': {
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
      return textResult(
        [
          `Livraison ${l.id} du projet ${l.project}, lancée le ${l.created_at.slice(0, 16).replace('T', ' ')}.`,
          '',
          `Tickets (${tickets.length}) :`,
          ...tickets.map((t) => `- ${displayIdOf(t)} · ${t.type} · ${t.title || 'Sans titre'} — PR ${pr(t)}`),
          '',
          `Livraison : ${f?.release_process || '(non dit — analyse le dépôt et propose ce champ avec fiche_projet_proposer avant de rien fusionner)'}`,
          `Garde-fous : ${f?.guardrails || '(non dit)'}`,
        ].join('\n'),
      )
    }

    case 'livraison_finir': {
      const state = String(a.etat ?? '')
      const summary = String(a.resume ?? '').trim()
      if (state !== 'done' && state !== 'failed') return textResult('Refusé : « etat » vaut done ou failed.', true)
      if (!summary) return textResult('Refusé : dis ce qui est parti et ce qui reste, ou pourquoi ça a échoué.', true)
      const r = db
        .prepare("update releases set state = ?, reason = ?, ended_at = ? where id = ? and state = 'running'")
        .run(state, summary, now(), RELEASE_ID)
      if (r.changes === 0) return textResult('Cette livraison est déjà finie.', true)
      return textResult(
        state === 'done'
          ? "Livraison faite. L'atelier range ses tickets et son dossier ; tu peux t'arrêter."
          : "Livraison notée en échec. L'utilisateur décidera de la suite ; tu peux t'arrêter.",
      )
    }

    case 'fiche_projet_proposer': {
      const FIELDS = ['view', 'launch', 'url', 'sign_in', 'verify', 'guardrails', 'release_process']
      const field = String(a.champ ?? '')
      const value = String(a.valeur ?? '').trim()
      const reason = String(a.pourquoi ?? '').trim()
      if (!FIELDS.includes(field)) return textResult(`Refusé : « champ » vaut ${FIELDS.join(', ')}.`, true)
      if (!reason) return textResult('Refusé : dis pourquoi tu proposes ce changement.', true)
      if (containsSecret(value))
        return textResult("Refusé : un secret est écrit en clair. La fiche dit où le trouver, jamais le secret lui-même.", true)
      if (!FOLDER) return textResult("L'atelier n'a pas indiqué où déposer la carte.", true)
      const project = ticketProject()
      const f = project ? db.prepare('select * from project_sheet where project = ?').get(project) : null
      if (!f) return textResult("Ce projet n'a pas encore de fiche : construis-la d'abord avec fiche_projet_ecrire.", true)
      const before = String(f[field] ?? '')
      if (before === value) return textResult('Rien à proposer : le champ dit déjà exactement ça.')
      const FIELD_LABELS = { view: 'Voir', launch: 'Lancer', url: 'Adresse', sign_in: 'Entrer', verify: 'Vérifier', guardrails: 'Garde-fous', release_process: 'Livraison' }
      const codeBlock = (t) => (t ? '```\n' + t + '\n```' : '_(vide)_')
      const proof = String(a.preuve ?? '').trim()
      const author = PHASE === 'demo' ? 'La démo' : PHASE === 'release' ? 'La livraison' : 'La session'
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(FOLDER, { recursive: true })
      writeFileSync(
        join(FOLDER, `ask-${qid}.json`),
        JSON.stringify({
          session_id: SESSION,
          tool_name: 'demander',
          tool_input: {
            questions: [
              {
                header: 'Fiche projet',
                question: `${author} propose de modifier « ${FIELD_LABELS[field]} » : on l'accepte ?`,
                contexte: [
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
          ? `Proposition acceptée : « ${FIELD_LABELS[field]} » est à jour dans la fiche.`
          : `Proposition modifiée par l'utilisateur : « ${FIELD_LABELS[field]} » vaut maintenant :\n${finalValue}`,
      )
    }

    case 'demo_plan': {
      const d = runningDemo()
      if (!d) return textResult("Aucune démo en cours pour ce ticket : l'atelier ne t'a pas lancée pour ça.", true)
      const steps = Array.isArray(a.etapes) ? a.etapes : []
      if (steps.length < 3 || steps.length > 6) return textResult('Refusé : un plan de vérification tient en 3 à 6 étapes.', true)
      const cleanSteps = steps.map((e) => ({ action: String(e?.action ?? '').trim(), expected: String(e?.attendu ?? '').trim() }))
      if (cleanSteps.some((e) => !e.action || !e.expected))
        return textResult('Refusé : chaque étape a une action ET un attendu observable.', true)
      const reportedCount = db
        .prepare("select count(*) as n from demo_step where demo = ? and status <> 'todo'")
        .get(d.id).n
      if (reportedCount > 0) return textResult('Refusé : des étapes sont déjà rapportées, le plan ne se réécrit plus.', true)
      db.exec('begin')
      try {
        db.prepare('delete from demo_step where demo = ?').run(d.id)
        // L'état s'écrit : la valeur par défaut de la colonne date d'avant l'anglais.
        const ins = db.prepare("insert into demo_step (demo, n, action, expected, status) values (?, ?, ?, ?, 'todo')")
        cleanSteps.forEach((e, i) => ins.run(d.id, i + 1, e.action, e.expected))
        db.prepare('update demo set planned_at = ? where id = ?').run(now(), d.id)
        db.exec('commit')
      } catch (e) {
        db.exec('rollback')
        return textResult(`Le plan n'a pas pu être écrit : ${String(e?.message ?? e)}`, true)
      }
      return textResult(
        `Plan écrit, ${cleanSteps.length} étapes. Mets l'appareil dans l'atelier (appareil) ou la page (apercu) AVANT de lancer l'app, puis déroule et rapporte chaque étape avec demo_etape.`,
      )
    }

    case 'demo_etape': {
      const d = runningDemo()
      if (!d) return textResult("Aucune démo en cours pour ce ticket.", true)
      const n = Number(a.n)
      const step = db.prepare('select id from demo_step where demo = ? and n = ?').get(d.id, n)
      if (!step) return textResult(`Refusé : l'étape ${a.n} n'est pas dans le plan. Écris d'abord le plan avec demo_plan.`, true)
      const status = String(a.statut ?? '')
      if (!['ok', 'failed', 'blocked'].includes(status)) return textResult('Refusé : « statut » vaut ok, failed ou blocked.', true)
      const note = String(a.note ?? '').trim()
      if (status !== 'ok' && !note) return textResult('Refusé : une étape ratée ou bloquée dit ce que tu as vu, ou pourquoi.', true)
      let bytes = null
      let filePath = ''
      if (a.capture) {
        const raw = String(a.capture)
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
      return textResult(
        remaining.length === 0
          ? "Toutes les étapes sont rapportées : la démo est finie. Arrête-toi maintenant, sans compte rendu ; l'atelier prend la suite."
          : `Étape ${n} rapportée${bytes ? ', capture gardée' : ', sans capture'}. Reste : ${remaining.join(', ')}.`,
      )
    }

    case 'phase_done': {
      if (PHASE !== 'cleanup') return textResult('Outil réservé à la mise au propre.', true)
      /* Seule la mise au propre finit par ici : le workflow, lui, n'a pas de
         phase dans l'atelier. Un ticket vide n'est pas au propre, et on le dit :
         un refus muet laissait l'agent croire qu'il avait fini. */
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
