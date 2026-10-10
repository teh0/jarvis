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
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'

const arg = (nom) => {
  const i = process.argv.indexOf(`--${nom}`)
  return i === -1 ? '' : (process.argv[i + 1] ?? '')
}

const TICKET = arg('ticket')
const PHASE = arg('phase') || 'normalize'
const SESSION = arg('session')
const BASE = arg('db')
/** La branche de référence du dépôt, pour savoir si la branche a produit. */
const BASE_GIT = arg('branche-base')
if (!TICKET || !BASE) {
  console.error("atelier-mcp : --ticket et --db sont requis")
  process.exit(2)
}

const db = new DatabaseSync(BASE)

/* La chaîne des phases. Recopiée de shared/entities.ts : ce processus tourne
   seul, sans build, et n'a besoin que de savoir qui vient après qui. */
const CHAINE = ['brut', 'plan', 'implement', 'review', 'deploy']
const NOMS = {
  brut: 'mise au propre',
  plan: 'prêt à planifier',
  implement: 'prêt à implémenter',
  review: 'prêt à relire',
  deploy: 'prêt à livrer',
}
const maintenant = () => new Date().toISOString()

/** Le titre d'un ticket est sa première ligne « # … ». */
const titreDe = (corps) => {
  const l = corps.split('\n')[0] ?? ''
  return l.startsWith('# ') ? l.slice(2).trim() : ''
}

const lire = () =>
  db
    .prepare(
      'select title, body, plan, phase, type, slug, worktree, branch from ticket where id = ?',
    )
    .get(TICKET) ?? null

/** Une commande git dans le dossier du ticket. Rend null plutôt que de jeter. */
const git = (dossier, ...args) => {
  try {
    return execFileSync('git', ['-C', dossier, ...args], {
      encoding: 'utf8',
      timeout: 15000,
    }).trim()
  } catch {
    return null
  }
}

/**
 * Ce qui manque pour qu'une implémentation puisse passer la main.
 *
 * On ne demande pas à l'agent s'il a fini : on regarde. Un travail non commité
 * n'existe pas pour la relecture, qui lit une branche — et « j'ai tout fait,
 * j'allais commiter » est exactement la phrase après laquelle on perd le travail.
 */
const resteAFaire = (t) => {
  const wt = String(t?.worktree ?? '')
  if (!wt || !existsSync(wt)) return null // pas de worktree : on ne juge pas
  const sale = git(wt, 'status', '--porcelain')
  if (sale === null) return null
  if (sale !== '') {
    const n = sale.split('\n').filter(Boolean).length
    return `${n} fichier${n > 1 ? 's' : ''} non commité${n > 1 ? 's' : ''}. Une étape finie laisse la base verte ET commitée — commite, puis rappelle-moi`
  }
  if (BASE_GIT) {
    const n = git(wt, 'rev-list', '--count', `${BASE_GIT}..HEAD`)
    if (n !== null && Number(n) === 0) {
      return `aucun commit sur cette branche depuis ${BASE_GIT} — il n'y a rien à relire`
    }
  }
  return ''
}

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

const texte = (s, erreur = false) => ({ content: [{ type: 'text', text: s }], isError: erreur })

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
const DOSSIER = arg('dossier')

const attendreReponse = async (qid) => {
  const q = join(DOSSIER, `ask-${qid}.json`)
  const r = join(DOSSIER, `ask-${qid}.reply`)
  // Une heure : c'est un humain qu'on attend, pas une machine.
  for (let i = 0; i < 7200; i += 1) {
    if (existsSync(r)) {
      const brut = readFileSync(r, 'utf8')
      rmSync(q, { force: true })
      rmSync(r, { force: true })
      try {
        // L'interface écrit la forme que le hook attendait ; on en tire le texte.
        const d = JSON.parse(brut)
        return d?.hookSpecificOutput?.permissionDecisionReason ?? brut
      } catch {
        return brut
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
const TITRES = ['Le besoin', 'Le symptôme', 'Quand ça arrive', "Ce qui a été dit d'autre", 'Pièces jointes']

function ceQuiManque(corps) {
  const lignes = corps.split('\n')
  const titre = (lignes[0] ?? '').trim()
  if (!titre.startsWith('# ') || titre.length < 4) {
    return "la première ligne doit être le titre, au format « # mon titre »."
  }
  const sections = lignes.filter((l) => /^##\s+\S/.test(l))
  if (sections.length === 0) {
    return (
      'le ticket n’a aucune section. Range le texte sous des titres de niveau 2, ' +
      `pris dans cette liste et dans cet ordre : ${TITRES.map((t) => `« ## ${t} »`).join(', ')}. ` +
      'Prends ceux qui ont vraiment quelque chose dessous et saute les autres — deux suffisent souvent.'
    )
  }
  const inconnus = sections
    .map((l) => l.replace(/^##\s+/, '').trim())
    .filter((t) => !TITRES.includes(t))
  if (inconnus.length > 0) {
    return (
      `section${inconnus.length > 1 ? 's' : ''} inconnue${inconnus.length > 1 ? 's' : ''} : ` +
      `${inconnus.map((t) => `« ${t} »`).join(', ')}. ` +
      `Les titres possibles sont : ${TITRES.map((t) => `« ${t} »`).join(', ')}.`
    )
  }
  return null
}

/**
 * Les pièces jointes du ticket, avec leur CHEMIN SUR LE DISQUE.
 *
 * Le ticket les cite en « atelier://image/… », une adresse que l'interface sait
 * afficher et qu'aucun agent ne sait ouvrir. Sans cette liste, une capture
 * devenait invisible dès la phase suivante : la mise au propre la lisait, le
 * plan ne pouvait plus — alors que c'est lui qui en a le plus besoin, puisqu'il
 * découpe le travail.
 *
 * Le dossier fait partie de ceux que la session a le droit de lire.
 */
function piecesJointes() {
  let noms = []
  try {
    noms = readdirSync(join(DOSSIER, 'images')).filter((n) => !n.startsWith('.'))
  } catch {
    return ''
  }
  if (noms.length === 0) return ''
  return (
    `\n\n---\n\nLES PIÈCES JOINTES DE CE TICKET, sur le disque. Ouvre-les avec Read : ` +
    `ce qu'elles montrent fait partie de la demande, et le ticket ne les cite que par une ` +
    `adresse d'affichage que tu ne peux pas ouvrir.\n` +
    noms.map((n) => `- ${join(DOSSIER, 'images', n)}`).join('\n')
  )
}

const OUTILS = [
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
      "Écrire le ticket ENTIER. SA FORME EST VÉRIFIÉE et un refus dit ce qui manque : première ligne « # mon titre », puis des sections de niveau 2 prises dans « Le besoin » (ou « Le symptôme » pour un bug), « Quand ça arrive », « Ce qui a été dit d'autre », « Pièces jointes ». Prends celles qui ont vraiment quelque chose dessous ; deux suffisent souvent.",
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
      "Écrire le plan ENTIER. La découpe le pose ; l'implémentation s'en sert pour COCHER ses étapes au fur et à mesure, et rien d'autre. Ce qui s'ajoute en route s'amende, ça ne se réécrit pas.",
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
    name: 'renvoyer',
    description:
      "Renvoyer le ticket à la phase PRÉCÉDENTE, avec ce qui bloque. C'est le seul mouvement en arrière de l'atelier, et il est réservé à la relecture : un constat bloquant renvoie en implémentation. Ne t'en sers pas pour autre chose — on ne recule pas parce qu'on hésite.",
    inputSchema: {
      type: 'object',
      properties: {
        pourquoi: {
          type: 'string',
          description: 'ce qui bloque, en clair. La session qui reprend ne lira que ça et tes constats.',
        },
      },
      required: ['pourquoi'],
      additionalProperties: false,
    },
  },
  {
    name: 'phase_done',
    description:
      "Passer la main : le ticket quitte ta phase pour la suivante, l'atelier ouvre la session qui prend le relais, et la tienne n'a plus rien à faire. C'est le SEUL moyen de faire avancer un ticket depuis une session. N'appelle cet outil que lorsque ton livrable est complet — l'outil répond ce qu'il a fait, et ce qui manque s'il a refusé.",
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
    case 'ticket_read': {
      /* Le type en tête : les consignes du workflow en dépendent (un bug se
         tranche seul, une feature garde l'entretien). */
      const type = lire()?.type ?? 'feature'
      return texte(
        `Type du ticket : ${type}\n\n${rendu('ticket') || '(le ticket est vide)'}${piecesJointes()}`,
      )
    }

    case 'plan_read':
      return texte(rendu('plan') || "(le plan est vide)")

    case 'ticket_write': {
      const corps = String(a.body ?? '')
      /* LA FORME EST IMPOSÉE, PAS DEMANDÉE.
         On la décrivait dans le rôle et dans la skill, et on recevait quand même
         des pavés sans un seul titre — une consigne qu'on espère suivie finit
         toujours par ne pas l'être. Ici elle devient une condition d'écriture :
         le refus dit ce qui manque, et l'agent corrige au lieu de passer. */
      const manquant = ceQuiManque(corps)
      if (manquant) return texte(`Refusé : ${manquant}`, true)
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

    case 'demander': {
      if (!DOSSIER) return texte("L'atelier n'a pas indiqué où déposer les questions.", true)
      const qid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      mkdirSync(DOSSIER, { recursive: true })
      writeFileSync(
        join(DOSSIER, `ask-${qid}.json`),
        JSON.stringify({ session_id: SESSION, tool_name: 'demander', tool_input: a }),
        'utf8',
      )
      const reponse = await attendreReponse(qid)
      return texte(
        reponse ??
          "Personne n'a répondu dans l'heure. Reprends avec ta recommandation, et dis que tu l'as prise faute de réponse.",
      )
    }

    case 'apercu': {
      const url = String(a.url ?? '').trim()
      /* Seulement du web. Un `file://` donnerait à une page le droit de lire le
         disque depuis notre fenêtre, et l'agent lit déjà les fichiers avec Read. */
      if (!/^https?:\/\//i.test(url)) {
        return texte("Refusé : seules les adresses http:// et https:// s'affichent.", true)
      }
      const titre = String(a.titre ?? '').trim()
      const vu = db.prepare('select id from apercu where ticket = ? and url = ?').get(TICKET, url)
      if (vu) {
        db.prepare('update apercu set titre = ?, ouvert_le = ? where id = ?').run(
          titre,
          maintenant(),
          vu.id,
        )
      } else {
        db.prepare(
          'insert into apercu (ticket, url, titre, phase, ouvert_le) values (?, ?, ?, ?, ?)',
        ).run(TICKET, url, titre, PHASE, maintenant())
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(maintenant(), TICKET)
      return texte(
        `C'est à l'écran, en onglet « ${titre || url} », à côté du ticket. L'utilisateur peut le fermer quand il veut.`,
      )
    }

    case 'appareil': {
      const android = a.plateforme === 'android'
      const outil = android ? 'serve-emu' : 'serve-sim'
      const nom = String(a.nom ?? '').trim()
      let brut = ''
      try {
        brut = execFileSync(
          'npx',
          ['-y', outil, '-d', ...(nom ? [nom] : [])],
          { encoding: 'utf8', timeout: 180000 },
        )
      } catch (e) {
        return texte(
          `${outil} n'a pas démarré : ${String(e?.stderr || e?.message || e).slice(0, 400)}`,
          true,
        )
      }
      /* Il annonce son adresse en JSON sur sa dernière ligne utile. On ne lit
         que ça : le reste est du bavardage de démarrage. */
      let dit = null
      for (const l of brut.split('\n').reverse()) {
        const t = l.trim()
        if (!t.startsWith('{')) continue
        try {
          dit = JSON.parse(t)
          break
        } catch {
          /* ligne qui commence par une accolade sans être du JSON */
        }
      }
      if (!dit?.url) return texte(`${outil} a démarré mais n'a pas dit où. Sortie : ${brut.slice(-400)}`, true)

      const titre = nom || (android ? 'Android' : 'Simulateur')
      const vu = db.prepare('select id from apercu where ticket = ? and url = ?').get(TICKET, dit.url)
      if (!vu) {
        db.prepare(
          'insert into apercu (ticket, url, titre, phase, ouvert_le) values (?, ?, ?, ?, ?)',
        ).run(TICKET, dit.url, titre, PHASE, maintenant())
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(maintenant(), TICKET)
      return texte(
        `L'appareil est à l'écran, en onglet « ${titre} ». Identifiant : ${dit.device ?? 'inconnu'}. C'est lui que tu passes à axe ou adb.`,
      )
    }

    case 'renvoyer': {
      const i = CHAINE.indexOf(PHASE)
      if (i <= 0) return texte("Il n'y a rien avant cette phase.", true)
      const avant = CHAINE[i - 1]
      const pourquoi = String(a.pourquoi ?? '').trim()
      if (pourquoi === '') return texte('Refusé : dis ce qui bloque. Un renvoi muet ne se traite pas.', true)
      db.prepare(
        `insert into amendment (ticket, cible, phase, session, texte, ecrit_le)
         values (?, 'plan', ?, ?, ?, ?)`,
      ).run(TICKET, PHASE, SESSION, `Renvoyé : ${pourquoi}`, maintenant())
      db.prepare('update ticket set phase = ?, updated_at = ? where id = ?').run(
        avant,
        maintenant(),
        TICKET,
      )
      return texte(
        `Le ticket repart en « ${NOMS[avant]} ». Ton travail s'arrête ici : la session qui reprend lira tes constats.`,
      )
    }

    case 'phase_done': {
      const t = lire()
      /* Une phase qui n'a rien produit n'a pas eu lieu, et la quitter mène en
         implémentation avec un plan vide. On refuse EN DISANT POURQUOI : un
         refus muet laissait l'agent croire qu'il avait passé la main, et c'est
         ce silence qui faisait qu'on ne pouvait pas compter sur cet outil. */
      const manque =
        PHASE === 'plan'
          ? String(t?.plan ?? '').trim() === '' && 'le plan est vide — écris-le avec plan_write'
          : PHASE === 'implement' || PHASE === 'review'
            ? resteAFaire(t)
            : String(t?.body ?? '').trim() === '' &&
              'le ticket est vide — écris-le avec ticket_write'
      if (manque) {
        return {
          content: [{ type: 'text', text: `Refusé : ${manque}. Le ticket reste dans ta phase.` }],
          isError: true,
        }
      }

      /* La déclaration est une ligne d'amendement, pas un drapeau : elle survit
         à l'extinction de l'atelier. Une phase déclarée finie pendant que
         l'écran était fermé passe à la réouverture. */
      db.prepare(
        `insert into amendment (ticket, cible, phase, session, texte, ecrit_le)
         values (?, 'fin', ?, ?, 'pret', ?)`,
      ).run(TICKET, PHASE, SESSION, maintenant())

      /* Et le ticket avance, ici, tout de suite. L'écran suit — il relit la base
         en continu — mais il ne décide plus : sans fenêtre ouverte, la phase
         changeait quand même de nom à l'écran et jamais en base. */
      const i = CHAINE.indexOf(PHASE)
      const suite = i >= 0 && i < CHAINE.length - 1 ? CHAINE[i + 1] : null
      if (suite && String(t?.phase ?? '') === PHASE) {
        db.prepare('update ticket set phase = ?, updated_at = ? where id = ?').run(
          suite,
          maintenant(),
          TICKET,
        )
      }
      db.prepare('update ticket set updated_at = ? where id = ?').run(maintenant(), TICKET)
      return texte(
        suite
          ? `Le ticket passe en ${NOMS[suite]}. Ton travail est fini : n'écris plus rien sur ce ticket, la session suivante prend le relais.`
          : "C'est noté : le ticket est au bout de sa chaîne.",
      )
    }

    default:
      return { content: [{ type: 'text', text: `Outil inconnu : ${name}` }], isError: true }
  }
})

await serveur.connect(new StdioServerTransport())
