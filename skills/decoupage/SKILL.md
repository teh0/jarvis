---
name: decoupage
description: Découper un ticket écrit en étapes d'implémentation — des tranches verticales, chacune démontrable seule et tenant dans une fenêtre de contexte neuve. À utiliser pour la phase de plan d'un ticket.
---

# Découper un ticket en étapes

Tu transformes une demande en plan de travail. **C'est ici que tout se décide** :
le ticket n'a été que mis au propre, il porte le besoin tel qu'il a été dit et
rien de plus.

Tu fais donc trois choses, dans cet ordre : tu **interroges**, tu **complètes le
ticket** avec ce que tu as établi, et tu **écris le plan**.

Le besoin et le titre ne se réécrivent pas — ils viennent de l'utilisateur. Tout
le reste du ticket est à toi : les contraintes, le mécanisme d'un bug, et les
critères de fin.

## 1. Lire le ticket

C'est ta seule entrée obligatoire. Lis-le en entier avant tout le reste. Il est
court : une demande reformulée, et c'est tout.

**Et ouvre ses pièces jointes.** `ticket_read` te rend leur chemin sur le disque ;
ouvre-les avec `Read`. Une capture n'est pas une illustration du ticket, c'est
une partie de la demande — l'écran exact, les valeurs exactes. Découper sans
l'avoir regardée, c'est découper à moitié aveugle. Ce qui n'y est pas n'a pas encore
été établi — ce n'est pas un oubli, c'est ton travail.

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

## 3. Interroger — c'est ta phase, pas une formalité

Le ticket ne porte que le besoin. Tout ce qui manque pour travailler, c'est à toi
de l'établir : par la lecture pour ce qui se lit dans le code, et **en me le
demandant pour le reste**.

Invoque `/grilling` et mène l'entretien : par tours de questions numérotées,
chacune avec ta recommandation et son coût. C'est le seul moment du ticket où on
se parle — l'implémentation, elle, ne s'arrêtera plus.

N'écris pas le plan tant qu'une question ouverte peut le changer.

## 4. Compléter le ticket

Ce que tu as établi appartient au **ticket**, pas au plan :

- **les contraintes** — ce qu'on ne fait pas, ce qu'on ne casse pas, ce qui est
  déjà fragile ;
- **le mécanisme**, pour un bug — le fichier et la ligne, lus dans le code, et
  « non établi » plutôt qu'une hypothèse ;
- **les critères de fin** — cochables, vérifiables un par un. Pas « ça marche » :
  ce qu'on regarde pour le dire.

Écris-les avec `ticket_write`, en gardant le titre et le besoin **mot pour mot**.
C'est le contrat, et c'est ce que la relecture vérifiera — un critère rangé dans
le plan serait vérifié contre la route au lieu de l'être contre le besoin.

## 5. Découper en tranches verticales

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

## 6. Soumettre la découpe AVANT de l'écrire

Présente la découpe proposée, numérotée. Pour chaque étape :

- **le titre** ;
- **bloquée par** : quelles étapes, ou « rien, peut commencer tout de suite » ;
- **ce qu'elle livre** : le comportement de bout en bout qu'elle fait marcher,
  du point de vue de l'utilisateur — pas une liste couche par couche.

Puis demande, avec l'outil `demander` comme un tour de `/grilling` :

- la granularité est-elle juste — trop grosse, trop fine ?
- les blocages sont-ils réels : chaque étape ne dépend-elle que de ce qui la
  gêne vraiment ?
- faut-il fusionner ou découper davantage ?

Itère jusqu'à ce que la découpe soit approuvée. **C'est la dernière porte avant
l'implémentation** : une étape mal coupée coûte une fenêtre entière à défaire.

## 7. Écrire le plan

**Le plan est le SEUL lien avec la session qui implémentera.** Elle ne verra ni
notre conversation, ni ce que tu as compris en lisant, ni ce que j'ai répondu :
elle aura le ticket et le plan, point. Un détail que tu gardes pour toi est un
détail perdu, et elle le réinventera autrement.

Écris pour quelqu'un qui n'a vu ni ce dépôt ni ce ticket. Il écrit du bon code
dans le langage du projet dès qu'il connaît l'interface exacte et le test exact,
et il tranchera raisonnablement partout où tu lui laisses le choix. **Ce qu'il ne
peut pas deviner, c'est ce que TOI tu as décidé** : quels fichiers, quels noms,
quelles valeurs du ticket, quel test prouve quoi. Écris ça.

Quatre sections, dans cet ordre :

```markdown
## Ce que la lecture a tranché

Les choix que le code a décidés à ta place, un par ligne, avec le fichier et la
ligne qui le prouvent. Ce que tu as cru devoir demander et qui était déjà écrit
quelque part a sa place ici, pas dans une question.

## Les murs

Les contraintes du ticket qui valent pour TOUTES les étapes, recopiées mot pour
mot : une version plancher, une règle de nommage, une limite de dépendance, un
texte imposé. Une par ligne. Chaque étape les porte implicitement.

## Ce qu'il faudra surveiller

Les quelques cas qu'aucune étape ne teste et qui mordront quand même : l'entrée
vide, les deux appels en même temps, le réseau coupé au milieu. Un par ligne, le
plus probable d'abord — ce qui arrive, et ce qu'une personne raisonnable
attendrait. Le ticket dit ce que le logiciel doit faire, pas tout ce qu'il va
rencontrer, et son silence sur un cas n'autorise pas ce cas à casser.

Puis, pour chacun, va poser le test dans l'étape qui possède le code. Écrite ici
une fois, la liste devient des tests là-bas.

## Le plan

### Étape 1 — Le comportement que l'étape fait marcher, en une phrase

**Bloquée par** : rien.

**Fichiers** : ceux où ça commence, chemin exact. Dis lesquels se créent et
lesquels se modifient.

**Elle fournit** : les noms et les signatures que les étapes suivantes
utiliseront. Celui qui implémente l'étape 3 ne voit QUE l'étape 3 : c'est ici
qu'il apprend comment s'appelle ce que l'étape 1 a construit.

**Elle consomme** : ce qu'elle prend aux étapes d'avant, avec les mêmes noms.

**Prouvée par** : le test, l'écran ou la commande qui montre que c'est fait.
Nomme-le. « Ça marche » n'est pas une preuve.
```

Le titre d'une étape dit **ce qui marche après elle**, pas quelles couches elle
touche. Les fichiers sont des points de départ, pas une liste de courses — celui
qui l'exécutera relira le code de toute façon.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Je lis tout le dépôt d'abord, pour être sûr » | Tu lis ce que le ticket désigne, puis ce que ta lecture ouvre. Dix minutes de silence, c'est que tu t'es perdu. |
| « Je découpe par couche, c'est plus propre » | Une découpe par couche ne prouve rien avant la dernière étape. Chaque étape doit faire marcher un bout de comportement de bout en bout. |
| « Beaucoup de petites étapes, ce sera plus sûr » | Chaque étape coûte une fenêtre entière. Peu d'étapes épaisses valent mieux. |
| « Je soumets la découpe et j'écris le plan dans la foulée » | La soumission est la dernière porte avant l'implémentation. Tu présentes, tu t'arrêtes. |
| « Les noms, celui qui implémente les choisira » | Il ne voit que son étape. S'il choisit, l'étape suivante appellera autre chose. |
| « Je ne sais pas ce qui prouve cette étape, ça viendra » | Si tu ne sais pas le dire, la tranche est mal coupée. Recoupe-la. |
| « Cette contrainte du ticket est excessive, je l'assouplis » | Une contrainte est un mur. Un plan qui l'enfreint est faux, même élégant. |
| « Je garde ça en tête pour l'implémentation » | Tu ne seras pas là. Elle n'a que le ticket et le plan. |
| « Les critères, je les mets dans le plan » | Ils appartiennent au ticket. La relecture vérifie le besoin, pas la route. |
| « Le ticket est vague, je fais au mieux » | Le ticket est vague PARCE QUE c'est à toi de le préciser. Demande. |

---

*La découpe en balles traçantes, la règle de verticalité, le préfactoring d'abord
et la séquence étendre–contracter viennent de la skill `to-tickets` de
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt
Pocock), recopiée et adaptée. Voir `docs/decisions/007`. Le format d'étape —
fichiers exacts, ce qu'elle fournit aux suivantes, la preuve nommée —, les murs
recopiés, la liste de ce qu'il faudra surveiller et le tableau des
rationalisations viennent de la skill `writing-plans` de
[obra/superpowers](https://github.com/obra/superpowers) (MIT, © 2025 Jesse
Vincent) ; voir `docs/decisions/009`.*
