# 022 · La fondation s'écrit les mains dans le code

**Remplacée en partie par [025](025-une-piece-un-skill.md)** (2026-10-15) : la mise en place interroge dès le départ, chaque pièce a son skill. **Adoptée** le 2026-10-13. Allège la mise en place de [018](018-lia-deduit-la-fondation-prescrit.md)
et rend l'architecture et le glossaire de [020](020-le-developpement-sur-le-ddd.md) progressifs.

## Le problème
La mise en place écrivait neuf pièces d'un coup : sous-projets, garde-fous, produit, glossaire,
architecture, connexion, livraison, ménage, `AGENTS.md`. Sur Basta, une bonne part était devinée
avant le premier ticket — des garde-fous déduits, une connexion passée faute de compte lisible, une
livraison jamais éprouvée. « C'est vraiment quand tu as les mains dans le cambouis que Jarvis
rédigera bien les garde-fous » (Theo).

## La décision
**La mise en place écrit quatre pièces** : les sous-projets (`jarvis.yaml`, avec le lancement et
la commande de vérification, que la démo et `verify` utilisent), le produit, le ménage et
`AGENTS.md`.

**Le reste s'écrit au premier besoin, par l'étape qui le rencontre**, à partir d'un vrai cas :

| Pièce | Qui l'écrit |
|---|---|
| `guardrails.md` | l'étape Fondation, quand un ticket a touché quelque chose qui peut nuire à la prod ou aux utilisateurs |
| `architecture.md` | l'étape Fondation, au premier ticket qui donne forme au code (le domaine modèle) |
| `glossary.md` | le plan, avec `domain-modeling`, au premier mot qui manque |
| `sign-in.md` | la première démo qui doit se connecter |
| `release.md` | la première livraison |

**Jusque-là, les garde-fous du studio tiennent toutes les sessions** (`guardrails.md` à la racine
du plugin), dont deux règles ajoutées pour l'occasion : les utilisateurs en prod d'abord, hors comptes
de test ; et savoir où l'on écrit — en doute, c'est la prod.

**Une exception** : les règles que l'équipe a déjà écrites dans le dépôt (un `CLAUDE.md`, l'ancienne
factory) sont du vécu, pas une devinette ; la mise en place les reprend telles quelles, source citée.

## Ce qu'on accepte
- Le premier ticket d'un projet tourne avec les seuls garde-fous du studio. Ils sont écrits pour
  ça : génériques, et prudents par défaut.
- La page d'un projet montre des pièces vides au début. Elles se remplissent ticket après ticket.
