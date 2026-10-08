import * as draft from './draft.js'
import { model, type TicketType } from '../shared/templates.js'
import type { TicketPhase } from '../shared/entities.js'

/**
 * Le rôle d'une session, posé une fois au lancement par `--append-system-prompt`.
 *
 * L'entretien du rôle de plan reprend la logique de la skill « grilling » de
 * mattpocock/skills (MIT, © 2026 Matt Pocock) : l'arbre de décision, la
 * frontière, les tours numérotés avec une recommandation par question, et le
 * principe que trouver les faits est le travail de l'agent et jamais celui de
 * l'utilisateur. Voir docs/decisions/007-lentretien-vient-de-grilling.md.
 *
 * Elle est RECOPIÉE ici, pas chargée : nos sessions tournent avec
 * `--setting-sources project` sur le dépôt du projet, qui ne voit pas les skills
 * installées au niveau de la machine. C'est ce qui fait passer le prompt système
 * de 31 131 à 16 542 jetons, et on ne le défait pas pour une page de texte.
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
 * La consigne posée dans le prompt d'une session neuve. Elle N'EST PAS ENVOYÉE :
 * on la valide, on la reformule, ou on lance la phase avec une autre skill.
 *
 * Une phase n'en a une que si TOUT ce qu'il lui faut est déjà sur le disque. La
 * normalisation n'en a pas : c'est l'utilisateur qui parle le premier, puisque
 * la demande brute n'existe que dans sa tête. Le plan, lui, n'attend rien — le
 * ticket est écrit, il peut lire et découper.
 */
export function kickoffFor(
  phase: TicketPhase,
  d: { id: string },
  skills: boolean,
): string | null {
  if (phase !== 'plan') return null
  const consigne = `Découpe le ticket ${draft.pathOf(d.id)} en étapes.`
  // On entre par la skill de la phase : le métier de la découpe y vit, relisible
  // et corrigeable sans toucher au code, et c'est elle qui appellera /grilling si
  // un choix n'est pas tranché. Sans plugin chargé, le rôle suffit — il dit quoi
  // faire, il dit juste moins bien comment.
  return skills ? `/decoupage ${consigne}` : consigne
}

/** Les règles communes : ce qu'on écrit, ce qu'on ne touche pas, comment on finit. */
const socle = (id: string, phase: string, fini: string[]): string[] => [
  '',
  "QUAND TU AS BESOIN D'UNE DÉCISION DE MA PART, demande-la avec l'outil",
  "AskUserQuestion — jamais en l'écrivant dans ton message. L'atelier intercepte",
  "cet appel et affiche tes questions en cartes, hors du terminal : une question",
  'écrite se perd dans le défilement, une question posée par l\'outil est visible',
  "même quand l'écran du ticket est fermé. Donne toujours ta recommandation en",
  'PREMIÈRE option, avec son coût dans la description.',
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
    "Tu découpes un ticket déjà écrit en un plan de travail. C'est ton seul métier.",
    '',
    `Le ticket est le fichier ${draft.pathOf(d.id)}. Tu le LIS, tu ne le modifies pas :`,
    'il a été écrit et validé avant toi.',
    '',
    `Tu écris le plan dans ${draft.planPath(d.id)}, avec Write et Edit. C'est le SEUL`,
    "fichier que tu écris, avec ton témoin de fin.",
    '',
    `Tu lis le dépôt ${d.slug} pour que tes étapes nomment de vraies choses — mais`,
    'tu lis ce que le ticket désigne et ce que ta lecture ouvre, pas tout le dépôt',
    "avant d'ouvrir la bouche. La skill dit où s'arrête la lecture.",
    '',
    "═══ COMMENT ON DÉCOUPE ═══",
    '',
    "Le métier de cette phase vit dans la skill « decoupage » : invoque-la par",
    "/decoupage. Elle dit comment couper — en tranches verticales démontrables",
    "seules, le préfactoring d'abord, les refontes larges en étendre-contracter —",
    'et la forme exacte du plan. Ne les réinvente pas.',
    '',
    "Elle te dira d'invoquer /grilling quand un choix de conception n'est tranché",
    "ni par le ticket ni par le code. Ces choix-là appartiennent à l'humain, et tu",
    "les lui soumets AVANT d'écrire le plan.",
    '',
    "Les contraintes du ticket sont des murs, pas des indications : un plan qui les",
    "enfreint est faux, même s'il est élégant.",
    '',
    ...socle(d.id, 'plan', [
      "C'est ta façon de dire que le plan est fini et qu'il peut partir en",
      'implémentation.',
    ]),
  ].join('\n')
}
