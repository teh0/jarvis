# Architecture et standards par stack : ce que font les autres frameworks (octobre 2026)

Question : comment les frameworks de dev IA posent-ils l'architecture et les règles de code par stack, et comment écrire et entretenir nos packs sans y passer nos journées ?

Réponse courte : **personne ne livre ce qu'on veut faire** (stack + architecture + linter qui vérifie + MCP). Les frameworks de méthode (Agent OS, Kiro, BMAD, Spec-Kit) gèrent des documents génériques que personne ne vérifie. Les éditeurs de stacks livrent des skills et un MCP, sans règles d'import. Le seul à fermer la boucle est un skill de Matt Pocock : des règles, un linter, et la preuve que le linter bloque. Nos packs combinent ces deux moitiés.

## 1. Tableau

| Framework | Où vivent les règles | Qui les choisit | Comment l'agent les reçoit | Vérifiées par une machine ? | Par stack ou générique |
|---|---|---|---|---|---|
| **Agent OS v3** | `agent-os/standards/<dossier>/*.md` + `index.yml` | L'IA les extrait du code (`/discover-standards`), l'humain valide une par une | À la demande : `/inject-standards` choisit 2 à 5 fichiers via l'index, ou les cite dans un plan ou un skill | Non | Générique. Des « profils » par stack, avec héritage (`config.yml`), installés par script et resynchronisés depuis le projet (`sync-to-profile.sh`) |
| **Kiro** | `.kiro/steering/` : `product.md`, `tech.md`, `structure.md` + fichiers libres | Générés par l'IA (« Generate Steering Docs »), retouchés par l'humain | `always`, `fileMatch` (glob), `manual`, `auto` (sur description) | Non | Générique |
| **BMAD (v6/v7)** | « Architecture spine » : décisions `AD-n` (Binds / Prevents / Rule), conventions, stack | L'architecte (IA) fait accoucher l'humain des décisions (mode coaching par défaut) | Lu par les étapes spec, ticket et build, dans le dossier de l'initiative | **En partie** : `lint_spine.py` vérifie la forme du document (placeholders, IDs, champs, versions épinglées), pas le code | Générique. Les anciens « expansion packs » v4 (jeu Unity, Godot…) sont devenus des modules |
| **Spec-Kit** | `.specify/memory/constitution.md` (principes, versionnée en semver) | L'humain, aidé par `/constitution` | Le plan contient un « Constitution Check » bloquant, refait après le design | Non, sauf extensions communautaires (`architecture-guard`, `blueprint-index` avec garde CI) | Générique. Des presets empilables par priorité |
| **Matt Pocock** | Vocabulaire (`codebase-design`), ADR dans `docs/adr/`, `GLOSSARY.md` | L'humain, au fil d'une séance de questions (grilling) | Skills chargés à la demande. Une ligne dans `AGENTS.md` pointe vers le README des règles | **Oui** : `setup-ts-deep-modules` installe dependency-cruiser et doit observer passe → échec → passe | TypeScript seulement |
| **Superpowers** | Rien sur l'architecture par stack. Une checklist générique dans le relecteur, « Architecture: » dans les plans | — | — | — | Générique. Une règle utile : « si c'est vérifiable par regex ou validation, automatise-le » |
| **Cursor** | `.cursor/rules/*.mdc`, `AGENTS.md` imbriqués | L'humain, ou copiés depuis la communauté | `alwaysApply`, `globs`, choix par l'agent sur description, `@` manuel | Non | awesome-cursorrules (≈41 k étoiles) : beaucoup de fichiers par stack, surtout des prompts génériques (`globs: **/*`) |
| **Claude Code** | `CLAUDE.md` / `AGENTS.md`, `.claude/rules/*.md`, skills | L'humain | `CLAUDE.md` toujours (moins de 200 lignes conseillées). Règles avec `paths:` chargées quand un fichier correspondant est lu ou modifié | Non. Pour bloquer, la doc renvoie aux hooks | Les deux |
| **Éditeurs** (plugin officiel Flutter, skills Next.js dans le dépôt `next`, skill SwiftUI d'Apple dans Xcode 27) | Plugin versionné = skills + serveur MCP (`dart mcp-server`) ; docs à la bonne version dans `node_modules/next/dist/docs` | L'éditeur | Skills à la demande, MCP, bloc géré dans `AGENTS.md` (« This is NOT the Next.js you know ») | Non | Par stack, sans architecture d'import |

## 2. Ce qu'on reprend pour nos packs

1. **N'écrire que les invariants (BMAD).** Une règle entre dans `architecture.md` seulement si deux agents qui codent chacun de leur côté pourraient faire des choix incompatibles, si ce n'est pas évident, et si c'est un vrai arbitrage. Le reste est soit déduit du code, soit noté « Différé ».
2. **Chaque règle = Binds / Prevents / Rule + son contrôle.** On ajoute une colonne à la forme `AD-n` de BMAD : le contrôle (règle `import_lint`, `boundaries/dependencies`, SwiftLint, test d'architecture), ou « jugement : relecture ». Une règle sans contrôle doit le dire.
3. **Prouver que le linter bloque (Matt).** Le pack embarque un fichier qui viole exprès chaque règle. La CI du pack vérifie : passe, puis échec sur la violation, puis passe. Une config qui n'échoue jamais ne vaut rien.
4. **Un exemple à copier plutôt que de la prose.** Une feature d'exemple complète dans le squelette (Matt, Agent OS : « show, don't tell »). L'agent recopie le code mieux qu'il n'applique une description.
5. **Charger selon le chemin du fichier (Kiro `fileMatch`, Claude `paths:`, Cursor `globs`).** Les règles de la couche `presentation` ne se chargent que quand l'agent touche `lib/features/**/presentation/**`. Le déclencheur doit être un chemin, jamais « quand la tâche est complexe » (BMAD).
6. **N'écrire que les écarts aux conventions de l'écosystème (BMAD).** L'agent suit déjà le guide officiel Flutter. On ne note que nos choix : Riverpod, feature-first, pas de use-cases au degré léger.
7. **Le contrôle remplace la ligne.** Quand une règle passe dans le linter, on retire sa prose (ou on la réduit à « le linter tranche »).
8. **Couches + priorité (Spec-Kit, Agent OS).** Base Jarvis, puis pack, puis surcharges du projet. Le projet écrit seulement ses écarts, et le pack reste à jour en dessous.
9. **Versionner le pack (constitution Spec-Kit, plugin Flutter 1.0.6).** `pack: flutter@1.2.0` dans `jarvis.yaml`, un changelog, semver (majeur = une règle retirée ou redéfinie). Une montée de version = un diff appliqué, pas une réécriture.
10. **Bloc géré dans `AGENTS.md` (Next.js, turbo).** Un bloc entre marqueurs, réécrit par Jarvis, qui pointe vers `.jarvis/architecture.md` et vers les docs de la bonne version. C'est le même mécanisme que le bloc turbo déjà présent dans notre `AGENTS.md`.
11. **Faire remonter vers le pack** une règle née dans un projet (Agent OS `sync-to-profile`), et transformer une erreur d'agent vue deux fois en ligne ou en règle de linter (BMAD `record`).

## 3. Ce qu'on évite

- **Le vrac de prompts communautaires** : rôles (« You are an expert… »), `globs: **/*`, versions figées. On s'en sert pour avoir des idées, jamais comme source.
- **Des règles que personne ne vérifie** : c'est le cas de tous les frameworks de méthode. La règle s'effrite au troisième ticket.
- **Le gonflement** : Agent OS v2.0 a dû retirer ses « rôles » et ses vérificateurs par couche. Arborescences, listes de stack et code collé vieillissent tout de suite (BMAD : « stored copies rot »).
- **Un index à ouvrir, ou un `@import`** : l'agent n'ouvre pas l'index, et le fichier importé se charge au lancement quand même. Ce qui compte est déjà chargé, ou se déclenche par chemin.
- **Laisser les skills de l'éditeur contredire le pack.** Le skill officiel `flutter-apply-architecture-best-practices` impose `ChangeNotifier`/`provider` et `lib/ui/features/` ; notre recherche Flutter retient Riverpod. Le pack doit soit écarter ce skill, soit écrire noir sur blanc qu'il prime sur lui. Sinon, deux consignes vivantes se contredisent et l'agent en choisit une au hasard.

## 4. Process proposé

**Écrire un pack (une stack) :**

1. **Recherche** (fait : `research/flutter.md`, `swiftui.md`, `nextjs.md`). On part du guide officiel et de son vocabulaire.
2. **Brouillon par Jarvis** : les invariants `AD-n` (Binds / Prevents / Rule / Contrôle), la section « Différé », et les écarts au guide officiel. Theo tranche seulement les choix sans retour (gestion d'état, degré léger ou complet).
3. **Squelette + feature d'exemple + config du linter + fichiers de violation.** La CI du pack doit observer passe / échec / passe.
4. **Couche agent** : un bloc toujours chargé, des règles par chemin, un skill « ajouter une feature », le plugin de l'éditeur (skills + MCP) avec la liste des skills écartés.
5. **Essai sur un vrai ticket**, de bout en bout. On lit le transcript, pas seulement le code ; les erreurs vues deviennent des règles ou des lignes.
6. **Publication** : version, changelog, `jarvis.yaml` mis à jour.

**Garder le pack à jour.** On le reprend sur quatre déclencheurs : une version majeure de la stack, un changement du plugin de l'éditeur, une erreur d'agent qui revient, une règle qui passe dans le linter (et alors on supprime la prose). À chaque projet créé, `jarvis` vérifie les versions épinglées sur le web (BMAD : « verify current version »).

**Chargement dans une session :**

| Quand | Quoi | Taille |
|---|---|---|
| Toujours | Bloc géré dans `AGENTS.md` : le modèle d'architecture nommé, la règle de dépendance en une phrase, la carte des dossiers en 5 lignes, « le linter tranche : `<commande>` », les écarts aux skills de l'éditeur | ≤ 40 lignes |
| Par chemin | Une règle par couche (`paths:` / `globs`), générée depuis `architecture.md` pour chaque outil | 10 à 30 lignes chacune |
| À la demande | Skill « ajouter une feature » (recette + exemple), `architecture.md` complet pour le cadreur, skills de l'éditeur, MCP | libre |
| Jamais dans le contexte | Le linter et le test d'architecture : ils agissent en CI et dans la boucle de l'implémenteur | — |

## 5. Sources

Lues en entier, en local : skills Matt Pocock 1.3.1 (`codebase-design` et annexes, `improve-codebase-architecture` + `HTML-REPORT.md`, `setup-ts-deep-modules` + `dependency-cruiser.config.cjs`) ; `vendor/superpowers/skills` (recherche dans tout le dossier). Dépôts clonés : [buildermethods/agent-os](https://github.com/buildermethods/agent-os) (README, CHANGELOG, commandes, scripts) ; [github/spec-kit](https://github.com/github/spec-kit) (`constitution-template.md`, `commands/constitution.md`, `plan-template.md`, `presets/README.md`, catalogues) ; [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) (`bmad-architecture`, `spine-template.md`, `reviewer-gate.md`, `lint_spine.py`, `bmad-agent-architect`, `bmad-project-context/references/best-practices.md`). [flutter/agent-plugins](https://github.com/flutter/agent-plugins) (`plugin.json`, skill d'architecture).

Pages web : [Agent OS](https://buildermethods.com/agent-os) · [Kiro steering](https://kiro.dev/docs/steering/) · [Kiro specs](https://kiro.dev/docs/specs/) · [Cursor rules](https://cursor.com/docs/context/rules) · [Claude Code memory](https://code.claude.com/docs/en/memory) · [agents.md](https://agents.md/) · [Flutter agent skills](https://docs.flutter.dev/ai/agent-skills) · [Next.js AI agents](https://nextjs.org/docs/app/guides/ai-agents) · [awesome-cursorrules](https://github.com/PatrickJS/awesome-cursorrules) · [BMAD v4 kb](https://cdn.jsdelivr.net/npm/@ptnglobal/bmad-method@4.43.1/bmad-core/data/bmad-kb.md) · [Tessl registry](https://tessl.io/registry).

**Non vérifié :**
- Le skill SwiftUI d'Apple dans Xcode 27 : vu seulement dans des sources secondaires (avanderlee, Hacking with Swift).
- Next.js 16.3 `agentRules` et le bloc géré : connus seulement par les extraits de recherche, page non lue en entier.
- Les expansion packs BMAD v4 : connus par une base de connaissances v4 en miroir. Le dépôt actuel n'en a plus.
- Tessl : connu par des résumés de recherche.
- Les hooks Kiro : non trouvés dans la page specs.
- La page de doc des profils Agent OS : son fonctionnement a été déduit des scripts du dépôt.
- cursor.directory : non consulté.
