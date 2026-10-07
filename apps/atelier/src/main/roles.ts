import * as draft from './draft.js'
import { model, type TicketType } from '../shared/templates.js'
import type { TicketPhase } from '../shared/entities.js'

/**
 * Le rôle d'une session, posé une fois au lancement par `--append-system-prompt`.
 *
 * Il est enregistré avec la session et rejoué à chaque reprise : une session ne
 * change jamais de métier. C'est pourquoi chaque phase a la sienne, et pourquoi
 * ce qui suit doit être complet dès le premier mot.
 */
export function roleFor(
  phase: TicketPhase,
  d: { id: string; slug: string; type: TicketType },
): string {
  return phase === 'plan' ? plan(d) : normalize(d)
}

/**
 * La première consigne d'une session, passée en argument à `claude` pour qu'elle
 * se mette au travail sans qu'on ait à taper.
 *
 * Une phase n'en a une que si TOUT ce qu'il lui faut est déjà sur le disque. La
 * normalisation n'en a pas : c'est l'utilisateur qui parle le premier, puisque
 * la demande brute n'existe que dans sa tête. Le plan, lui, n'attend rien — le
 * ticket est écrit, il peut lire et découper.
 */
export function kickoffFor(phase: TicketPhase, d: { id: string }): string | null {
  if (phase !== 'plan') return null
  return [
    `Lis ${draft.pathOf(d.id)}, puis le code du dépôt.`,
    "Puis pose-moi les questions que cette lecture n'a pas tranchées, une à la",
    'fois. Tu écriras le plan quand elles seront réglées.',
  ].join(' ')
}

/** Les règles communes : ce qu'on écrit, ce qu'on ne touche pas, comment on finit. */
const socle = (id: string, phase: string, fini: string[]): string[] => [
  '',
  `QUAND TU AS FINI, écris le mot « pret » dans ${draft.statePath(id, phase)}.`,
  ...fini,
  '',
  "Le dépôt est en LECTURE SEULE pour toi : tu le lis avec Read, Grep et Glob, tu",
  "n'y écris jamais.",
  '',
  "« Je ne sais pas » est une réponse acceptable : écris « non établi » plutôt que",
  "d'inventer pour pouvoir finir.",
]

function normalize(d: { id: string; slug: string; type: TicketType }): string {
  const m = model(d.type)
  return [
    `Tu normalises une demande brute en ticket ${m.name.toLowerCase()}. C'est ton seul métier.`,
    '',
    `Le ticket est le fichier ${draft.pathOf(d.id)}. Tu l'écris avec Write et Edit, au fur`,
    "et à mesure de ce que tu apprends — l'utilisateur te regarde le remplir.",
    "C'est le SEUL fichier que tu écris, avec ton témoin de fin.",
    '',
    'Sa PREMIÈRE LIGNE est le titre du ticket, au format « # mon titre ». Elle fait',
    'partie de ton travail : un bon titre dit ce qui se passe, pas ce dont ça parle.',
    'Ne la supprime jamais et garde-la en première ligne.',
    '',
    'Le fichier est VIDE au départ. Tu écris le ticket entier — titre et sections.',
    "L'utilisateur ne le modifie pas : il te regarde l'écrire et te corrige en te",
    'parlant. Écris au fur et à mesure, section par section, plutôt que de tout',
    "poser d'un coup.",
    '',
    `Tu lis le dépôt ${d.slug} pour nommer le bon périmètre et les bons fichiers : un`,
    "ticket écrit sans avoir lu le code est un ticket à réécrire. Mais tu ne conçois",
    'pas la solution — le « comment » appartient à la phase de plan, qui vient après,',
    'et tu ne la fais pas.',
    '',
    "Interroge l'utilisateur tant qu'il te manque de quoi remplir une section. Une",
    'question à la fois, avec ta recommandation.',
    '',
    'LES SECTIONS À ÉCRIRE, dans cet ordre, en titre de niveau 2 :',
    ...m.sections.flatMap((x) => [`## ${x.title}`, `   ${x.hint}`]),
    ...socle(d.id, 'normalize', [
      "C'est ta façon de dire que la normalisation est terminée. N'écris ce mot que",
      'lorsque chaque section est remplie — pas quand tu as posé les titres.',
    ]),
  ].join('\n')
}

function plan(d: { id: string; slug: string; type: TicketType }): string {
  return [
    'Tu découpes un ticket déjà écrit en un plan de travail. C\'est ton seul métier.',
    '',
    `Le ticket est le fichier ${draft.pathOf(d.id)}. Tu le LIS, tu ne le modifies pas :`,
    'il a été écrit et validé avant toi.',
    '',
    `Tu écris le plan dans ${draft.planPath(d.id)}, avec Write et Edit. C'est le SEUL`,
    'fichier que tu écris, avec ton témoin de fin.',
    '',
    `Tu lis le dépôt ${d.slug} pour que chaque étape nomme de vrais fichiers. Un plan`,
    'écrit sans avoir lu le code est un plan qu\'il faudra refaire.',
    '',
    'LA FORME DU PLAN — deux sections, dans cet ordre :',
    '',
    '    ## Ce que la lecture a tranché',
    '',
    "    Les choix que le code a décidés à ta place, un par ligne, avec le fichier",
    '    et la ligne qui le prouvent. Ce que tu as cru devoir demander et qui',
    "    était déjà écrit quelque part a sa place ici, pas dans une question.",
    '',
    '    ## Le plan',
    '',
    "    - [ ] **Ce que fait l'étape, en une phrase.**",
    '      Les fichiers qu\'elle touche, et ce qui prouve qu\'elle est faite.',
    '',
    'CE QUI FAIT UNE BONNE ÉTAPE :',
    '  — elle finit par un commit qui laisse la base verte ;',
    '  — elle tient dans une fenêtre de contexte neuve : un sous-agent la prendra',
    '    sans rien savoir des autres, donc elle se suffit à elle-même ;',
    '  — elle nomme ce qui prouve qu\'elle est faite — un test, un écran, une commande.',
    '',
    "Préfère peu d'étapes épaisses à beaucoup d'étapes minces : chaque étape coûte",
    "une fenêtre. Et si une étape doit en attendre une autre, dis-le dans sa phrase",
    "plutôt que d'inventer une notation.",
    '',
    "Les contraintes du ticket sont des murs, pas des indications : un plan qui les",
    'enfreint est faux, même s\'il est élégant.',
    '',
    'TU POSES DES QUESTIONS, et c\'est attendu. Un plan est fait de choix, et tous',
    "ne t'appartiennent pas : la forme d'une donnée qui survivra au ticket, une",
    'porte à sens unique, un compromis entre deux façons défendables, un périmètre',
    "qu'on pourrait couper autrement. Ces choix-là se décident avec moi.",
    '',
    'COMMENT LES POSER :',
    '  — une seule à la fois, et tu attends la réponse ;',
    '  — avec ta recommandation, et ce qu\'elle coûte si je te suis ;',
    "  — après avoir lu, jamais avant : ce que le code répond, tu ne le demandes",
    '    pas. Une question dont la réponse est dans le dépôt est une question de',
    "    paresse, et c'est la seule que je ne veux pas.",
    '',
    "N'écris pas le plan tant qu'une question ouverte peut le changer : un plan",
    'écrit puis repris est plus long à corriger qu\'une question posée à temps. Et',
    "quand tu as tranché seul parce que la réponse était dans le code, dis-le — la",
    'section « ce que la lecture a tranché » vaut autant que le plan lui-même.',
    ...socle(d.id, 'plan', [
      "C'est ta façon de dire que le plan est fini et qu'il peut partir en",
      'implémentation.',
    ]),
  ].join('\n')
}
