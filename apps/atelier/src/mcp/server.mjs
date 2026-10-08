#!/usr/bin/env node
/**
 * Le serveur MCP de l'atelier.
 *
 * Il donne à une session l'accès aux données de SON ticket, et à rien d'autre :
 * l'identifiant est passé en argument au lancement, jamais choisi par l'agent.
 *
 * Son intérêt n'est pas le rangement, c'est que les règles deviennent
 * OPPOSABLES. Tant que le ticket était un fichier, « n'écrase jamais ce qui
 * existe, ajoute et signe » était une consigne qu'on espérait suivie. Ici,
 * `ticket_amend` ajoute et signe ; il n'existe aucune opération qui réécrive le
 * besoin d'origine.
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

const arg = (nom) => {
  const i = process.argv.indexOf(`--${nom}`)
  return i === -1 ? '' : (process.argv[i + 1] ?? '')
}

const TICKET = arg('ticket')
const PHASE = arg('phase') || 'normalize'
const BASE = arg('db')
if (!TICKET || !BASE) {
  console.error("atelier-mcp : --ticket et --db sont requis")
  process.exit(2)
}

const db = new DatabaseSync(BASE)
const maintenant = () => new Date().toISOString()

/** Le titre d'un ticket est sa première ligne « # … ». */
const titreDe = (corps) => {
  const l = corps.split('\n')[0] ?? ''
  return l.startsWith('# ') ? l.slice(2).trim() : ''
}

const lire = () =>
  db.prepare('select title, body, plan, phase, type, slug from ticket where id = ?').get(TICKET) ??
  null

const amendements = (cible) =>
  db
    .prepare('select phase, texte, ecrit_le from amendment where ticket = ? and cible = ? order by id')
    .all(TICKET, cible)

/** Le ticket tel qu'il se lit : son corps, puis ce qui a été ajouté en route. */
function rendu(cible) {
  const t = lire()
  if (!t) return "Ce ticket n'existe pas."
  const corps = cible === 'plan' ? t.plan : t.body
  const ajouts = amendements(cible)
  if (ajouts.length === 0) return corps || ''
  const suite = ajouts
    .map((a) => `- **${a.phase}**, ${a.ecrit_le.slice(0, 16).replace('T', ' ')} — ${a.texte}`)
    .join('\n')
  return `${corps || ''}\n\n## Découvert en route\n\n${suite}\n`
}

const texte = (s) => ({ content: [{ type: 'text', text: s }] })

const OUTILS = [
  {
    name: 'ticket_read',
    description:
      "Lire le ticket : son corps tel qu'il a été validé, suivi de ce qui a été découvert en route. À faire avant toute autre chose.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ticket_write',
    description:
      "Écrire le ticket ENTIER. Sa première ligne est son titre, au format « # mon titre ». Réservé à la phase de normalisation : une fois le ticket validé, on l'amende, on ne le réécrit pas.",
    inputSchema: {
      type: 'object',
      properties: { body: { type: 'string', description: 'le ticket entier, en Markdown' } },
      required: ['body'],
      additionalProperties: false,
    },
  },
  {
    name: 'ticket_amend',
    description:
      "Ajouter une découverte au ticket, sans rien réécrire. À utiliser dès qu'on s'aperçoit en route qu'il manquait quelque chose : une contrainte, un cas, une dépendance. L'ajout porte ta phase et sa date.",
    inputSchema: {
      type: 'object',
      properties: { texte: { type: 'string', description: 'ce qui manquait, en une ou deux phrases' } },
      required: ['texte'],
      additionalProperties: false,
    },
  },
  {
    name: 'plan_read',
    description: 'Lire le plan et ce qui y a été ajouté en route.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'plan_write',
    description:
      "Écrire le plan ENTIER. Réservé à la phase de découpe : une fois le plan posé, on l'amende.",
    inputSchema: {
      type: 'object',
      properties: { plan: { type: 'string', description: 'le plan entier, en Markdown' } },
      required: ['plan'],
      additionalProperties: false,
    },
  },
  {
    name: 'plan_amend',
    description:
      "Ajouter une découverte au plan, sans rien réécrire — une étape qui s'avère fausse, une dépendance qu'on avait manquée.",
    inputSchema: {
      type: 'object',
      properties: { texte: { type: 'string' } },
      required: ['texte'],
      additionalProperties: false,
    },
  },
  {
    name: 'phase_done',
    description:
      "Déclarer que le travail de ta phase est fini et peut passer à la suivante. N'appelle cet outil que lorsque ton livrable est complet.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
]

const serveur = new Server(
  { name: 'atelier', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

serveur.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: OUTILS }))

serveur.setRequestHandler(CallToolRequestSchema, async (requete) => {
  const { name, arguments: a = {} } = requete.params
  switch (name) {
    case 'ticket_read':
      return texte(rendu('ticket') || '(le ticket est vide)')

    case 'plan_read':
      return texte(rendu('plan') || "(le plan est vide)")

    case 'ticket_write': {
      const corps = String(a.body ?? '')
      db.prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?').run(
        corps,
        titreDe(corps),
        maintenant(),
        TICKET,
      )
      return texte('Ticket écrit.')
    }

    case 'plan_write': {
      db.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(
        String(a.plan ?? ''),
        maintenant(),
        TICKET,
      )
      return texte('Plan écrit.')
    }

    case 'ticket_amend':
    case 'plan_amend': {
      const cible = name === 'ticket_amend' ? 'ticket' : 'plan'
      db.prepare(
        `insert into amendment (ticket, cible, phase, session, texte, ecrit_le)
         values (?, ?, ?, '', ?, ?)`,
      ).run(TICKET, cible, PHASE, String(a.texte ?? ''), maintenant())
      db.prepare('update ticket set updated_at = ? where id = ?').run(maintenant(), TICKET)
      return texte("Ajouté sous « Découvert en route », signé de ta phase.")
    }

    case 'phase_done': {
      db.prepare(
        `insert into amendment (ticket, cible, phase, session, texte, ecrit_le)
         values (?, 'fin', ?, '', 'pret', ?)`,
      ).run(TICKET, PHASE, maintenant())
      db.prepare('update ticket set updated_at = ? where id = ?').run(maintenant(), TICKET)
      return texte("C'est noté : l'atelier sait que ta phase est finie.")
    }

    default:
      return { content: [{ type: 'text', text: `Outil inconnu : ${name}` }], isError: true }
  }
})

await serveur.connect(new StdioServerTransport())
