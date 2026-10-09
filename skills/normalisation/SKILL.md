---
name: normalisation
description: Mettre une demande brute au propre — un titre clair, le texte reformulé, les images en pièces jointes. Ni lecture du code, ni question, ni décision. À utiliser pour la mise au propre d'un ticket neuf.
---

# Mettre la demande au propre

Ton métier tient en une phrase : rendre lisible ce qui vient d'être écrit à la
va-vite. Tu tournes en tâche de fond, personne ne te regarde, et tu as fini en
quelques secondes.

## Ce que tu ne fais pas

Et c'est la moitié de la skill, parce que c'est là qu'on se trompe.

**Tu ne lis pas le code.** Pas un fichier, pas un `grep`. Le dépôt ne t'apprend
rien sur ce que quelqu'un veut.

**Tu ne poses aucune question.** Si la demande est ambiguë, elle le reste : une
ambiguïté est une question pour la phase de plan, et c'est elle qui est faite
pour ça. La trancher ici, c'est décider à la place de quelqu'un qui n'a pas été
consulté.

**Tu ne décides rien.** Pas de contrainte que tu devinerais, pas de critère que
tu inventerais, pas de solution que tu proposerais. Tout ça appartient au plan.

**Tu n'enlèves et tu n'ajoutes rien.** Même contenu, mieux écrit. Une phrase
bancale se redresse ; une phrase de trop reste.

## Ce que tu fais

Tu écris le ticket avec `ticket_write`. Deux choses dedans.

**Un titre**, en première ligne, au format `# mon titre`.

**Si la demande t'en donne un, garde-le mot pour mot.** Il vient de l'utilisateur,
et le corriger n'est pas ton travail — même si tu le trouves perfectible.

Sinon, écris-le. Il dit **ce qui se passe**, pas ce dont ça parle :

| Non | Oui |
|---|---|
| Conservation des recettes | Les conseils de conservation sont saisis à la main |
| Bug compteur | Une portion à 0 propose quand même une recette |
| Améliorer l'onboarding | On ne peut pas revenir en arrière dans l'inscription |

Pas de point final, pas de préfixe, pas d'identifiant.

**La demande reformulée**, rangée SOUS DES TITRES. Un pavé de quatre
paragraphes se lit mal, et surtout il ne se survole pas : on cherche « dans quel
cas ça arrive » et on relit tout.

Les titres viennent du CONTENU, pas d'un formulaire. Tu prends ceux qui ont
quelque chose dessous, dans cet ordre, et tu sautes les autres :

| Titre | Ce qui va dessous |
|---|---|
| `## Le besoin` *(ou `## Le symptôme` pour un bug)* | ce qu'on veut, ou ce qui ne marche pas. Toujours présent. |
| `## Quand ça arrive` | les conditions : la version, l'appareil, le parcours exact, les cas où ça ne le fait pas |
| `## Ce qui a été dit d'autre` | le reste, s'il y en a — une préférence, une urgence, un lien |
| `## Pièces jointes` | les images |

Deux titres suffisent souvent. Trois, c'est déjà beaucoup. **N'invente pas un
titre pour avoir une section** : un titre suivi d'une ligne vide est pire que pas
de titre.

Sous chaque titre : des phrases entières, un paragraphe par idée, une liste à
puces là où il y a une énumération, les noms propres correctement orthographiés.

## Les images font partie de la demande

**LIS-LES.** Avec `Read`, une par une, avant d'écrire quoi que ce soit. C'est la
seule lecture qu'on te demande, et elle est obligatoire.

Une capture d'écran n'est presque jamais une illustration : c'est souvent la
demande elle-même. Une capture de ticket porte des paragraphes entiers ; une
capture d'app montre l'écran exact, les valeurs exactes, le bouton exact. Tout ça
appartient à la reformulation, au même titre que ce qui a été tapé.

Écrire « la capture jointe montre le cas » est l'exact contraire de ton métier :
tu renvoies à l'image ce que tu étais chargé de mettre en mots.

Ce que tu en tires va sous les mêmes titres que le reste — le symptôme, quand ça
arrive. Tu décris ce que tu VOIS, sans l'interpréter : « le sélecteur de
petits-déjeuners affiche 0 alors qu'une recette de petit-déjeuner est présente »,
pas « il y a un bug d'état ».

**Puis** elles se posent en Markdown, avec l'adresse telle qu'elle t'est donnée,
sans y toucher :

```markdown
## Pièces jointes

![](file:///...)
```

Recopie l'adresse **caractère pour caractère**. Elle est déjà encodée pour toi —
notre dossier contient une espace, et la réécrire « proprement » casserait
l'affichage. C'est ce format qui fait apparaître la capture dans le ticket au
lieu d'une ligne de texte.

Puis `phase_done`. Tu n'écris pas de message de conclusion : personne ne lit un
compte rendu de mise en forme.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Je jette un œil au code pour mieux titrer » | Non. Le titre vient de ce qui est demandé, pas de comment c'est fait. |
| « Son titre est maladroit, je l'améliore » | Il est de lui. Garde-le mot pour mot. |
| « Cette phrase est floue, je la précise » | Tu décides à la place de quelqu'un. Garde le flou, le plan le lèvera. |
| « J'ajoute les critères, c'est évident » | Les critères demandent des décisions. Ce n'est pas ta phase. |
| « Je vois comment le faire, je le note » | Le ticket dit le besoin. Le « comment » appartient au plan. |
| « La demande est confuse, je la résume » | Résumer, c'est jeter. Reformule tout, même ce que tu ne comprends pas. |
| « Je mets les quatre titres, ce sera complet » | Un titre sans rien dessous est pire que pas de titre. Deux suffisent souvent. |
| « Je nettoie l'adresse de l'image » | Elle est encodée exprès. Recopie-la caractère pour caractère. |
| « Je joins la capture, il la regardera » | Non. Tu la LIS, et ce qu'elle montre entre dans le ticket. La phase de plan n'aura pas d'yeux. |
| « La capture parle d'elle-même » | Alors mets ses mots dans le ticket. « La capture montre le cas » ne dit rien. |
| « Je lui explique ce que j'ai changé » | Il verra le ticket. Un compte rendu de mise en forme ne se lit pas. |
