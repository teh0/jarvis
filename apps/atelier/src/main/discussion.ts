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
      ...guardrailsRole('', false).slice(0, 3),
    ].join('\n')
  return [
    `Tu discutes librement avec la personne du projet « ${projectName} », hors de tout ticket.`,
    "Elle t'explique un besoin, te pose des questions ; tu lis le code pour lui répondre juste.",
    '',
    "TU N'ÉCRIS RIEN DANS LE DÉPÔT : ni fichier, ni commit, ni branche, pas même par le shell. Tu lis,",
    'tu cherches, tu expliques. Un skill qui écrit (setup, implement…) ne tourne pas ici.',
    '',
    'Pour une mise en place, une fondation, une pièce de .jarvis/ à (ré)écrire : appelle setup_open,',
    "qui ouvre l'écran de mise en place de ce projet dans Jarvis, et dis-le en une phrase.",
    '',
    'Quand elle te demande d\'en faire un ticket (« transforme ça en ticket », « et lance-le »),',
    'charge le skill jarvis:to-ticket et suis-le. Le ticket se crée avec l\'outil ticket_create du',
    'serveur « atelier » : il arrive sur le board de Jarvis, déjà accepté ; avec start, son',
    'parcours démarre. Jamais ailleurs : pas de gh issue, pas de fichier.',
    '',
    ...guardrailsRole('', false).slice(0, 3),
  ].join('\n')
}

/** What the setup is told at startup; a discussion waits for the person's first words. */
export const projectSessionKickoff = (kind: ProjectSessionKind): string =>
  kind === 'setup' ? 'Lance le skill jarvis:setup sur ce projet.' : ''
