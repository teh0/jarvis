# Le skill cleanup, essayé sur de vraies demandes

Type: prototype
Status: resolved
Blocked by:

## Question

Écrire `skills/triage/SKILL.md` (en anglais), en partant de `methods/cleanup.md` et du `/triage` de
Matt Pocock, et le lancer seul dans un terminal Claude sur 3 ou 4 vraies demandes de support d'un
projet du studio. Juger sur les transcripts : le ticket sorti est-il prêt (type, critères, preuve
attendue) ? Combien de questions, et lesquelles l'`answerer` aurait pu prendre ? Ce qui se décide
ici : la forme d'un skill de Jarvis (longueur, ce qu'il lit, ce qu'il écrit, comment il s'arrête),
qui servira de modèle aux suivants.

## Answer

Theo, 2026-10-12 :

- **Le nom : `cleanup`, pas `triage`.** L'entrée reste une mise au propre rapide : pas de code lu,
  pas de question, pas de critère inventé. Ce que fait le `/triage` de Matt (lire le code, chercher si
  c'est déjà fait, les critères et la preuve, « il manque une info », « pas pour l'IA ») va dans `plan`.
- **Écrit** : `skills/cleanup/SKILL.md` (commit `3f93639`), depuis `methods/cleanup.md`. Pas encore
  déclaré dans `.claude-plugin/plugin.json` : Jarvis ne l'utilise pas avant le câblage.
- **Essayé** sur la seule vraie demande en base (Basta n°1, une capture sans texte), seul, en
  `claude -p --plugin-dir` : skill appelé, image lue, aucun code lu ; 10 s, 4 tours, 0,26 $. Ticket
  jugé prêt par Theo, presque identique à celui du nettoyage actuel, sans « Quand c'est réglé »
  inventé.
- **La forme d'un skill de Jarvis**, modèle des suivants : environ 80 lignes, en anglais, écrit dans
  la langue de la demande ; ce qu'il ne fait pas d'abord ; le tableau « ce que tu vas te dire » ;
  **il marche seul** : l'outil de Jarvis s'il est là (`ticket_write`, `phase_done`), sinon son
  dernier message. Le rôle dit où ranger le résultat, le skill dit quoi produire.
- **À revoir au câblage** : un modèle plus léger pour `cleanup` (0,26 $ est cher pour une mise au propre).
- Les demandes suivantes serviront d'essais au fil de l'eau (`retro`).
