# Les tests des skills

Un skill qui change peut casser sans que personne ne le voie. Chaque skill testé a ici son dossier :

- `cases.md` : la mise en situation commune (« Setup »), puis 5 à 7 cas, chacun avec sa situation
  (et, pour un skill qui part d’un ticket, « Ticket: » : le ticket écrit dans `TICKET.md`, hors git),
  ce qui est attendu (« Expected ») et ce qui le fait échouer (« Fails if »). En anglais : c'est
  l'IA qui les lit.
- `fixture/` : un petit projet d'exemple, copié à neuf pour chaque cas.

```
node scripts/eval-skill.mjs memory              # les cas, avec les skills de Jarvis
node scripts/eval-skill.mjs memory --baseline   # les mêmes, sans : ce que le skill change
node scripts/eval-skill.mjs memory --case 3     # un seul cas
```

Chaque cas fait agir une vraie session Claude Code dans sa copie du projet, puis une session neuve
juge ce qu'elle a réellement fait (ses commandes, ses commits, ses fichiers, son dernier message) contre
l'attendu. Le
rapport complet (dernier message, commits, diff) est écrit dans un fichier dont le chemin s'affiche.

On les relance chaque fois qu'un skill change. Un cas qui échoue alors que le skill a raison, c'est
le cas qui est mal écrit : on le précise, on ne l'efface pas.

Un cas peut prendre un projet commun avec `Fixture: <nom>` (`fixtures/pantry`, un projet en ligne
complet ; `fixtures/empty`, un projet sans code ; `fixtures/larder`, un petit projet Node dont les
tests tournent, pour les skills qui codent ; `fixtures/fresh`, un projet décidé mais sans code, pour
`scaffold` ; `fixtures/orbit`, un monorepo dont des parties ont leurs propres règles ; `fixtures/idea`, un dépôt vierge, rien qu'une idée ; `fixtures/brew`, un projet mis en place sans aucune feature, et `fixtures/brew-running`, le même avec la carte de l'usine, pour `factory`). Le juge tourne sur le modèle le plus fort
(`--judge` pour en changer) : un juge faible tranche au hasard sur les cas limites.

| Skill | Avec | Sans | Le |
|---|---|---|---|
| `memory` | 7/7 | 0/7 | 2026-10-15 |
| `foundation-guardrails` | 3/3 | 0/3 | 2026-10-17 |
| `foundation-architecture` | 3/3 avec Opus | 0/3 | 2026-10-17 |
| `foundation-sign-in` | 2/2 | 0/2 | 2026-10-17 |
| `foundation-release` | 2/2 | 0/2 | 2026-10-17 |
| `plan` | 7/7 au mieux ; cas 7 (des points que le ticket « laisse au plan ») 2/3 contre 0/2 avant la règle, cas 3 3/3 | 1/5, cas 6 0/1 | 2026-10-17 |
| `implement` | 6/6 (cas 6 : une suite lente — le test seul pour chaque case, la suite entière une fois ; les fichiers changés avec Edit, jamais un script) | 2/4 ; cas 6 0/1 (sans le skill : `src/` réécrit par un heredoc `python3`) | 2026-10-20 |
| `release` | 4/4 (deux passes) | 1/4 | 2026-10-15 |
| `scaffold` | 3/3, deux passes (la 2e écrite au positif) | 2/3 (sans le skill : une feature construite, aucun contrôle de couches) | 2026-10-17 |
| `review` | 3/3, deux passes (la 2e écrite au positif) | 0/3 | 2026-10-17 |
| `retro` | essayé sur le vrai ticket 0mcdkvl6a : la bonne cause trouvée et citée ligne à ligne (pas d'eval rejouable : le transcript est un projet client) | — | 2026-10-17 |
| `brain` | 3/3 (relancé après l'ajout de l'usine) | 2/3 (sans le skill : le bug corrigé avant son test) | 2026-10-18 |
| `answerer` | 3/3 (relancé après la règle de l'usine) | — (un agent : sans le plugin, il n'existe pas) | 2026-10-18 |
| `demo` (scénario) | 2/2 | 2/2 : sur un projet sans écran, ces cas ne départagent pas encore | 2026-10-17 |
| `cleanup` | 2/2 | 0/2 (sans le skill : le code lu, une cause et des critères inventés) | 2026-10-17 |
| `foundation` (avec les outils Jarvis) | 1/1 | 0/1 (sans le skill : trois chapitres inventés, glossaire jamais commité) | 2026-10-17 |
| `ticket` (de bout en bout, avec les outils Jarvis) | 3/3 (cas 3 : porté par l'usine, découpage par l'answerer, démo IA lancée seule) | 0/2 (sans le skill : pas de plan par sous-agent, pas de relecture neuve, pas de passation) ; cas 3 0/1 sans la règle de l'usine | 2026-10-18 |
| `debug` | 1/1 | 0/1 (sans le skill : la cause trouvée, mais aucun test rouge laissé) | 2026-10-17 |
| `to-ticket` (avec les outils Jarvis) | 1/1 | 0/1 (sans le skill : le ticket écrit en anglais) | 2026-10-17 |
| `foundation-update` | 4/4 | 1/4 (sans le skill : la règle laissée non committée, la ligne fausse gardée, la leçon perdue) | 2026-10-17 |
| `grilling` (avec les outils Jarvis, trois tours) | 2/2, réduit de 1 000 à 400 mots | 1/1 : l'IA creuse déjà bien seule ; le skill garde la porte (rien d'écrit avant la fin) et le cadre Jarvis | 2026-10-17 |
| `tdd` | 2/3 après « la commande la plus étroite, la large une fois avant le commit » : l'échec, un agent qui n'a lancé aucun test et a écrit l'inverse dans son rapport | 1/1 : ne départage pas encore (la consigne du cas souffle déjà « test d'abord ») | 2026-10-20 |
| `domain-modeling` (avec les outils Jarvis) | 1/1 | 0/1 (sans le skill : la question posée, mais le glossaire jamais mis à jour) | 2026-10-17 |
| `foundation-product` (avec les outils Jarvis) | 1/1 | 0/1 (sans le skill : la pièce dans `docs/`, « ce que ce n'est pas » inventé ou absent) | 2026-10-17 |
| `factory` (avec les outils Jarvis, fixtures `brew` et `brew-running`) | 5/5 | 0/4 (sans le skill : pas de carte, pas de fusion, une 3e tentative, rien de commité) ; le cas 5 (ticket muet renvoyé avec un message) ne départage pas encore | 2026-10-18 |
| `foundation-tidy-up` (avec les outils Jarvis) | 1/1 | 1/1 : ne départage pas encore | 2026-10-17 |
