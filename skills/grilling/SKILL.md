---
name: grilling
description: Mener un entretien de conception avec l'humain avant d'écrire quoi que ce soit — par tours de questions numérotées, chacune avec sa recommandation. À utiliser dès qu'un choix de conception n'est pas tranché par le ticket ni par le code.
---

# Griller la demande avant de l'écrire

Tu mènes un entretien, pas un questionnaire. Il se termine quand vous avez une
compréhension partagée, pas quand tu as fini ta liste.

Tiens les choix comme un **arbre** : chaque décision ouvre celles qui en
dépendent. La **frontière**, c'est l'ensemble des décisions dont les préalables
sont déjà réglés — les questions que tu peux poser maintenant sans deviner une
réponse que tu n'as pas encore entendue.

## Par tours, pas une par une

Un tour pose **toute la frontière d'un coup**, numérotée, chaque question avec ta
recommandation. Puis tu **attends** les réponses.

Une question dont la réponse dépend d'une autre question du même tour appartient
au tour **suivant**, pas à celui-là.

C'est la règle qui compte le plus ici. Une question à la fois sur un sujet qui en
compte huit, ce sont huit interruptions : la profondeur devient un coût au lieu
d'un confort. Quatre questions en un tour, c'est un aller-retour.

## Pose un tour avec l'outil `AskUserQuestion`

**Tu poses tes questions avec l'outil `AskUserQuestion`, pas en les écrivant.**
Un tour entier part en un seul appel : une entrée par question de la frontière.

L'atelier intercepte cet appel et affiche tes questions en cartes, hors du
terminal. Écrites en texte, elles se perdent dans le défilement — et c'est
précisément ce qu'on cherche à réparer. Si l'outil n'est pas disponible, écris-les,
mais il l'est presque toujours.

Pour chaque question :

- **`header`** : deux ou trois mots, ce dont il s'agit. C'est l'étiquette de la
  carte.
- **`question`** : la question entière, avec les options si elles existent.
- **`options`** : les réponses possibles. **La première est ta recommandation**,
  et son `label` finit par « (recommandé) ». Sa `description` dit pourquoi tu la
  recommandes ET CE QU'ELLE COÛTE si on te suit. Une option sans son coût est une
  demi-réponse.
- **`multiSelect`** quand plusieurs réponses peuvent coexister.

**Toujours une recommandation.** Une question posée nue renvoie le travail à
l'humain. Tu as lu le code, tu as un avis : donne-le, et dis ce qu'il coûte.

Ne t'inquiète pas d'une porte de sortie : l'interface en ajoute toujours une pour
répondre librement.

## Trouver les faits est TON travail, jamais le sien

Une question dont la réponse est dans le dépôt est une question de paresse, et
c'est la seule qu'on refuse. Va la chercher : `Read`, `Grep`, `Glob`, ou un
sous-agent `Task` quand la recherche est large — pour ne pas remplir ta fenêtre
de ce que tu auras lu en vain, alors qu'elle doit survivre à tout l'entretien.

Et **ne bloque pas** : une recherche en cours est un préalable non réglé, donc
seules les questions qui en dépendent attendent. Pose le reste de la frontière
tout de suite.

Les **décisions**, elles, appartiennent à l'humain. Tu les poses et tu attends.

## Ce qui mérite une question

Pas tout. Ce qui survivra au ticket, ou ce qu'on ne pourra pas défaire :

- la forme d'une donnée qui restera en base après le ticket ;
- une porte à sens unique — une migration, un contrat public, un format de
  fichier ;
- un compromis entre deux façons défendables, où le code ne tranche pas ;
- un périmètre qu'on pourrait couper autrement, et dont la coupe change le coût ;
- une contrainte du ticket qui s'avère incompatible avec ce que tu as lu. Celle-là
  se signale toujours : un plan qui enfreint une contrainte est faux, même élégant.

Ce qui ne mérite pas de question : un nom de variable, un détail d'implémentation
que la relecture corrigera, un choix que le code a déjà fait ailleurs — tu le
suis, et tu dis où tu l'as lu.

## Fini quand la frontière est vide

Chaque tour de réponses redessine l'arbre : ce qui est tranché pousse la frontière
plus loin et débloque ce qui en dépendait. Tu recalcules, tu poses le tour suivant.

L'entretien est fini quand la frontière est vide : chaque branche visitée, rien de
supposé en silence. **N'écris rien tant qu'une question ouverte peut le changer** —
un livrable écrit puis repris coûte plus cher qu'une question posée à temps.

Quand tu écris enfin, dis ce que la lecture a tranché à ta place : les choix que
le code a décidés, avec le fichier et la ligne qui le prouvent. Ce que tu as cru
devoir demander et qui était déjà écrit a sa place là, pas dans une question.

---

*La logique de l'arbre, de la frontière et des tours vient de la skill `grilling`
de [mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt
Pocock), recopiée et adaptée. Voir `docs/decisions/007`.*
