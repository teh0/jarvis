# Benchmark : le skill ticket

Lu en entier le 2026-10-13, par trois agents :
- **Superpowers** (`vendor/superpowers/skills/`) : `using-superpowers`, `subagent-driven-development`
  et tous ses prompts et scripts, `executing-plans`, `writing-plans`, `finishing-a-development-branch`,
  `verification-before-completion`, `requesting-code-review`, `receiving-code-review`,
  `dispatching-parallel-agents`, `brainstorming`, `systematic-debugging`, `diagnosing-superpowers`.
- **Matt Pocock** (19 skills) : `ask-matt` et `PHASE-BOUNDARIES.md`, `implement`, `implement-spec`,
  `to-spec`, `to-tickets`, `triage`, `wayfinder`, `wizard`, `code-review`, `tdd`, `pr`, `retro`,
  `chief-of-staff`, `claude-handoff`, `loop-me`, `handoff`, `wait-what`, `writing-for-agents`,
  `git-guardrails-claude-code`.
- **Les autres** : Anthropic `feature-dev`, `code-review`, `ralph-loop` ; GitHub Spec-Kit ; gstack
  (`ship`, `review`, `qa`, `autoplan`) ; BMAD (`bmad-build-auto`, `bmad-walkthrough`) ; Roo
  orchestrator ; Aider architect ; Devin testing.

Personne ne fait la boucle entière « l'IA écrit le scénario, l'humain coche, son retour renvoie au
bon endroit ». Devin écrit un plan de test court mais le joue lui-même ; BMAD `walkthrough` fait
cocher l'humain, sur le code et sans renvoi. Le skill assemble.

| Idée | Source | Repris | Pourquoi |
|---|---|---|---|
| L'état vit hors de la conversation, relu à chaque reprise ; on repart de la première phase sans résultat | SDD (ledger), triage (resuming), BMAD (statut en tête du plan) | oui : le ticket et `git log` | « controllers that lost their place have re-dispatched entire completed task sequences — the single most expensive failure observed » |
| Une liste fermée des arrêts, le reste se décide et s'écrit | SDD « Four things stop you, and only these », BMAD HALT | oui : six arrêts, `Choice:` sinon | ni blocage, ni écart silencieux |
| Le récap des décisions prises seul | SDD « Rulings I made » | oui : « Choices made without you » dans la passation | une décision qui meurt avec la session a été prise en secret |
| Sous-agents neufs nourris de pointeurs, qui ne lancent pas de sous-agent | SDD, chief-of-staff, BMAD | oui, par les quatre briefs | protège le contexte de la session longue ; l'indépendance n'existe que derrière une vraie frontière de contexte (writing-for-agents) |
| Vérifier ce que le sous-agent annonce | verification-before-completion, gstack « evidence, not permission » | oui : git et le ticket avant d'avancer | un « fini » est une affirmation |
| La session ne corrige jamais elle-même | SDD | oui : tout repasse par Code | une correction de la session n'est ni testée ni relue |
| Trier un retour avant d'agir, toutes les questions floues d'un coup | receiving-code-review, BMAD (intent_gap, bad_plan, patch, defer) | oui : le tableau du retour de test | une compréhension partielle donne une mauvaise correction |
| Le disjoncteur | systematic-debugging (3 corrections), gstack qa (2 retours arrière) | oui : deux renvois ou trois corrections ratées | au-delà, c'est structurel |
| Bug d'un retour : test qui échoue d'abord | gstack qa §8 | oui | la régression reste couverte |
| Scénario : un parcours principal, des gestes qui nomment l'écran, un attendu vérifiable sans le code | Devin (phase plan), BMAD (« provable without pointing at code »), gstack Test Plan | oui, dans le brief du scénario | la personne le suit au téléphone |
| Seul l'humain coche ses cases | Spec-Kit checklist, BMAD walkthrough | oui : l'écran les tient, la session ne les touche pas | |
| Comptes de test demandés ou créés une fois, rangés | Devin (setup) | oui : `secret_set` | |
| « À tester » = une passation, puis rien | finishing-a-development-branch, loop-me (push right, brief) | oui | |
| Annoncer le skill, une case par phase | using-superpowers | oui | l'engagement visible évite de sauter une phase |
| Tableau des pensées qui trichent | Superpowers, nos skills | oui | à enrichir des vrais runs |
| Une étape qui ne peut pas tourner sans l'humain est une frontière | ask-matt PHASE-BOUNDARIES | oui, implicite : on ne décide qu'à une frontière de phase | |
| Valider chaque phase avec l'humain | feature-dev, writing-plans, brainstorming | non | un ticket entre, un résultat prouvé sort |
| Cinq relecteurs en parallèle et un agent qui note | code-review, gstack, BMAD | non | coût et bruit ; un relecteur neuf tant que les vrais tickets ne montrent pas de trou |
| 5 tours (SDD, BMAD), 50 corrections (gstack) | | non | deux tours, puis la personne |
| Pile de fichiers Spec-Kit, 23 rôles gstack, routeur tapé par l'humain (ask-matt) | | non | un règlement, pas un cap |
| Boucle forcée par hook | ralph-loop | non | l'inverse de « déclarer à tester et s'arrêter » |
| Plan de test tiré du code | Devin | non | contraire au scénario écrit sans voir le code |
| Les règles absolues dans un hook (push, merge) | git-guardrails | plus tard | le texte baisse le risque, le hook le supprime ; à faire si un run le montre |
