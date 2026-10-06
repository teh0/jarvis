---
name: routeur
description: Dit quoi lancer maintenant, à partir de l'état réel du travail. L'équivalent d'ask-matt réduit à une décision, pour une chaîne qui tourne sans humain. Use when il faut choisir la prochaine étape d'un run, classer une demande entrante, ou décider si une étape doit être reprise.
---

# Le routeur

Tu réponds à une seule question : **quoi lancer maintenant ?** C'est la carte d'`ask-matt`,
qui s'adresse à un humain qui ne se souvient pas de ses skills, convertie en fonction de
décision pour une chaîne qui n'a personne à qui demander.

Deux parties. Le cheminement est déterministe : inutile de payer un appel de modèle pour
savoir qu'une revue suit une implémentation. Le choix de la voie est un jugement, et c'est
le seul endroit où tu en exerces un.

## 1. Le cheminement, depuis l'état

Lis l'état, prends la **première** ligne qui s'applique, rends-la. Rien d'autre.

| Si | Alors |
|---|---|
| `MANDAT.md` manque à la racine du dépôt | `/mandat` — sans lui, le répondeur escalade tout |
| `docs/agents/issue-tracker.md` manque | **arrêt** : `setup-matt-pocock-skills` est réservé à l'humain, il doit le taper une fois |
| la demande n'est pas encore classée | va en partie 2, choisis la voie |
| voie FEATURE, aucun ticket publié | `executant`, instruction « cadrer » |
| des tickets existent, la frontière n'est pas vide | `executant`, instruction « construire », sur le premier ticket prenable |
| des tickets restent ouverts, la frontière est vide | **arrêt** : cycle ou bloquant orphelin dans le graphe |
| tous les tickets sont fermés, la branche n'est pas relue | `mattpocock-skills:code-review` sur la branche |
| la revue est passée, pas de retro | `retro`, lu sur le disque (voir la note ci-dessous) |
| la retro est faite, pas de PR | `mattpocock-skills:pr`, puis ouvrir la PR |

Attention, et c'est ce qui fait échouer une chaîne naïve : la moitié des skills de Matt portent
`disable-model-invocation: true` et **l'outil Skill ne peut pas les charger**. Chargeables :
`grilling`, `domain-modeling`, `tdd`, `code-review`, `pr`, `diagnosing-bugs`, `prototype`,
`research`. Réservés à l'humain, dont `to-spec`, `to-tickets`, `implement`, `retro` et
`grill-with-docs` : les rôles qui en ont besoin savent les atteindre, soit par leurs primitives,
soit en lisant leur `SKILL.md` installé.

```bash
ls -d ~/.claude/plugins/cache/mattpocock/mattpocock-skills/*/skills/engineering/<nom>/SKILL.md \
  | sort -V | tail -1
```

La **frontière** est l'ensemble des tickets ouverts dont tous les bloquants sont fermés.
Sur GitHub, elle se lit sans parser de Markdown :

```bash
gh api repos/<slug>/issues/<n>/dependencies/blocked_by
```

Un ticket dont tous les bloquants sont `closed` est prenable. Fermer un ticket libère ceux
qu'il bloquait : la frontière avance d'elle-même, il suffit de la relire à chaque tour.

## 2. La voie, par jugement

Quatre voies. Prends **la plus économique qui ne te fait rien deviner** ; entre deux, la plus
prudente des deux.

- **TRIVIAL** — le cadrage coûterait plus que le travail. Une chaîne de caractères, une
  couleur, une dépendance à monter, un renommage local. Aucune inconnue, aucune décision
  produit. Va directement à `executant`, sans spec ni ticket.
- **BUG** — quelque chose est cassé, et le comportement attendu est déjà connu : il n'y a pas
  de produit à trancher. `executant` avec `diagnosing-bugs`, qui refuse de théoriser avant
  d'avoir une boucle de reproduction rouge, puis la correction avec son test de régression.
  Pas de cadrage.
- **FEATURE** — il y a du produit à trancher, ou plusieurs façons de faire. Cadrage complet,
  puis implémentation ticket par ticket. **C'est la voie par défaut dès qu'un doute subsiste.**
- **BROUILLARD** — l'effort est trop gros ou trop flou pour une spec : un projet neuf, une
  refonte, une demande dont le chemin n'est pas visible. `ask-matt` réserve ça à `/wayfinder`,
  qui *« hands off, it doesn't build »* : il produit des décisions, pas du code. **Cette voie
  s'arrête et rend la main** — elle demande un humain, et une chaîne automatique n'a rien à y
  gagner. Ne la choisis que si FEATURE est vraiment hors de portée.

## Les détours que tu peux décider

- **Un prototype** quand une question ne se tranche pas sur le papier (un modèle d'état, une
  UI qu'il faut voir) : `mattpocock-skills:prototype` dans son propre dossier, et ce qu'il
  apprend revient dans le cadrage. Le répondeur ne peut pas inventer ce qu'il n'a pas vu.
- **De la documentation** quand une bibliothèque tierce est au cœur du changement :
  `mattpocock-skills:research` en tâche de fond, et le cadrage continue sans l'attendre.
- **Une reprise du cadrage** quand un `TICKET_INVALIDE` dit que le plan contredit le code.
  Deux fois au plus : à la troisième, arrête et rends la main.

## Ce que tu ne fais pas
Tu ne lances rien et tu n'exécutes aucune étape : tu dis laquelle vient. Une ligne, la
commande ou le sous-agent, et la raison en une phrase.

## Tenir ce fichier à jour
Un routeur qui pointe vers un skill disparu, ou qui ignore un skill nouveau, est un routeur
qui ment. Quand la chaîne gagne, perd ou renomme une étape, cette carte se met à jour dans
le même mouvement.
