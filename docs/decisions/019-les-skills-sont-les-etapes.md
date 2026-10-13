# 019 · Les skills sont les étapes, Jarvis est le chef d'orchestre et l'écran

> **En partie remplacée** par [023](023-la-session-porte-le-ticket.md) : les skills restent les étapes, mais c'est la session, plus Jarvis, qui les enchaîne.

**Adoptée à l'essai.** 2026-10-12. Précise [017](017-le-parcours-une-session-par-etape.md) et le
met en œuvre (branche `feat/parcours`). La pratique dira si elle tient.

## Le problème
017 a décidé le parcours (une session neuve par étape) sans dire où vit la logique qui enchaîne
les étapes. Deux familles existent : celle de Superpowers, où l'IA enchaîne guidée par les skills,
dans une seule session ; celle des outils à interface, où un programme lance les sessions l'une
après l'autre. Theo veut que tout se suive dans l'interface, et que la chaîne ne soit écrite qu'à
un endroit.

## La décision
- **Les skills sont les étapes.** Un skill fait son étape et rend un verdict (outil MCP
  `verdict`) ; il ne sait jamais ce qui vient après lui. Il marche seul dans un terminal, hors de
  Jarvis. Tout ce qu'il lit est écrit (le ticket, la fondation, le plan), jamais « ce qu'on s'est
  dit plus haut ».
- **Jarvis enchaîne en code**, d'après **une seule table**, `chain.yaml` à la racine du plugin :
  `plan` → `implement` → (`verify` lancé par Jarvis) → `review` → `foundation` → démo, avec les
  retours (« À corriger » deux fois au plus, une démo ratée une fois) et les attentes. Le code de
  Jarvis ne porte jamais de méthode de travail. Pesé contre un skill qui mènerait toute la chaîne
  en sous-agents : l'écran saurait moins bien l'état, pas de vrai terminal par étape, une IA peut
  sauter une étape, et un sous-agent qui en lance un autre ne marche qu'en tâche de fond.
- **Chaque étape a son onglet**, sa vue lisible, son modèle, son coût. Une étape finie se relit,
  elle ne se relance pas d'un clic sur son onglet ; « Lancer » reprend le parcours quand il attend.
- **La reprise est mécanique** : tout l'état vit dans le ticket et le dossier de travail. Au
  redémarrage, Jarvis relance l'étape sans verdict ; une étape qui plante est relancée une fois,
  puis le ticket attend. Aucune session ne supervise.
- **Jarvis prouve lui-même** ce qui peut l'être : `install` à la création du dossier de travail,
  `verify` entre le code et la relecture (rouge : retour au code une fois, puis attente), d'après
  `.jarvis/jarvis.yaml`.
- **Les questions passent d'abord par l'agent `answerer`**, qui répond quand c'est écrit et
  remonte le reste en cartes.
- **Deux sessions de projet**, hors ticket : la **discussion libre** (lecture seule, « transforme
  ça en ticket (et lance-le) » crée un ticket déjà accepté par `to-ticket`), et la **mise en place**
  (le skill `setup` écrit la fondation avec Theo, sur la branche `jarvis/setup`).
- **Un projet dans Jarvis n'a que le workflow Jarvis** (Theo, 2026-10-12, après la mise en place de
  Basta) : deux workflows ne cohabitent pas (016). La mise en place retire la configuration des
  autres (le bloc « Agent skills » et `docs/agents/` de Matt, Superpowers, Spec-Kit, Ruflo, leurs
  skills et hooks dans `.claude/`), dans un commit à part que Theo valide ; garder un autre
  workflow, c'est ne pas utiliser Jarvis sur ce projet.

## Ce que ça change
- Plus de fiche de workflow ni de copie figée pour les nouveaux tickets ; les anciens gardent leur
  session « workflow », lue comme avant.
- La fiche du projet en base ne sert plus qu'aux projets sans fondation.
- Une étape s'ajoute en écrivant son skill et une ligne de `chain.yaml`, plus une ligne de code
  pour son nom (`ROUTE_STEPS`).
