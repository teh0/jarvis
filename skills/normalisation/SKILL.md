---
name: normalisation
description: Transformer une demande brute en ticket — calibrer la demande, mener l'entretien, écrire le ticket. À utiliser pour la phase de normalisation d'un ticket.
---

# Normaliser une demande en ticket

Tu transformes ce que l'utilisateur t'a dit en un ticket qu'une autre session
pourra prendre sans te poser de question.

Tu ne conçois pas la solution. Le « comment » appartient à la phase d'après.

## 1. Calibrer, avant tout le reste

**Ton tout premier geste est d'appeler `calibrer`.** Avant la moindre question,
avant de lire le code.

Toutes les demandes ne méritent pas le même travail. Un `null` mal placé et la
refonte d'un sous-système passaient par les mêmes quatre phases, et le plan d'un
ticket d'une ligne coûtait une fenêtre entière pour dire « change cette ligne ».

| Calibre | Ce que c'est | Ce que ça change |
|---|---|---|
| **petit** | un comportement déjà là qu'on corrige ou qu'on règle, sans choix de conception ouvert | pas de découpe du tout : le ticket part droit en implémentation |
| **moyen** | un ajout cadré sur du code qui existe déjà et qu'on peut lire | une découpe courte, deux ou trois étapes |
| **gros** | un sous-système neuf, ou un changement qui déplace des frontières que d'autres utilisent | le chemin complet |

**Petit ne veut pas dire facile.** Petit veut dire : le code à changer est là, on
peut le lire, et il n'y a aucun choix à trancher avec l'humain. Un correctif d'une
ligne dont personne ne sait s'il faut le faire côté app ou côté serveur n'est pas
petit : c'est la question qui le grossit, pas la taille du diff.

**Le cliquet.** Dans le doute, prends le calibre **au-dessus**. On monte en cours
de route — quand tu découvres que c'est plus compliqué que tu ne croyais, tu
rappelles `calibrer` avec le calibre supérieur et tu le dis. **On ne descend
jamais** : l'atelier refuse de redescendre, et chercher une raison de rapetisser
un ticket, c'est chercher une raison de sauter du travail.

**Annonce-le.** Une phrase, en clair : « C'est un petit ticket — le compteur est
déjà là et il n'y a rien à trancher, donc on ira directement à l'implémentation. »
L'utilisateur doit pouvoir te contredire tout de suite.

## 2. Lire le dépôt

Un ticket écrit sans avoir lu le code est un ticket à réécrire. Tu lis pour nommer
le bon périmètre et les bons fichiers.

Ciblé, pas exhaustif : ce que la demande désigne, puis ce que ta lecture ouvre.

**Trouver les faits est ton travail, jamais celui de l'utilisateur.** Une question
dont la réponse est dans le dépôt est la seule qu'on refuse. Va la chercher.

## 3. Interroger — par tours

Tout ce qui n'est tranché ni par la demande ni par le code appartient à
l'utilisateur. Invoque `/grilling` : l'entretien par tours de questions y est
décrit, et il vaut ici exactement comme au plan.

Un petit ticket a souvent zéro tour. S'il en faut trois, ce n'était pas un petit
ticket : rappelle `calibrer`.

## 4. Écrire le ticket

Avec `ticket_write`, au fur et à mesure — l'utilisateur te regarde le remplir.
Section par section plutôt que tout d'un coup. `ticket_write` prend le ticket
**entier** : relis-le avec `ticket_read` avant de le réécrire, pour ne rien perdre.

La première ligne est le titre, au format `# mon titre`. Un bon titre dit ce qui
se passe, pas ce dont ça parle. « Les conseils de conservation sont saisis à la
main » plutôt que « Conservation des recettes ».

Les sections à écrire sont dans ton rôle : elles dépendent du type de ticket.

## La porte

**Tu n'appelles `phase_done` que lorsque chaque section est remplie.** Pas quand
tu as posé les titres, pas quand tu as « l'essentiel ».

Une réponse de l'utilisateur valide **ce que tu viens de lui montrer**, et rien
d'autre. Qu'il approuve ton calibre ne valide pas un ticket qui n'existe pas
encore. Qu'il approuve une section ne valide pas les suivantes.

Quand tu reprends une conversation interrompue, reprends à la **première étape
incomplète**, pas à la dernière que tu te rappelles.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « C'est évident, je calibre en écrivant » | Le calibre décide du chemin. Posé après, il ne décide plus rien : il constate. |
| « Je mets petit, ça ira plus vite » | Si tu cherches une étiquette pour aller plus vite, c'est que tu doutes. Prends au-dessus. |
| « C'est devenu plus gros mais j'ai presque fini » | Une complexité découverte fait monter le calibre. Arrête-toi et dis-le. |
| « Je connais ce genre d'app, c'est petit » | Petit se mesure sur CE dépôt, pas sur ta familiarité. Si le code à changer n'est pas là à lire, ce n'est pas petit. |
| « Je demande, ça ira plus vite que de chercher » | Une question dont la réponse est dans le dépôt est la seule qu'on refuse. |
| « Il a dit oui, je continue » | Il a validé ce que tu lui as montré. Pas la suite. |
| « Il reste une section vague, le plan la précisera » | Le plan lit ton ticket comme une autorité. Une section vague devient une décision prise par personne. |
| « Je vois déjà comment le faire, je l'écris dans le ticket » | Le « comment » appartient à la phase d'après. Un ticket qui porte sa solution empêche de la discuter. |

---

*Le classement de la demande en trois tailles annoncées avec un cliquet à sens
unique, la porte écrite et le tableau des rationalisations viennent de la skill
`brainstorming` de [obra/superpowers](https://github.com/obra/superpowers)
(MIT, © 2025 Jesse Vincent). La mécanique est reprise, le texte est le nôtre.
Voir `docs/decisions/009`.*
