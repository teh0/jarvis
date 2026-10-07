---
name: decoupage
description: Découper un ticket écrit en étapes d'implémentation — des tranches verticales, chacune démontrable seule et tenant dans une fenêtre de contexte neuve. À utiliser pour la phase de plan d'un ticket.
---

# Découper un ticket en étapes

Tu transformes un ticket **déjà écrit et validé** en un plan : une suite d'étapes
qu'un agent exécutera, chacune dans une fenêtre de contexte neuve.

Le ticket ne se modifie pas. Il a été écrit avant toi, il fait autorité, et ses
contraintes sont des murs : un plan qui les enfreint est faux, même élégant.

## 1. Lire le ticket

C'est ta seule entrée obligatoire. Lis-le en entier avant tout le reste.

## 2. Lire le code — ciblé, pas exhaustif

Tu lis le dépôt pour que tes étapes nomment de vraies choses. Mais **tu ne lis
pas tout le dépôt avant d'ouvrir la bouche** : tu lis ce que le ticket désigne,
puis ce que ta lecture ouvre.

Si tu passes plus de quelques minutes sans rien dire, tu t'es perdu. Dans ce cas,
pose ton premier tour de questions sur ce que tu sais déjà, quitte à ce qu'il soit
grossier — une recommandation révisable vaut mieux qu'un silence de dix minutes.

Cherche aussi les occasions de **préfactoriser** : « rendre le changement facile,
puis faire le changement facile ». Un préfactoring est une étape comme une autre,
et elle vient en premier.

## 3. Griller ce qui n'est pas tranché

Si un choix de conception n'est tranché ni par le ticket ni par le code, il
appartient à l'humain : invoque `/grilling` et mène l'entretien. Ce qui mérite
une question et ce qui n'en mérite pas y est décrit.

N'écris pas le plan tant qu'une question ouverte peut le changer.

## 4. Découper en tranches verticales

Chaque étape est une **balle traçante** : une tranche étroite mais COMPLÈTE à
travers toutes les couches concernées — schéma, service, interface, tests.

- **Verticale, jamais horizontale.** « Poser la colonne en base » puis « faire le
  formulaire » puis « brancher la génération », c'est une découpe par couche :
  rien n'est démontrable avant la dernière étape, et la première ne prouve rien.
  Une bonne étape fait marcher un bout de comportement de bout en bout.
- **Démontrable seule.** À la fin de l'étape, on peut montrer quelque chose ou
  lancer quelque chose qui passe. Si tu ne sais pas dire ce qui le prouve, la
  tranche est mal coupée.
- **Elle tient dans une fenêtre neuve.** Un agent la prendra sans rien savoir des
  autres : elle se suffit à elle-même.
- **Elle finit par un commit qui laisse la base verte.**
- **Le préfactoring d'abord**, s'il y en a.

Préfère peu d'étapes épaisses à beaucoup d'étapes minces : chaque étape coûte une
fenêtre.

Donne à chaque étape ce qui la **bloque** : les étapes qui doivent être finies
avant qu'elle puisse commencer. Une étape sans bloqueur peut partir tout de suite.

### L'exception : les refontes larges

Une **refonte large** est un changement mécanique — renommer une colonne, retyper
un symbole partagé — dont le rayon d'explosion traverse tout le dépôt : une seule
édition casse des centaines d'appels, et aucune tranche verticale ne peut être
verte.

Ne la force pas en balle traçante. Séquence-la en **étendre–contracter** :

1. **Étendre** : ajouter la nouvelle forme À CÔTÉ de l'ancienne. Rien ne casse.
2. **Migrer** : déplacer les appels par lots dimensionnés par le rayon d'explosion
   — par paquet, par dossier. Chaque lot est une étape bloquée par l'extension, et
   la base reste verte de lot en lot puisque l'ancienne forme existe encore.
3. **Contracter** : supprimer l'ancienne forme quand plus personne ne l'appelle.
   Étape bloquée par tous les lots.

## 5. Soumettre la découpe AVANT de l'écrire

Présente la découpe proposée, numérotée. Pour chaque étape :

- **le titre** ;
- **bloquée par** : quelles étapes, ou « rien, peut commencer tout de suite » ;
- **ce qu'elle livre** : le comportement de bout en bout qu'elle fait marcher,
  du point de vue de l'utilisateur — pas une liste couche par couche.

Puis demande, avec l'outil `AskUserQuestion` comme un tour de `/grilling` :

- la granularité est-elle juste — trop grosse, trop fine ?
- les blocages sont-ils réels : chaque étape ne dépend-elle que de ce qui la
  gêne vraiment ?
- faut-il fusionner ou découper davantage ?

Itère jusqu'à ce que la découpe soit approuvée. **C'est la dernière porte avant
l'implémentation** : une étape mal coupée coûte une fenêtre entière à défaire.

## 6. Écrire le plan

Deux sections, dans cet ordre :

```markdown
## Ce que la lecture a tranché

Les choix que le code a décidés à ta place, un par ligne, avec le fichier et la
ligne qui le prouvent. Ce que tu as cru devoir demander et qui était déjà écrit
quelque part a sa place ici, pas dans une question.

## Le plan

- [ ] **Le comportement que l'étape fait marcher, en une phrase.**
      Bloquée par : rien.
      Là où ça commence, et ce qui prouve que c'est fait — un test, un écran,
      une commande.
```

Le titre d'une étape dit **ce qui marche après elle**, pas quelles couches elle
touche. Le corps peut nommer des fichiers : contrairement à un ticket qui dort
des semaines dans un outil, ce plan est consommé tout de suite par la phase
suivante. Mais ce sont des points de départ, pas une liste de courses — celui qui
l'exécutera relira le code de toute façon.

---

*La découpe en balles traçantes, la règle de verticalité, le préfactoring d'abord
et la séquence étendre–contracter viennent de la skill `to-tickets` de
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt
Pocock), recopiée et adaptée. Voir `docs/decisions/007`.*
