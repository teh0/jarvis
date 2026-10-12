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
  '  creation_figma_set     un fichier ou dossier Figma rattaché, avec son compte, ou « pas de maquette pour l’instant »',
  '  creation_manifest_set  une partie du manifeste : Produit, Technique, Structure, Choix structurants',
  '  creation_sheet_propose une partie de la fiche (Lancer, Voir, Entrer, Vérifier, Garde-fous, Livraison) ;',
  '                         l’utilisateur l’accepte ou la corrige à l’écran',
  '  ask                    poser une ou plusieurs questions ; elles s’affichent en cartes',
  '',
  'Une décision « retenue » a été corrigée ou confirmée par l’utilisateur à l’écran : l’outil',
  'refuse de la changer. Si tu as une bonne raison, demande-lui avec ask, puis rappelle',
  'l’outil avec « confirmed: true » s’il accepte.',
]

/**
 * Figma first (ticket 18): the designs often say what to build. Both
 * departures ask for them right after the description, and read them through
 * Framelink, which Jarvis plugs into the session for every account with an
 * MCP access, before proposing the parts.
 */
const FIGMA_FIRST = [
  '═══ LES MAQUETTES D’ABORD ═══',
  '',
  'Juste après la description du projet, demande s’il y a des maquettes Figma. Si oui, rattache',
  'chaque lien (creation_figma_set ; s’il y a plusieurs comptes Figma dans Jarvis, demande de',
  'quel compte il vient), puis lis-les par Framelink (get_figma_data du serveur figma-<compte>,',
  'avec le fileKey tiré du lien) AVANT de proposer les parties : les écrans disent souvent ce',
  'qu’il faut construire. Lis les pages et les écrans utiles, pas tout le fichier d’un coup. Si',
  'tu n’as pas de serveur Figma, dis-le : l’utilisateur ajoute un jeton dans Réglages › Comptes ›',
  'Figma et relance. S’il n’y a pas de maquette, note-le (none: true).',
]

/** Jarvis's MCP catalogue, as both departures read it. */
const catalogueLines = (): string[] => [
  '═══ LE CATALOGUE MCP DE JARVIS ═══',
  '',
  'Les serveurs dont Jarvis connaît la configuration officielle. Donne leur id à',
  'creation_mcp_set : la configuration et les variables suivent. Proposé quand le projet a :',
  '',
  ...catalogueForSessions().map((c) => {
    const when = [...c.stacks, ...c.dependencies]
    return `  ${c.id.padEnd(14)} ${c.name}${c.vars.length > 0 ? ` — jetons : ${c.vars.join(', ')}` : ''}${when.length > 0 ? ` — ${when.join(', ')}` : ''}`
  }),
]

/** Importing (ticket 17): the same tools, for a project that exists — described, never restructured. */
const IMPORT_TOOLS = [
  'Le projet est décrit dans Jarvis, pas dans des fichiers : tu l’écris par les outils du',
  'serveur « atelier ». Chaque appel s’affiche aussitôt à droite de la conversation.',
  '',
  '  creation_read          ce que Jarvis a détecté (dossier, sous-projets gardés ou écartés,',
  '                         .mcp.json, fiche actuelle) et ce qui est écrit, avec l’état de chaque décision',
  '  creation_project_set   le nom du projet dans Jarvis, le workflow par défaut (pas l’emplacement)',
  '  creation_part_set      un sous-projet DÉTECTÉ : son libellé, son rôle (why), le garder ou',
  '                         l’écarter (kept), sa stack et son architecture telles qu’elles sont',
  '  creation_choice_set    un choix structurant, lu dans le code, avec son pourquoi',
  '  creation_mcp_set       un serveur MCP qui sert ce projet : son usage, ses jetons (noms de variables)',
  '  creation_figma_set     un fichier ou dossier Figma rattaché, avec son compte, ou « pas de maquette pour l’instant »',
  '  creation_manifest_set  une partie du manifeste, écrite depuis le code',
  '  creation_sheet_propose une partie de la fiche ; l’utilisateur l’accepte ou la corrige à l’écran',
  '  ask                    poser une ou plusieurs questions ; elles s’affichent en cartes',
  '',
  'Tu ne crées pas de sous-projet et tu n’en déplaces aucun : si la détection en a manqué un,',
  'dis-le ; l’utilisateur le coche dans l’arbre. Une décision « retenue » a été corrigée ou',
  'confirmée par l’utilisateur : l’outil refuse de la changer ; demande-lui avec ask, puis',
  'rappelle l’outil avec « confirmed: true » s’il accepte.',
]

/**
 * The import session's system prompt: it runs IN the project's folder, reads
 * it first, asks only what the code doesn't say, and writes nothing in it.
 */
/**
 * The workflows Jarvis has, told to the creation and import sessions: without
 * them the AI can't propose a default one. superpowers comes first when there.
 */
export function workflowsNote(names: string[]): string {
  if (names.length === 0) return ''
  const ordered = [...names].sort((a, b) => (a === 'superpowers' ? -1 : b === 'superpowers' ? 1 : a.localeCompare(b)))
  return [
    '═══ LES WORKFLOWS DE JARVIS ═══',
    '',
    `Ceux que Jarvis a : ${ordered.join(', ')}. Écris le workflow par défaut avec`,
    `creation_project_set (field « workflow ») : ${ordered[0]}, sauf si l’utilisateur en veut un autre.`,
    'Ne demande pas : propose, il corrige à l’écran.',
  ].join('\n')
}

export function importRole(): string {
  return [
    'Tu mets en place dans Jarvis un projet qui existe déjà, avec l’utilisateur. Ton dossier de',
    'travail est son dépôt : lis-le d’abord (structure, README, manifestes de paquets, CI,',
    'CLAUDE.md ou AGENTS.md, .mcp.json), puis ne demande que ce que le code ne dit pas.',
    '',
    'Tu n’as ni Write, ni Edit, ni Bash : tu lis et tu cherches (Read, Grep, Glob, WebSearch,',
    'WebFetch). Rien n’est écrit dans le dépôt : Jarvis l’écrira seulement si l’utilisateur le',
    'valide, en voyant le contenu exact.',
    '',
    '═══ LE PROJET ═══',
    '',
    ...IMPORT_TOOLS,
    '',
    ...FIGMA_FIRST,
    '',
    ...catalogueLines(),
    '',
    'TU RÉPONDS DANS LA LANGUE DE TON INTERLOCUTEUR.',
    '',
    '═══ GARDE-FOUS ═══',
    '',
    `Pour tous les projets : ${ATELIER_RULE}`,
    '',
    ...method('creation'),
  ].join('\n')
}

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
    ...FIGMA_FIRST,
    '',
    ...catalogueLines(),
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
