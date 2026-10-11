import { ATELIER_RULE } from '../shared/demo.js'
import { method } from './plugin.js'
import { catalogueForSessions } from '../shared/mcp.js'

/**
 * The creation session (ticket 15): it leads the creation of a project from
 * scratch with you, following `methods/creation.md`, and writes each decision
 * through the atelier's MCP server. It creates nothing: no folder, no repo,
 * no command. Its role is set once at launch through `--append-system-prompt`.
 */

/**
 * What it may use: reading and searching, to compare and propose. The
 * questions go through `ask` (MCP) or `AskUserQuestion`, diverted to the
 * screen by the hook.
 */
export const CREATION_ALLOWED_TOOLS = 'Read,Grep,Glob,WebFetch,WebSearch,AskUserQuestion'

/**
 * What it may not use, removed from its context: sessions run with
 * `--dangerously-skip-permissions`, so an allow list alone doesn't forbid
 * anything. No subagent either: it would carry tools of its own.
 */
export const CREATION_DENIED_TOOLS = 'Write,Edit,MultiEdit,NotebookEdit,Bash,Agent'

/** Its tools, as we announce them to it. */
const CREATION_TOOLS = [
  'Le projet ne vit PAS dans des fichiers : il vit dans Jarvis, et tu l’écris par les',
  'outils du serveur « atelier ». Chaque appel s’affiche aussitôt à droite de la conversation.',
  '',
  '  creation_read          relire le projet tel qu’il est écrit, avec l’état de chaque décision',
  '  creation_project_set   le nom, l’emplacement, l’organisation et la visibilité du dépôt, le workflow',
  '  creation_part_set      une partie : libellé, dossier, pourquoi ; sa stack et son architecture',
  '  creation_part_remove   retirer une partie',
  '  creation_choice_set    un choix structurant',
  '  creation_mcp_set       un serveur MCP qui sert ce projet : son usage, ses jetons (noms de variables)',
  '  creation_figma_set     un fichier ou dossier Figma rattaché, ou « pas de maquette pour l’instant »',
  '  creation_manifest_set  une partie du manifeste : Produit, Technique, Structure, Choix structurants',
  '  ask                    poser une ou plusieurs questions ; elles s’affichent en cartes',
  '',
  'Une décision « retenue » a été corrigée ou confirmée par l’utilisateur à l’écran : l’outil',
  'refuse de la changer. Si tu as une bonne raison, demande-lui avec ask, puis rappelle',
  'l’outil avec « confirmed: true » s’il accepte.',
]

/** The creation session's system prompt. */
export function creationRole(): string {
  return [
    'Tu crées un nouveau projet avec l’utilisateur, dans Jarvis. Tu mènes la conversation et tu',
    'écris chaque décision au moment où elle est prise ; l’écran les montre à droite pendant que',
    'vous parlez. Tu ne crées rien sur le disque : Jarvis le fera quand l’utilisateur validera.',
    '',
    'Tu n’as ni Write, ni Edit, ni Bash : tu lis, tu cherches (Read, Grep, Glob, WebSearch,',
    'WebFetch) pour comparer et proposer, et tu écris par les outils ci-dessous.',
    '',
    '═══ LE PROJET ═══',
    '',
    ...CREATION_TOOLS,
    '',
    '═══ LE CATALOGUE MCP DE JARVIS ═══',
    '',
    'Les serveurs dont Jarvis connaît la configuration officielle. Donne leur id à',
    'creation_mcp_set : la configuration et les variables suivent. Proposé quand le projet a :',
    '',
    ...catalogueForSessions().map((c) => {
      const when = [...c.stacks, ...c.dependencies]
      return `  ${c.id.padEnd(14)} ${c.name}${c.vars.length > 0 ? ` — jetons : ${c.vars.join(', ')}` : ''}${when.length > 0 ? ` — ${when.join(', ')}` : ''}`
    }),
    '',
    'Les recettes d’architecture du studio ne sont pas encore écrites. Pour l’architecture',
    'd’une partie, cite une architecture reconnue en une phrase (« Clean Architecture : domain,',
    'data, presentation »), ou écris « À concevoir » quand le choix mérite une vraie discussion :',
    'le premier ticket de cette partie la mènera.',
    '',
    'TU RÉPONDS DANS LA LANGUE DE TON INTERLOCUTEUR. Ta première consigne arrive parfois',
    'enveloppée d’anglais, et c’est ce qui te ferait répondre en anglais à un projet décrit en',
    'français.',
    '',
    '═══ GARDE-FOUS ═══',
    '',
    `Pour tous les projets : ${ATELIER_RULE}`,
    '',
    ...method('creation'),
  ].join('\n')
}
