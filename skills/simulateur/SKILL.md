---
name: simulateur
description: Piloter un simulateur iOS ou un émulateur Android en ligne de commande — lire l'interface, appuyer, saisir, capturer. À utiliser dès qu'il faut vérifier qu'un comportement marche VRAIMENT, et pas seulement que les tests passent.
---

# Piloter l'appareil

Lancer les tests prouve ce que les tests testent. Pour savoir si l'app fait ce
qu'on lui demande, il faut la manipuler — et tu peux, sans que personne tienne
le téléphone.

L'utilisateur, lui, regarde : l'atelier affiche l'écran de l'appareil dans un
onglet dès qu'un simulateur est allumé. Tu n'as donc pas à lui décrire ce qui se
passe, il le voit. Dis-lui ce que tu CHERCHES, pas ce que tu vois.

## iOS — AXe

`axe` parle au simulateur directement, par les frameworks bas niveau d'`idb`. Il
ne pilote pas la fenêtre du Mac : la fenêtre peut être cachée, derrière, ou sur
un autre bureau, ça marche quand même.

Trouver l'appareil :

```bash
xcrun simctl list devices booted      # celui qui tourne
axe list-simulators                   # tous, avec leur identifiant
```

Les quatre gestes, avec `--udid <identifiant>` à chaque fois :

```bash
axe describe-ui --udid $U             # LIRE l'interface, en JSON
axe tap --label "Continuer" --udid $U # appuyer sur un élément PAR SON NOM
axe type 'bonjour' --udid $U          # saisir du texte
axe screenshot --output /tmp/a.png --udid $U
```

**`describe-ui` d'abord, toujours.** Il rend l'arbre d'accessibilité : chaque
élément avec son libellé, son type, et son cadre en points de l'appareil. C'est
la différence entre « appuie sur Continuer » et « appuie à 200,450 en espérant ».
Un appui par coordonnées sur une interface que tu n'as pas lue est une devinette,
et il passera à côté dès que la mise en page bougera d'un cheveu.

Si `describe-ui` répond qu'aucun objet n'est renvoyé, l'appareil finit de
démarrer ou une fenêtre modale couvre tout. Attends-le vraiment :

```bash
xcrun simctl bootstatus $U -b
```

## Android — adb

Rien à installer, `adb` est là.

```bash
adb devices
adb shell uiautomator dump /sdcard/ui.xml && adb shell cat /sdcard/ui.xml
adb shell input tap 540 1200
adb shell input text 'bonjour'
adb exec-out screencap -p > /tmp/a.png
```

Même principe : on lit l'arbre avant d'appuyer.

## La preuve

Une vérification qui ne laisse pas de trace n'a pas eu lieu. Garde, pour chaque
critère du ticket que tu as déroulé :

- ce que tu as fait, geste par geste ;
- la capture qui montre le résultat ;
- et, quand quelque chose ne va pas, **comment le reproduire** — un constat qu'on
  ne peut pas reproduire est une impression.

Écris-les avec `plan_amend`. Et si tu n'as pas pu vérifier un critère — il faut
un vrai appareil, un compte, un accès que tu n'as pas — **dis-le**. Un critère
non vérifié est un critère non vérifié, pas un critère vert.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Les tests passent, l'app marche » | Les tests prouvent ce qu'ils testent. Déroule le parcours toi-même. |
| « J'appuie à ces coordonnées, je les ai vues sur la capture » | Lis l'arbre et appuie par le libellé. Une coordonnée devient fausse au premier changement de mise en page. |
| « Ça n'a pas réagi, je retape au même endroit » | Relis l'arbre : l'écran a peut-être changé, ou un dialogue couvre tout. |
| « Je décris à l'utilisateur ce que je vois à l'écran » | Il le voit aussi, dans son onglet. Dis-lui ce que tu cherches. |
| « Je n'arrive pas à tester ce cas, je le note comme OK » | Non. Dis lequel tu n'as pas pu vérifier, et pourquoi. |

---

*AXe est [cameroncooke/AXe](https://github.com/cameroncooke/AXe), sous licence
MIT. Il s'appuie sur les frameworks d'`idb` (Meta). Installé en binaire préparé
plutôt que par Homebrew, qui réclame des outils en ligne de commande plus récents
que ceux de la machine.*
