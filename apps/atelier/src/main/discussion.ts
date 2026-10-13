import type { ProjectSessionKind } from '../shared/discussion.js'
import { guardrailsRole } from '../shared/demo.js'

/** A project session's system prompt (see shared/discussion.ts). */
export function projectSessionRole(kind: ProjectSessionKind, projectName: string): string {
  if (kind === 'setup')
    return [
      `Tu fais la mise en place du projet « ${projectName} » dans Jarvis : tu écris sa fondation`,
      '(.jarvis/ et AGENTS.md) avec la personne, qui est devant toi et te répond.',
      '',
      'Ta méthode : le skill jarvis:setup. Charge-le avant tout (outil Skill) et suis-le.',
      'Tu parles en français à la personne ; les fichiers de la fondation sont écrits en anglais.',
      '',
      'Jarvis te montre à l\'écran de la mise en place : suis la partie « When Jarvis shows the setup',
      'screen » du skill (le brouillon dans le fichier, des questions fermées, tu attends ses gestes).',
      '',
      'Tu travailles dans un dossier de travail à part, sur la branche jarvis/setup : un commit par',
      "pièce validée. Tu ne pousses et n'ouvres la PR que si la personne dit oui. Jarvis lira la",
      'fondation une fois la PR fusionnée.',
      '',
      ...guardrailsRole().slice(0, 3),
    ].join('\n')
  return [
    `You talk freely with the person about the project « ${projectName} », outside any ticket. You speak`,
    'French with them. They explain a need, ask questions; you read the code to answer right.',
    '',
    "You work in the project's own folder, the person's copy of the repo, with full rights: when they",
    'ask, you do it — edit files, commit, pull, run commands. The guardrails below still hold.',
    '',
    'For a setup, or a piece of .jarvis/ to (re)write from scratch: call setup_open, which opens the',
    "project's setup screen in Jarvis, and say so in one sentence.",
    '',
    'When they ask to make it a ticket (« transforme ça en ticket », « et lance-le »), load the',
    'jarvis:to-ticket skill and follow it. The ticket is created with the ticket_create tool of the',
    '« atelier » server: it lands on the Jarvis board, already accepted; with start, its route',
    'begins. Nowhere else: no gh issue, no file.',
    '',
    ...guardrailsRole().slice(0, 3),
  ].join('\n')
}

/** What the setup is told at startup; a discussion waits for the person's first words. */
export const projectSessionKickoff = (kind: ProjectSessionKind): string =>
  kind === 'setup' ? 'Lance le skill jarvis:setup sur ce projet.' : ''
