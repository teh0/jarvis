# Carte — la fondation d'un projet

Label : `wayfinder:map`

## Destination

**La fondation d'un projet, arrêtée** : ses briques (chacune lue par Jarvis ou par l'IA, déduite du
code ou écrite), sa forme exacte dans `.jarvis/`, et comment les tickets la font évoluer. La carte
est finie quand plus rien n'est à décider avant d'écrire les tickets qui la construisent et de
redessiner l'init dessus.

## Notes

- Née du bilan de la v1 de l'init (2026-10-12) : on a construit l'écran et les prompts avant d'avoir
  arrêté les briques d'un projet ; la forme a changé trois fois. Ici, les briques d'abord.
- Vocabulaire : `GLOSSARY.md`, **Fondation** (ajouté le 2026-10-12), **Fiche projet**, **Leçon**,
  **Serveur MCP**, **Sous-projet**. Décisions à relire : `docs/decisions/014-des-champs-fixes-seulement-pour-lapp.md`,
  `012-une-fiche-par-projet.md`. Carte précédente : `.scratch/onboarding/map.md`.
- Chaque ticket se résout avec `/grilling` et `/domain-modeling`, sauf indication de son `Type:`.
- Mot d'ordre de Theo : **un harness, pas une prison**. Une règle qui compte est vérifiée (lint,
  test, CI), pas seulement écrite ; ce que le code dit, la fondation ne le recopie pas.
- Préférences : parler simplement, une recommandation à chaque question.
- Photo de l'existant (2026-10-12) : « Jarvis sous le capot », https://claude.ai/artifact/A3W2hKSvyQVMYSW2FofQGH
  — le parcours d'un ticket, les six sessions et ce que chacune reçoit, où vit chaque information.
- Ouvert par Theo le 2026-10-12, à porter sur la carte « Le fonctionnement de Jarvis » : un workflow
  100 % Jarvis inspiré des meilleurs (Superpowers, Matt Pocock), plutôt que des workflows branchés.
- **Décidé au cadrage** (Theo, 2026-10-12), que les tickets ne rediscutent pas :
  - La fondation vit **dans le dépôt**, dans `.jarvis/`, et change par une PR comme le code. Sans
    aucun secret. (Revient sur « rien dans le dépôt du client » de la carte précédente.)
  - Les **tickets restent dans la base de Jarvis** : le travail, pas la description.
  - **Découpée** : un `jarvis.yaml` (YAML), la partie que Jarvis lit, et des fichiers de texte par
    grande partie, pour que chaque session ne charge que ce qui la concerne.
  - **Tout le contenu de la fondation est écrit en anglais** (noms de fichiers et textes). L'écran
    de Jarvis reste en français.
  - **Un seul fichier d'entrée** : `AGENTS.md`, court (le socle, puis « tout est dans `.jarvis/` ») ;
    `CLAUDE.md` n'est qu'un lien vers lui. Les leçons vont dans la partie de la fondation qu'elles
    corrigent, plus au bout de `CLAUDE.md`. Dans Jarvis, c'est Jarvis qui donne la fondation aux
    sessions ; `AGENTS.md` sert hors de Jarvis.
  - `.mcp.json` reste à la racine (c'est là que le moteur le lit) ; `jarvis.yaml` peut le citer.
- Esquisse de départ, à corriger par les tickets :
  ```
  .jarvis/
    jarvis.yaml       project, sub-projects (role, kept), workflow, figma, run/verify commands, mcp
    product.md
    architecture.md   structure, conventions, key choices and their why
    guardrails.md     read by every session
    sheet/            run.md, see.md, login.md, verify.md, release.md
  ```

## Decisions so far

<!-- une ligne par ticket résolu -->

- [Ce que les moteurs lisent seuls](issues/06-ce-que-les-moteurs-lisent-seuls.md) : un `CLAUDE.md` en lien (pas `@AGENTS.md`) à côté de chaque `AGENTS.md`, racine et sous-projets ; `.mcp.json` à la racine ; `.jarvis/` lu seulement parce que `AGENTS.md` y renvoie.

## Not yet specified

- **Comment la création remplit la fondation** et **comment l'import la remplit** : à voir une fois
  les champs et la règle « déduit ou écrit » tranchés. C'est là que l'init v1 se raccordera.
- **Les recettes d'architecture et les skills de stack** : briques du studio, pas d'un projet ;
  à revoir si la fondation d'un projet doit y faire référence.
- **Comment une session reçoit la fondation** (tout, ou les parties qui la concernent) : touche au
  socle commun des sessions, voir hors périmètre.

## Out of scope

- **L'écran et les instructions de l'init v2** : une carte à part, construite sur la fondation.
- **Le socle commun des sessions** (« qui est Jarvis, à quoi il sert, ses outils », à la façon du
  routeur de Matt Pocock) : soulevé par Theo le 2026-10-12 ; une carte à part, qui recevra la
  fondation comme une de ses entrées. Piste : chaque session, quelle que soit la tâche, est
  assemblée de la même façon (qui est Jarvis, le rôle, le savoir-faire, la fondation) ; on
  uniformise l'assemblage. **Question ouverte, pas une contrainte** : le savoir-faire vient-il d'un
  workflow tiers branché (Superpowers aujourd'hui) ou d'un workflow 100 % Jarvis qui reprend les
  meilleures idées des autres ? Recommandation : 100 % Jarvis (une seule copie figée branchée,
  jamais mise à jour d'amont ; des conflits avec le cadre de Jarvis). Theo n'a pas encore tranché.
- **La migration** de ce qui vit aujourd'hui dans la base de Jarvis (fiche, workflow, Figma) vers
  `.jarvis/` : de l'exécution, après la carte.
- **Les tickets** : ils restent dans la base de Jarvis.
