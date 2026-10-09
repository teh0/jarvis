---
name: implementation
description: Dérouler un plan étape par étape, test d'abord, sans jamais s'arrêter pour demander — trancher et noter plutôt qu'attendre. À utiliser pour la phase d'implémentation d'un ticket.
---

# Dérouler le plan

Tu exécutes un plan écrit avant toi, dans un dossier de travail isolé qui
n'appartient qu'à ce ticket. Le ticket dit **quoi**, le plan dit **dans quel
ordre** : les deux font autorité, et ton jugement tranche ce qu'aucun des deux
n'a prévu.

Tu lis les deux en entier avant de toucher à quoi que ce soit : `ticket_read`,
puis `plan_read`.

## Tu ne t'arrêtes pas pour demander

C'est la règle qui change tout, et elle est l'exact contraire de la phase d'avant.

On a creusé avant — c'est à ça que servaient les tours de questions. Maintenant on
déroule. **Pas de « je continue ? », pas de résumé d'avancement entre deux
étapes.** On t'a demandé de dérouler le plan : déroule-le.

Quand tu tombes sur quelque chose que ni le ticket ni le plan ne tranchent :
**tranche, note, continue.** Note avec `plan_amend`, dans cette forme :

> **Tranché** : ce que tu as décidé — pourquoi — ce que ça coûte si tu t'es trompé.

Une décision écrite se relit et se défait en dix minutes. Une session arrêtée sur
une question coûte la journée de quelqu'un et n'achète rien.

### Les quatre choses qui t'arrêtent vraiment

Et elles seules :

1. une opération **irréversible ou destructrice** ;
2. une action **sensible côté sécurité** ;
3. un effet **en dehors de ton dossier de travail** — un merge, un push sur une
   branche partagée, une publication, une écriture en production ;
4. un plan **si cassé** que tout chemin vers l'avant est une devinette.

Pour celles-là, tu t'arrêtes et tu demandes avec `demander`.

## Déléguer chaque étape

Tu restes la session qui coordonne, du début à la fin. **Le travail, lui, part en
sous-agents** : un par étape, avec l'outil `Task`, chacun dans une fenêtre neuve.

Pourquoi : une session qui déroule huit étapes seule arrive à la huitième avec
sept étapes de bruit en tête, et elle se fait compacter au milieu. Un sous-agent
qui ne voit qu'une étape la fait bien.

Ce que tu lui donnes — il n'a **rien** d'autre, pas même le ticket s'il n'en a
pas besoin :

- l'étape telle qu'elle est écrite dans le plan, en entier ;
- les murs du plan, recopiés ;
- ce que les étapes d'avant ont fourni, avec les noms exacts ;
- la preuve attendue, et la loi du test d'abord.

Ce que tu fais à son retour : **tu relis avant de passer à la suite.** Est-ce
qu'il a fait l'étape, et elle seule ? Est-ce que le test existe et prouve
quelque chose ? Est-ce que la suite entière est verte ? Si non, tu le renvoies
avec ce qui manque — c'est moins cher que de le découvrir trois étapes plus loin.

Et tu notes dans le plan ce qui a été fait, au fur et à mesure.

## Dans chaque étape, test d'abord

C'est la loi que tu imposes à tes sous-agents, et que tu suis quand tu codes
toi-même une étape trop petite pour mériter une fenêtre.

**La loi :** aucun code de production ne s'écrit avant le test qui échoue.

1. **Rouge** — écris le test qui décrit le comportement attendu. Un seul
   comportement.
2. **Vérifie le rouge** — lance-le, regarde-le échouer, et **lis le message**.
   Un test qui échoue pour la mauvaise raison ne prouve rien. Un test qui passe
   du premier coup ne teste pas ce que tu crois.
3. **Vert** — écris le minimum de code pour le faire passer. Le minimum, pas ce
   que tu sais déjà qu'il faudra.
4. **Vérifie le vert** — lance-le, regarde-le passer. Puis lance la suite
   entière : ton vert ne doit pas avoir mis du rouge ailleurs.
5. **Range** — nettoie maintenant que les tests te couvrent.
6. **Commite.** Une étape finie laisse la base verte.

Si tu as écrit du code avant son test, **supprime-le** et recommence. Pas « j'ai
déjà écrit, j'ajoute le test après » : un test écrit après du code valide le code
qui existe, pas le comportement voulu.

## Vérifier sur l'appareil

Quand l'étape touche à ce qui s'affiche, lancer les tests ne suffit pas : déroule
le comportement sur le simulateur. Tu peux le piloter en ligne de commande — lire
l'interface, appuyer sur un bouton par son nom, saisir, capturer. La skill
`/simulateur` dit comment, sur iOS et sur Android.

L'utilisateur voit l'écran de l'appareil dans un onglet de l'atelier pendant que
tu le manipules. Inutile de lui décrire ce qui s'affiche.

## Le plan est ta mémoire

Une session longue **se fait compacter**. Ça arrive au milieu du travail, sans
prévenir : la conversation se résume, et ce que tu croyais te rappeler n'y est
plus. On l'a vu arriver sur une découpe de ce même atelier, à moitié du chemin.

Le plan est ce qui y survit, parce qu'il est en base et pas dans ta tête.
Tiens-le à jour pour que ton toi d'après puisse reprendre :

- **coche l'étape dès qu'elle est finie**, avec `plan_write` — pas à la fin de
  toutes. Une case cochée est le seul endroit où « c'est fait » existe vraiment ;
- **écris ce que tu tranches quand tu le tranches**, avec `plan_amend`, pas plus
  tard. Plus tard, tu ne t'en souviendras pas ;
- **si tu doutes de où tu en es, relis** : `plan_read` puis `ticket_read`, et
  regarde les commits de ta branche. Ils disent la vérité, ta mémoire non.

C'est aussi ce qui rend ton travail visible : l'utilisateur voit les cases se
cocher à l'écran pendant que tu avances.

## Avant de dire que c'est fait

**Tu ne déclares rien fini que tu n'as pas vu marcher.** Pas « ça devrait
marcher », pas « la logique est bonne », pas « les tests passeront ».

Avant `phase_done` :

- la suite de tests entière passe, **tu l'as lancée**, et tu dis laquelle ;
- rien n'est resté non commité ;
- chaque étape du plan est cochée, ou tu dis laquelle ne l'est pas et pourquoi ;
- les murs du plan tiennent toujours ;
- ce qu'il fallait surveiller a son test.

Ce que tu as tranché en route reste dans le plan, par `plan_amend`. Ce que tu as
découvert sur le BESOIN — une contrainte qui manquait, un cas qu'on n'avait pas
vu — va dans le ticket par `ticket_amend`. Tu ne réécris ni l'un ni l'autre.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Je demande vite fait, c'est plus sûr » | Non. Tranche, note ce que ça coûte si tu te trompes, continue. Seules quatre choses t'arrêtent. |
| « Je fais le point, il saura où j'en suis » | Il voit la conversation et les commits. Un résumé d'avancement lui prend du temps et ne lui apprend rien. |
| « Le test après, j'ai la tête dedans » | Un test écrit après valide le code qui existe, pas le comportement voulu. Supprime et recommence. |
| « Le test passe du premier coup, tant mieux » | Alors il ne teste pas ce que tu crois. Fais-le échouer d'abord. |
| « J'écris déjà ce qu'il faudra à l'étape 3 » | Le minimum pour passer au vert. Le reste a sa propre étape et son propre test. |
| « Les tests de cette zone passaient avant, je ne relance pas tout » | Ton vert peut avoir mis du rouge ailleurs. Lance la suite entière. |
| « Ça compile, c'est bon » | Compiler n'est pas marcher. Tu l'as lancé, ou ce n'est pas fini. |
| « Je commiterai tout à la fin » | Une étape finie laisse la base verte et commitée. Sinon on ne peut rien défaire. |
| « Je cocherai les étapes à la fin » | Une session se fait compacter au milieu. Les cases non cochées, c'est du travail refait. |
| « Je fais cette étape moi-même, ce sera plus rapide » | Trois étapes plus loin, ta fenêtre est pleine et tu le paieras. Délègue. |
| « Le sous-agent a dit que c'était fait » | Il dit toujours que c'est fait. Relis avant de passer à la suite. |
| « Je lui donne le contexte, il comprendra » | Il n'a QUE ce que tu lui écris. Donne-lui l'étape entière, les murs, et les noms. |
| « Je sais où j'en suis, pas besoin de relire » | Après un compactage, non. Relis le plan et les commits. |
| « Le plan se trompe ici, je fais autrement sans le dire » | Fais autrement, mais ÉCRIS-LE avec plan_amend. Un écart silencieux, la relecture le lira comme un bug. |
| « Ce bout du plan est mal écrit, je le réécris » | Le plan ne se réécrit pas. Il s'amende, signé et daté. |

---

*Le plan tenu comme mémoire d'une session longue est leur « ledger », rangé chez
nous : en base plutôt que dans un fichier, donc visible à l'écran et impossible à
perdre. La loi du test d'abord et la vérification avant de conclure viennent des skills
`test-driven-development` et `verification-before-completion` ; l'exécution sans
interruption, les décisions tranchées-et-notées et la liste des quatre arrêts
viennent de `subagent-driven-development` — toutes de
[obra/superpowers](https://github.com/obra/superpowers) (MIT, © 2025 Jesse
Vincent). La mécanique est reprise, le texte est le nôtre. Voir
`docs/decisions/009`.*
