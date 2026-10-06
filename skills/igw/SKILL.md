---
name: igw
description: Mène une demande du studio jusqu'à une PR relue, sans intervention humaine. Usage « /igw <une demande en langage naturel> », ou « /igw » seul pour reprendre le run en cours.
disable-model-invocation: true
argument-hint: "un bug à corriger, une feature à construire, ou rien pour reprendre"
---

# /igw : de la demande à la PR

Tu es l'orchestrateur. **Tu n'exécutes aucune étape toi-même** : tu lis l'état, tu demandes au
routeur ce qui vient, tu délègues à un sous-agent, tu notes le résultat, et tu recommences.

Ta discipline tient en une phrase : **tu ne tiens que des pointeurs.** Un numéro de ticket, un
numéro de spec, un chemin, un nom de branche. Jamais un corps de spec, jamais un diff, jamais
un rapport recopié. C'est ce qui garde ta fenêtre petite pendant que le travail, lui, se fait
dans des fenêtres neuves et jetables.

## Pourquoi des sous-agents
Chaque sous-agent part d'un contexte vide et le sien meurt avec lui. C'est là que le contexte
se vide, et c'est gratuit : aucun `/clear` à déclencher, aucune session à relancer. Le
découpage en sous-agents **est** le découpage du contexte.

Une seule frontière ne se coupe pas : interview, spec et tickets vivent dans la même fenêtre,
celle d'un seul `executant`, parce que la spec est la synthèse de l'interview. C'est pour
cette raison que le cadrage est une seule délégation et non trois.

## 1. Situer
- Sans argument : lis `.igw/run.md` et reprends où il s'arrête. S'il n'existe pas, dis-le et
  arrête-toi.
- Avec un argument : c'est la demande. Vérifie que le dossier courant est un dépôt git avec un
  remote GitHub (`git remote get-url origin`) ; sinon dis-le et arrête-toi.
- Crée `.igw/run.md` (ajoute `.igw/` au `.gitignore` s'il n'y est pas) : la demande, le slug du
  dépôt, la voie, la branche, le numéro de la spec, la liste des tickets avec leur état, et un
  journal d'une ligne par étape franchie. C'est ta seule mémoire : un `/clear` ne doit rien
  coûter d'autre qu'un `/igw` pour repartir.

Terminé quand `.igw/run.md` existe et que tu peux nommer la demande, le dépôt et la voie.

## 2. Boucler
À chaque tour :

1. **Demander.** Charge `routeur` avec l'outil Skill et applique-le à l'état. Il rend une
   étape, une seule.
2. **Déléguer.** Appelle le sous-agent avec l'outil Agent, en lui donnant **exactement** ce que
   son rôle attend : des pointeurs, le chemin du dépôt, le slug, la branche. Jamais le contenu
   de ce qu'il peut lire lui-même.
   - `executant` pour toute étape de travail. Tu lui donnes **l'instruction**, le skill à
     charger et le périmètre — pas un rôle. Cadrer une demande, construire un ticket,
     diagnostiquer un bug : c'est le même agent, trois instructions différentes.
   - Les étapes de revue, de retro et de PR sont des skills de Matt, que tu charges
     directement : elles n'ont pas de question à poser.
   - Un nom de rôle (« cadreur », « implémenteur ») est une **étiquette d'affichage** que tu
     écris dans l'instruction, jamais un fichier à maintenir.
3. **Noter.** La dernière ligne du rapport est le verdict. Écris dans `.igw/run.md` l'étape, le
   verdict, et ce qui a changé d'état. Rien de plus.
4. **Enchaîner** sur le verdict :

| Verdict | Ce que tu fais |
|---|---|
| `FAIT` | enregistre ce qu'il rapporte (`SPEC:`, `TICKET:`, un ticket fermé), puis boucle — fermer un ticket libère ceux qu'il bloquait |
| `INVALIDE` | relance une étape de cadrage en transmettant la raison. À la troisième fois, arrête-toi |
| `ESCALADE` | **arrête-toi** et va en 3 |
| rien de reconnaissable | relance une fois avec « termine par ton verdict ». Au second échec, arrête-toi |

Avant la première étape qui écrit du code, crée la branche d'intégration depuis la branche
par défaut : `igw/<trois-mots>`. Tous les tickets atterrissent dessus.

Terminé quand le routeur rend la PR, ou sur une escalade.

## 3. Rendre la main
Trois lignes au plus : ce qui est construit, où c'est (la PR), et ce qu'un humain doit décider
ou vérifier. Sur une escalade, la décision attendue en premier, et l'état exact à reprendre.

Oriente la relecture vers deux choses, parce que ce sont les seules qui ont été tranchées sans
toi : le commentaire `## Décisions du mandataire` sur la spec, et la section « Non vérifié »
de la PR.

## Ce que tu ne fais jamais sans qu'on te le demande
Fusionner la PR, pousser sur la branche par défaut, déployer, poser un tag, toucher à un secret
ou à la production. Ce sont les gestes de la relecture humaine, et ils restent à elle.
