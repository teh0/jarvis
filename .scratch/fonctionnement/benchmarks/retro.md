# Benchmark — `retro`

Lus en entier : Matt `engineering/retro` ; Superpowers `diagnosing-superpowers` (SKILL, prompts des
sept analystes, références, gabarits) ; Matt `handoff`.

| Source | Ce qu'elle fait | Ce qu'on reprend | Ce qu'on laisse, et pourquoi |
|---|---|---|---|
| Matt `retro` | Lit la session, cherche des améliorations de l'environnement par catégorie (navigation, contrôles automatiques, règles de relecture, `AGENTS.md`, économie d'outils, no-ops, accès à l'information), les présente par gravité | Les catégories, traduites chez nous (formulation d'un skill, règle de fondation manquante, outil manquant, contrôle automatique) ; un contrôle plutôt qu'une phrase quand l'erreur est mécanique ; la règle de style va à `review`, pas à `implement` (moins de pression de contexte) | La liste ouverte de candidats : on veut **une** cause racine et **une** correction, la plus petite |
| Superpowers `diagnosing-superpowers` | Cadre le problème avec l'humain, localise les transcripts, sept analystes en parallèle, chaque constat cité `chemin:ligne`, rapport, issue GitHub ; interdit de proposer un correctif | **Pas de citation, pas de constat** ; les chiffres viennent du transcript ; lire les transcripts sans les déverser (mesurer, extraire par ligne) ; distinguer la voix de Theo des sorties d'outils ; lecture seule sur les transcripts | L'interdiction de corriger : chez nous le système est le nôtre, la retro **propose** le diff. Les sept analystes, le paquet nettoyé, l'issue : trop lourd pour un ticket ; on lit le ticket qui dit déjà où ça a dérapé |
| Superpowers, l'entretien d'abord | Pas d'analyse avant un énoncé du problème validé | Partir d'un énoncé : ce qui était attendu, ce qui s'est passé ; le ticket et sa question le donnent souvent, sinon une question | L'entretien obligatoire : un ticket déjà marqué « a dérapé » est un énoncé suffisant |
| Matt `handoff` | Ne recopie pas ce qui vit ailleurs | Le rapport renvoie au transcript et au ticket par chemin, sans les recopier | Le reste |

**Conclusion** : la rigueur de preuve de Superpowers, la grille de Matt, mais une seule cause racine et un seul diff proposé, jamais sur le code du produit.
