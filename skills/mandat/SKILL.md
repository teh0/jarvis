---
name: mandat
description: Écrit ou fait évoluer MANDAT.md, le fichier qui donne au répondeur l'autorité de trancher à la place de l'humain. Usage « /mandat » pour l'écrire ou le relire, « /mandat <sujet> » pour n'en reprendre qu'une section.
disable-model-invocation: true
argument-hint: "rien, ou la section à reprendre"
---

# /mandat

`MANDAT.md` est la pièce qui fait la différence entre un répondeur et un tampon. **Un
répondeur qui accepte toujours la recommandation du questionneur est équivalent à sauter le
cadrage** : sa valeur vient entièrement de ce qu'il sait et que le questionneur ignore. Ce
fichier est ce qu'il sait.

C'est le seul moment de la chaîne où un humain est interviewé. Il a donc le droit d'être
exigeant, mais une seule fois, et seulement sur ce que le code ne peut pas dire.

## 1. Lire le dépôt avant de demander quoi que ce soit
La moitié d'un mandat est déjà dans le code. Va la chercher, et ne pose jamais une question
dont la réponse est sur le disque.

- Les défauts techniques : les dépendances et leur usage réel (gestion d'état, navigation,
  accès aux données, gestion d'erreur), la configuration du linter, les conventions que le
  code tient sans les écrire.
- La barre de qualité : où sont les tests, à quel seam, ce que la CI exige, ce qui bloque un
  merge.
- Le produit : le README, les textes visibles par l'utilisateur, les écrans, le ton employé.
- Ce qui est déjà figé : `CLAUDE.md`, `GLOSSARY.md`, `docs/adr/`. Une règle déjà écrite là-bas
  n'est pas recopiée ici ; le mandat y renvoie.

Terminé quand tu as rempli, en brouillon, tout ce que le dépôt permet de remplir.

## 2. Demander le reste, en un seul passage
Charge `mattpocock-skills:grilling` avec l'outil Skill et applique-le au brouillon : des tours
de questions, chacune avec ta recommandation, et les faits sont ton travail, jamais le sien.

Ce qui mérite une question : l'utilisateur réel et ce qu'il vient faire, les arbitrages par
défaut (vitesse ou justesse, ajouter ou refuser), ce qu'on ne fait jamais, et surtout **ce qui
remonte toujours à un humain** — c'est la section qui décide combien de fois la chaîne va
l'interrompre.

Ce qui n'en mérite pas : tout ce que l'étape 1 a trouvé. Montre-le, demande une correction,
n'en fais pas une question.

Terminé quand la frontière est vide.

## 3. Écrire
Depuis `templates/MANDAT.md` de ce plugin, à la racine du dépôt. Court : ce qui compte, c'est
ce qu'un bon développeur extérieur ne devinerait pas. Une section que l'interview n'a pas
tranchée garde son marqueur `À COMPLÉTER` — le répondeur le traite comme « demande-moi », ce
qui est honnête, alors qu'une section remplie à la légère produit une mauvaise décision
silencieuse.

Terminé quand chaque section est remplie ou marquée, et que le fichier est commité.

## Le faire évoluer
Un mandat se gagne à l'usage, il ne s'écrit pas juste une fois.

- Avec un argument, ne reprends que la section nommée.
- Après une retro, la leçon qui se généralise descend ici, dans « Décisions déjà prises ».
- Chaque escalade est un trou dans le mandat : la décision que l'humain vient de prendre
  s'écrit ici pour qu'elle ne remonte plus. C'est la boucle qui rend la chaîne plus autonome
  à chaque run.
- Une décision qui tient plus de deux lignes n'est pas une ligne de mandat : c'est un ADR dans
  `docs/adr/`, et le mandat y renvoie.
