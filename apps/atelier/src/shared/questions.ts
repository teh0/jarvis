import type { Ask } from './entities.js'

/**
 * UNE QUESTION N'EXISTE QUE TANT QUE SA SESSION TOURNE.
 *
 * Ce qui attend la réponse — le hook d'`AskUserQuestion` ou l'outil `demander`
 * — est un processus de la session : arrêtée (bouton, kill externe, crash), plus
 * personne n'écoute. Le fichier de la question, lui, peut rester ; l'afficher
 * avec « Répondre », c'est faire répondre dans le vide et laisser le ticket
 * « t'attend » à tort. Constaté le 2026-10-10 sur une démo tuée de l'extérieur.
 *
 * La règle se lit sur la base, pas sur le terminal : une session close
 * (`ended_at` posé) a fini, quelle que soit la façon dont elle s'est arrêtée.
 * Une question sans session connue reste : on ne sait pas qu'elle est morte.
 */
export function questionsVivantes(
  asks: readonly Ask[],
  sessionsCloses: ReadonlySet<string>,
): { vivantes: Ask[]; mortes: Ask[] } {
  const vivantes: Ask[] = []
  const mortes: Ask[] = []
  for (const a of asks) (a.session && sessionsCloses.has(a.session) ? mortes : vivantes).push(a)
  return { vivantes, mortes }
}
