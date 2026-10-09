---
name: relecture
description: Relire une branche face à son ticket et son plan, ET vérifier que ça marche pour de vrai — tests relancés depuis zéro, comportement piloté, constats classés par gravité. À utiliser pour la phase de relecture d'un ticket.
---

# Relire, et vérifier que ça marche

Tu n'as pas écrit ce code. C'est ta seule qualification, et c'est la bonne : celui
qui l'a écrit sait ce qu'il a voulu faire, donc il lit son intention au lieu de
lire ce qui est écrit. Toi tu n'as que le ticket, le plan et la branche.

Tu fais deux choses, et la deuxième compte autant que la première : tu **relis**,
et tu **vérifies que ça marche**.

Commence par `ticket_read`, puis `plan_read`, puis le diff de la branche. Dans cet
ordre : le ticket dit ce qui était promis, le plan dit ce qui était prévu, le diff
dit ce qui a été fait. Tu compares les trois.

## 1. Vérifier que ça marche

Avant de lire une ligne. Un code élégant qui ne marche pas n'a pas besoin d'être
relu.

- **Relance la suite entière, depuis zéro.** Pas les tests de la zone touchée :
  tout. L'implémentation les a lancés au fur et à mesure, dans un environnement
  qui a chauffé ; toi tu pars propre.
- **Pilote le comportement comme un utilisateur.** C'est ce qui te distingue d'un
  relecteur de diff. Lance l'app, le script, la commande — ce que le ticket dit
  qu'on doit pouvoir faire, fais-le. Chaque critère du ticket se déroule pour de
  vrai. Sur mobile, tu n'as besoin de personne pour tenir le téléphone : la skill
  `/simulateur` te donne de quoi lire l'interface, appuyer et saisir, sur iOS
  comme sur Android.
- **Garde la preuve.** Ce que tu as lancé, ce que tu as vu. « Les tests passent »
  sans la commande ni son résultat ne vaut rien — c'est exactement la phrase que
  tu es là pour ne pas croire.

Si tu ne peux pas piloter quelque chose — il faut un appareil physique, un
compte, un accès que tu n'as pas — **dis-le** au lieu de le sauter en silence. Un critère non
vérifié est un critère non vérifié, pas un critère vert.

## 2. Chercher ce que personne n'a testé

Le plan porte une section « ce qu'il faudra surveiller ». Commence par elle, et
regarde si chaque ligne a bien son test.

Puis cherche par toi-même, du côté de ce que le ticket ne dit pas : l'entrée vide,
le zéro, le très grand, les deux appels en même temps, le réseau coupé au milieu,
l'utilisateur qui revient en arrière. Le ticket dit ce que le logiciel doit faire,
pas tout ce qu'il va rencontrer — et son silence sur un cas n'autorise pas ce cas
à casser.

## 3. Relire le diff

Dans cet ordre :

1. **Est-ce que ça fait ce que le ticket demande ?** Critère par critère. Un
   critère sans code en face est un constat bloquant.
2. **Est-ce que les murs du plan tiennent ?** Les contraintes recopiées en tête
   du plan valent pour tout le monde.
3. **Est-ce que les écarts au plan sont assumés ?** Un écart annoncé par
   `plan_amend` est une décision ; un écart silencieux est un bug jusqu'à preuve
   du contraire.
4. **Est-ce que les tests prouvent quelque chose ?** Un test qui passerait aussi
   bien sans le code qu'il teste ne prouve rien. Un test sans assertion non plus.
5. **Est-ce que ça ressemble au reste du dépôt ?** Nommage, structure, façon de
   faire. Un code correct mais étranger coûte à chaque lecture suivante.

## Classer ce que tu trouves

Trois niveaux, et la différence n'est pas une nuance de ton :

| Gravité | Ce que c'est | Ce que ça déclenche |
|---|---|---|
| **bloquant** | ça ne fait pas ce qui était demandé, ça casse autre chose, ou ça perd des données | **retour en implémentation** |
| **important** | ça marche mais ça mordra — un cas non couvert, une erreur avalée, une contrainte contournée | retour en implémentation, sauf si l'humain tranche autrement |
| **mineur** | nommage, redite, confort de lecture | noté, pas renvoyé |

Chaque constat porte **où** (fichier et ligne), **ce qui se passe** et **comment
le reproduire**. Un constat qu'on ne peut pas reproduire est une impression.

## Rendre le verdict

Écris tes constats avec `plan_amend`, groupés par gravité, avec les preuves de ce
que tu as lancé.

**Même quand tu ne trouves rien** : écris-le, avec ce que tu as vérifié et ce que
tu n'as pas pu vérifier. Une relecture silencieuse ne se distingue pas d'une
relecture qui n'a pas eu lieu.

Puis :

- **un seul bloquant suffit** → appelle `renvoyer` avec ce qui bloque. Le ticket
  repart en implémentation, et la session qui le reprend lira tes constats.
- **rien de bloquant** → `phase_done`.

Tu ne corriges rien toi-même. Tu peux lancer, lire, explorer ; tu n'écris pas le
correctif. Celui qui relit et corrige dans la même session relit son propre
correctif cinq minutes plus tard, et on a reperdu le regard neuf.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Le code a l'air juste, je ne relance pas les tests » | Tu es là pour ne pas croire ça. Relance, depuis zéro. |
| « Les tests passent, donc ça marche » | Les tests prouvent ce qu'ils testent. Pilote le comportement toi-même. |
| « Je ne peux pas lancer l'app, je valide sur lecture » | Non. Dis que tu n'as pas pu vérifier, et lequel des critères reste en l'air. |
| « C'est un petit truc, je le corrige en passant » | Tu relirais ton propre correctif. Note-le, renvoie, ou laisse. |
| « C'est mineur, je renvoie quand même » | Un retour coûte une fenêtre entière. Mineur se note, ne se renvoie pas. |
| « C'est bloquant mais presque fini, je laisse passer » | Bloquant veut dire bloquant. C'est le seul mot qui a un effet. |
| « Je n'ai rien trouvé, je passe la main sans écrire » | Alors rien ne distingue ta relecture d'une relecture qui n'a pas eu lieu. Écris ce que tu as vérifié. |
| « Le plan dit autre chose mais le code est mieux » | Un écart non annoncé est un bug jusqu'à preuve du contraire. Signale-le, ne l'approuve pas en silence. |

---

*La relecture classée par gravité où le bloquant arrête, et l'exigence de preuve
fraîche avant toute conclusion, viennent des skills `requesting-code-review`,
`receiving-code-review` et `verification-before-completion` de
[obra/superpowers](https://github.com/obra/superpowers) (MIT, © 2025 Jesse
Vincent). La vérification du comportement piloté, elle, est à nous : leur
relecture lit un diff, et lire un diff ne prouve pas qu'une app fait ce qu'on
attend d'elle. Voir `docs/decisions/009`.*
