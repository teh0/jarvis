# Usine

## Parcours

| # | Parcours | Écrans | État | Tickets |
|---|---|---|---|---|
| 1 | Minuteur rapide : de l'accueil à la lecture d'une séance (moteur, configuration, lecteur) | Accueil (CTA « Minuteur rapide »), Configuration, Lecture - Travail, Lecture - Repos | fait : fusionné `1a7d86a` (14 tests kit + 11 app, démo de l'IA 19/19) | RIT-1 |
| 2 | Le retour pendant l'effort : voix, bips de décompte, vibrations, ducking, flash, écran allumé | Lecture - Travail, Lecture - Repos | fait : fusionné `6ffe537` (21 + 33 tests, démo de l'IA) ; son, vibration, ducking et écran allumé à vérifier par la personne sur un iPhone | RIT-3 |
| 2b | La séance sonne en arrière-plan et écran verrouillé (mode audio d'arrière-plan) | Lecture | à venir : audio d'arrière-plan accordé (2026-10-18), écrit dès qu'une place se libère (RIT-5 et RIT-7 ouverts) ; porte aussi les propositions de RIT-3 : interruptions audio (appel, Siri) et remise à zéro de `ToneBeeper` au changement de sortie | |
| 3 | La bibliothèque : Tabata, EMOM, AMRAP, Rounds, leurs presets (annexe A) et leurs fiches, qui remplissent la configuration ; et le correctif « Minuteur rapide » rouvert sur Tabata | Mes séances (bloc « Modèles »), fiche explicative (sans maquette), Configuration | fait : fusionné `7a87718` (25 + 12 tests, démo de l'IA 18/18) | RIT-2 |
| 3b | Pyramide et Montée/Descente : des paliers aux durées différentes dans la configuration | Mes séances (bloc « Modèles »), Configuration | fait : fusionné `fb0c135` (43 + 40 tests, démo de l'IA 18/18), avec les couleurs de tuiles nommées, le test des clés du catalogue et « 1 palier » | RIT-6 |
| 4a | Mes séances : « Créer une séance », paliers nommés (« Personnalisé »), glisser-déposer, enregistrer (premier `@Model`), liste, fiche séance → Démarrer | Configuration, Mes séances, fiche séance (sans maquette) | fait : fusionné `8a47be3` (32 + 15 tests, démo de l'IA 17/17) ; son exception au garde-fou du schéma resserrée par la personne, réécrite par RIT-7 | RIT-4 |
| 4b | Mes séances : modifier, supprimer, favoris (séances et modèles) ; et les remarques de la démo de RIT-6 sur la configuration (titre « Minuteur » et « 7 rounds » en mode paliers, chip « Descente longue » rogné, « 3 min » pour 3:55, clés `Up`/`Down`) | Configuration, Mes séances, fiche séance | à venir : écrit (avec la règle du schéma resserrée), démarre quand RIT-5 est fusionné (mêmes fichiers : `ConfigurationView`, `SchemaV1`, le catalogue) | RIT-7 |
| 4c | Les médias d'un palier (image ou GIF), le nom et le média du palier en cours dans le lecteur | Configuration, Lecture | à venir : après 4b ; porte aussi la proposition de RIT-3 (le nom donné à un palier écrit en privé dans le journal `feedback`) et la remarque de la démo de RIT-4 (le lecteur ne montre pas le nom du palier en cours) | |
| 5 | L'historique : la séance terminée devient une entrée, calendrier du mois, statistiques, série, détail d'un jour, graphique | Historique | en cours : construit, relu, démo de l'IA 10/10, vert sur sa branche (44 + 42) ; renvoyé intégrer `main` (le code de RIT-4 entre en conflit) | RIT-5 |
| 6 | L'accueil complet : résumé de la semaine, « Reprendre » (séance interrompue), carrousel « Dernières séances » / « Pour commencer » | Accueil | à venir : après 4 et 5 | |
| 7 | Les réglages : apparence (thème clair/sombre/système, couleurs des phases, format, préparation par défaut), son et retour (voix, vibration, flash, écran allumé, rotation), À propos, Légal | Réglages (sans maquette, liste groupée native), écrans Light | pas encore précis : les URL d'À propos / Légal (aide, contact, confidentialité, conditions) | |
| 8 | Ritmo Plus : RevenueCat derrière `Purchases`, paywall contextuel aux limites gratuites, restaurer les achats, section Compte des réglages | Paywall contextuel (sans maquette), Réglages | pas encore précis : après 4, 5, 7 ; projet RevenueCat, clé d'API, produits et entitlement (« À compléter » dans `guardrails.md`) | |
| 9 | L'onboarding : bienvenue → fonctionnalités → preuve sociale → paywall plein écran (1 offre / 2 offres) | Onboarding, paywall plein écran (sans maquette) | à venir : après 8 | |
| 10 | Apple Santé : la séance terminée enregistrée comme entraînement | — | à venir : après 5 | |
| 11 | Notifications locales : relance de régularité et rappel à l'heure choisie | Réglages | à venir : après 5 et 7 | |
| 12 | Widget de série (.small, .medium) par l'App Group | Widget | à venir : après 5 | |
| 13 | Live Activity / Dynamic Island : phase, temps restant, palier suivant | Écran verrouillé, Dynamic Island | à venir : après 2b | |
| 14 | iPad élargi et les 14 langues du String Catalog (traduites par l'IA) | toutes | à venir : en dernier, une fois les écrans là | |

États : à venir · en cours · fait · pas encore précis : <ce qui manque> · attend : question <n> ·
bloqué : <ce qui a échoué>.

Maquette : « iPhone - Screens » (Figma `SWpwOP5xfQiF4xDQ8Q2MLL`, nœud 4:88) — Accueil 8:2, Mes séances
8:181, Historique 10:181, Configuration 11:208, Lecture - Travail 12:255, Lecture - Repos 12:311,
et leurs versions Light (12:365, 12:426, 12:458, 12:579, 12:642, 12:687).

## Questions pour la personne

Aucune ouverte.

## Décidé pour toi

- Le parcours 1 ne porte que les champs du moteur et les presets Tabata, HIIT, EMOM ; le chip
  « Personnalisé » (paliers nommés) est au parcours 4 — garde la première tranche assez petite pour
  prouver le moteur — coût si faux : le chip arrive un ticket plus tard.
- Le retour audio et haptique est son propre parcours (2), juste après le lecteur — le lecteur doit
  d'abord être prouvé sur le seul calcul du temps — coût si faux : aucun, les deux sont nécessaires
  avant la sortie.
- Rouvrir « Minuteur rapide » remet toujours la configuration sur Tabata Classique, jamais les
  dernières valeurs — le glossaire : « ouvre la configuration avec le preset par défaut » — coût si
  faux : une dernière séance mémorisée, ajoutée plus tard, sans toucher aux données. (answerer,
  remarque de la démo de RIT-1)
- Le parcours 3 est coupé en deux : d'abord les quatre modèles uniformes, Pyramide et
  Montée/Descente (paliers variables) après les paliers du parcours 4 — les champs d'alors ne
  pouvaient pas montrer des paliers variables — coût si faux : deux modèles arrivent plus tard.
- Les règles des champs de RIT-1 passent de `ConfigurationModel` à RitmoKit dans RIT-2 (la
  proposition de la fondation) ; la largeur lisible sur iPad reste au parcours 14 — coût si faux :
  aucun.
- L'audio d'arrière-plan est demandé à la personne, pas pris : l'answerer lisait le brief comme
  suffisant, mais le garde-fou nomme cette capacité et demande un oui — coût : le parcours 2b attend.
- La personne a dit oui (2026-10-18, question 1) : l'app déclare `UIBackgroundModes: audio`, porté
  par le parcours 2b — le oui du garde-fou pour cette capacité seulement.
- Le parcours 4 est coupé en deux : paliers nommés, enregistrement, liste et fiche séance d'abord
  (4a) ; médias, favoris, modifier et supprimer ensuite (4b) — un ticket = une tranche qu'une
  personne peut voir — coût si faux : aucun, les deux sont nécessaires avant la sortie.
- La séance enregistrée est ajoutée à `SchemaV1` lui-même, pas à un `SchemaV2` : rien n'a été livré
  (pas de tag), et le commentaire de `SchemaV1` dit que les modèles y entrent tant qu'aucune version
  n'est livrée — coût si faux : un store d'une build de debug sur un simulateur de test à
  réinstaller, aucune donnée d'utilisateur.
- La personne a resserré l'exception du schéma (2026-10-18, question 2) : une version de schéma ne
  se modifie sur place que tant qu'aucune build n'a été envoyée sur TestFlight ou App Store Connect,
  par quelque voie que ce soit ; dans le doute, elle est livrée. RIT-7 l'écrit dans
  `guardrails.md`, l'`AGENTS.md` de RitmoKit, le README de `Persistence` et le commentaire de
  `SchemaV1`, à la place de « pas de tag `v*` ».
- La limite gratuite (une séance enregistrée) n'est pas appliquée en 4a : elle vient avec le paywall
  contextuel (parcours 8) — coût si faux : aucun avant la sortie.
- Le parcours 4b est coupé à nouveau : modifier, supprimer et favoris (4b, avec les remarques de
  RIT-6 sur la configuration) avant les médias d'un palier (4c), la partie la plus lourde (sélecteur
  de photos, stockage) — une tranche qu'une personne peut voir — coût si faux : aucun.
- De RIT-6 (ses lignes `Choice:`) : accroches « 15s → 60s → 15s · 7 paliers » et « Montée 10s → 50s ·
  5 paliers » ; Pyramide a un seul chip « Classique » ; nouvelles tuiles `#2E1065` (Pyramide) et
  `#042F2E` (Montée/Descente) ; le français du brief recopié caractère pour caractère ; clés du
  catalogue ajoutées à la fin.
- Les deux tickets proposés par RIT-2 (couleurs de tuiles nommées, un test des clés du catalogue)
  partent avec le parcours 3b, qui ajoute les deux tuiles suivantes et leurs textes — coût si faux :
  aucun.
- La série compte les semaines consécutives (lundi à dimanche) avec une entrée ; la semaine en cours
  encore sans entrée ne la casse pas — la maquette (10:181) lit « 3 sem. », « Série (semaines) » —
  coût si faux : une fonction pure et son libellé, rien de stocké. (answerer + maquette)
- L'historique sort entièrement débloqué (mois passés, détail d'un jour, graphique et temps total
  sont Ritmo Plus) : les limites viennent avec le parcours 8 — coût si faux : aucun avant la sortie.
- Le graphique hebdomadaire reste au parcours 5 avec le reste de l'écran Historique : il est sur le
  même écran de la maquette et n'est qu'un décompte — coût si faux : un ticket plus gros.
- Une entrée de l'historique garde une copie de ce qui a été joué, sans lien vers une séance
  enregistrée — modifier ou supprimer une séance (4b) ne touche jamais l'historique — coût si faux :
  aucun.
- De RIT-4 (ses lignes `Choice:`) : « Personnalisé » efface le nom du preset et n'est pas proposé
  dans la configuration d'un modèle ; « Enregistrer » dans toute configuration, son champ de nom
  vide ; enregistrer deux fois donne deux séances ; le bloc « Mes séances » apparaît dès la première
  séance enregistrée ; le nom d'un palier gardé tel que saisi, rogné au retour, vide = sans nom ;
  réordonner par appui long sur la ligne, sans mode édition ; une écriture qui échoue dit « La séance
  n'a pas pu être enregistrée » et laisse le store intact ; la feuille de durée d'un palier
  s'intitule « Travail » ; `PlayingWorkout` passe dans `Features/Configuration/`, partagé avec la
  fiche séance.
- De RIT-3 (ses lignes `Choice:`) : « Next: … » annoncé au début de chaque repos, avec le nom du
  palier ou de la phase suivante ; un repère en retard de plus d'1 s est sauté ; une fin manquée
  laisse quand même l'écran s'éteindre ; la session audio partagée compte ses usages, mode
  `.default` avec `.duckOthers`, la musique baissée jamais coupée ; le flash est un
  `keyframeAnimator`, désactivé par défaut, sans gestion de Réduire les animations ; le journal
  `feedback` écrit chaque repère en `.info`, `privacy: .public` (nom de palier donné par
  l'utilisateur compris, à masquer : parcours 4c).
- De RIT-2 (ses lignes `Choice:`) : « Perso » reprend les valeurs par défaut de Rounds (1:00 / 1:00
  ×10), pas du vide ; une ligne « Modèles » montre la durée de son preset par défaut ; les chips du
  minuteur rapide restent Tabata / HIIT / EMOM ; un modèle d'écran neuf à chaque ouverture de la
  configuration.
- De RIT-1 (ses lignes `Choice:`) : le repos suit chaque round, le dernier compris (4:10) ; HIIT =
  « HIIT cardio » 30/15 ×8 ; un champ désactivé ne compte pour rien et garde sa valeur ; la fin
  attend « Terminer » ; le temps lu comme `Date` ; la bande est `ScheduleStrip` ; la feuille de
  valeur s'applique pendant que la roue tourne ; minutes 0–59 (pas de durée au-delà de 59:59) ;
  l'écran de fin garde la couleur de la dernière phase et la croix ; `AccentColor` `#A3E635`.

## Hors périmètre

- Compagnon Apple Watch, fonctions sociales, capteurs externes — brief §5 : hors v1 (le modèle de
  données les accueille).
- Thème par défaut piloté à distance (test A/B) — le brief §4.4 dit après la v1, et pas de config
  distante sans un oui (`guardrails.md`).
- Publicités — kickoff : aucune en v1.
- Icône de l'app, captures App Store, la maquette elle-même — brief §7 : livrables de design, pas
  du code d'app.
- Relecture humaine des traductions — kickoff : hors développement.

## Journal

- 2026-10-18 — Premier réveil : carte écrite d'après le brief, le kickoff et la maquette. Seulement
  le squelette dans le code (onglets, vues vides, `SchemaV1`). Ticket RIT-1 écrit et démarré
  (parcours 1).
- 2026-10-18 — RIT-1 s'est tu en pleine construction (tâche 1 committée, les trois tests de modèle
  de la tâche 2 verts mais pas committés ; tâches 3–4 à faire). Relancé une fois ; muet à nouveau =
  traité comme échoué.
- 2026-10-18 — RIT-1 muet une deuxième fois, après la construction (5 tâches, relecture acceptée au
  2e tour) et sa mise à jour de la fondation (`572ab47`) ; scénario et démo de l'IA jamais joués.
  Traité comme échoué (tentative 1) : réécrit pour aller droit au scénario et à la démo, déclarer
  son état à chaque étape et rendre la main en `to_test` avec les sorties des tests. Relancé. Un
  nouvel échec = parcours 1 bloqué.
- 2026-10-18 — RIT-1 a rendu la main en `to_test` avec sa preuve ; ses tests relancés verts sur sa
  branche (14 + 11, lint propre) ; fusionné dans `main` (`1a7d86a`), parcours 1 fait. Sa remarque
  de démo (la configuration garde parfois les dernières valeurs) tranchée par l'answerer : toujours
  Tabata. RIT-2 (bibliothèque, quatre modèles, le correctif de remise à zéro et les règles des
  champs dans RitmoKit) et RIT-3 (retour, sans audio d'arrière-plan) écrits et démarrés. Question 1
  (audio d'arrière-plan) à la personne.
- 2026-10-18 — Réveil : RIT-2 et RIT-3 tournent encore (RIT-2 dans sa démo de l'IA, RIT-3 dans sa
  relecture du ticket entier), rien à régler. Question 1 posée à la personne en carte (elle n'avait
  été que notifiée).
- 2026-10-18 — RIT-2 a rendu la main en `to_test` avec sa preuve (démo de l'IA 18/18 ; étapes 9–18
  absentes de l'onglet Test parce que Jarvis a coupé la démo, leurs résultats dans sa passation) ;
  ses tests relancés verts sur sa branche (25 + 12, lint propre) ; fusionné dans `main` (`7a87718`),
  parcours 3 fait. Parcours 4 coupé en 4a / 4b ; RIT-4 (4a) écrit et démarré à côté de RIT-3.
- 2026-10-18 — RIT-3 a rendu la main en `to_test` avec sa preuve (démo de l'IA ; son, vibration,
  ducking et écran allumé laissés à la personne sur un iPhone) ; ses tests relancés verts sur sa
  branche (21 + 33 avec `-testLanguage en`, lint propre ; un simulateur froid a planté au lancement
  une fois, relancé sur un simulateur démarré) ; fusionné dans `main` (`6ffe537`, le conflit de
  l'index `MEMORY.md` garde les deux côtés), `main` vert ensuite (32 + 34). Parcours 2 fait ; ses
  propositions réparties sur 2b et 4b. L'unité de la série lue dans la maquette (semaines). RIT-5
  (parcours 5, historique) écrit et démarré à côté de RIT-4, les deux ajoutant un modèle à
  `SchemaV1`.
- 2026-10-18 — RIT-4 a rendu la main en `to_test` avec sa preuve (démo de l'IA 17/17) ; ses tests
  relancés verts sur sa branche (32 + 15, lint propre) ; fusionné dans `main` (`8a47be3`, le conflit
  de l'index `MEMORY.md` garde les deux côtés), `main` vert ensuite (39 + 37). Parcours 4a fait. Son
  exception au garde-fou (`c73d95f`) posée à la personne en question 2. RIT-6 (parcours 3b) écrit et
  démarré à côté de RIT-5.
- 2026-10-18 — RIT-5 a rendu la main en `to_test` avec sa preuve (démo de l'IA 10/10) ; ses tests
  relancés verts sur sa branche (44 + 42, lint propre). La fusion dans `main` a eu des conflits dans
  quatre fichiers, dont un dans le code de l'app : `PlayingWorkout`, déplacé par RIT-4 et partagé
  avec la fiche de la séance enregistrée, doit aussi prendre l'historique, pour qu'une séance
  démarrée depuis sa fiche s'inscrive aussi. Fusion annulée (pas une tentative échouée :
  intégration) ; RIT-5 réécrit pour fusionner `main` dans sa branche, garder la formulation du
  garde-fou de `main`, inscrire les séances démarrées depuis la fiche, et relancé. RIT-6 tourne
  encore ; deux tickets ouverts, rien de nouveau écrit.
- 2026-10-18 — RIT-6 a rendu la main en `to_test` avec sa preuve (démo de l'IA 18/18) ; ses tests
  relancés verts sur sa branche (43 + 40, lint propre) ; fusionné dans `main` (`fb0c135`, sans
  conflit). Parcours 3b fait. Parcours 4b coupé en 4b / 4c ; RIT-7 (4b, avec les remarques de la
  démo de RIT-6) écrit, pas démarré : il partage des fichiers avec RIT-5, qui intègre encore `main`.
- 2026-10-18 — Question 1 répondue : oui à l'audio d'arrière-plan. Parcours 2b débloqué, pas encore
  écrit : RIT-5 (intègre encore `main`, pas encore de commit de fusion sur sa branche) et RIT-7
  (écrit, attend RIT-5) tiennent les deux places.
- 2026-10-18 — Question 2 répondue : l'exception du schéma resserrée à « rien d'envoyé sur
  TestFlight ou App Store Connect ». RIT-7 réécrit pour porter la formulation dans les quatre textes
  (il démarre après RIT-5, qui écrit l'ancienne formulation dans le README de `Persistence`). Aucune
  question ouverte.
- 2026-10-18 — Carte réécrite en français, chaque état commençant par un mot de la liste fermée.
