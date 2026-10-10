---
name: simulateur
description: Piloter un simulateur iOS ou un émulateur Android en ligne de commande — lire l'interface, appuyer, saisir, capturer. À utiliser dès qu'il faut vérifier qu'un comportement marche VRAIMENT, et pas seulement que les tests passent.
---

# Piloter l'appareil

Lancer les tests prouve ce que les tests testent. Pour savoir si l'app fait ce
qu'on lui demande, il faut la manipuler — et tu peux, sans que personne tienne
le téléphone.

## D'abord : mettre l'appareil DANS l'atelier

Un seul appel : l'outil **`appareil`** de l'atelier. Il démarre la diffusion et
pose l'onglet, et il te rend l'identifiant de l'appareil — celui que tu passeras
ensuite à `axe` ou à `adb`.

L'appareil devient un onglet à côté du ticket, en 60 images par seconde, et
l'utilisateur peut y toucher lui-même.

**Fais-le dès que tu démarres un appareil, avant toute autre chose.** Sinon la
fenêtre du Simulateur s'ouvre par-dessus son travail, et elle y reste. C'est la
différence entre un outil qui s'installe chez lui et un outil qui l'interrompt.

`serve-sim` capture les IOSurfaces du simulateur par un module natif et sert la
vidéo plus une voie d'entrée ; `serve-emu` fait la même chose en embarquant
scrcpy. Ni l'un ni l'autre n'a besoin de la fenêtre du Mac.

L'utilisateur voit donc tout. Dis-lui ce que tu CHERCHES, pas ce que tu vois.

## iOS — AXe, pour agir

`axe` parle au simulateur directement, par les frameworks bas niveau d'`idb`. Il
ne pilote pas la fenêtre du Mac : rien ne s'ouvre, rien ne passe devant, et un
appui ne peut pas atterrir sur la page web que l'utilisateur était en train de
lire. C'est pour ça qu'on ne fabrique JAMAIS de clic au niveau du Mac.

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

Pendant une démo, rapporte-les étape par étape avec `demo_etape`. Et si tu n'as pas pu vérifier un critère — il faut
un vrai appareil, un compte, un accès que tu n'as pas — **dis-le**. Un critère
non vérifié est un critère non vérifié, pas un critère vert.

## Ce que tu vas te dire pour éviter ton travail

| Ce que tu te dis | La réalité |
|---|---|
| « Les tests passent, l'app marche » | Les tests prouvent ce qu'ils testent. Déroule le parcours toi-même. |
| « J'appuie à ces coordonnées, je les ai vues sur la capture » | Lis l'arbre et appuie par le libellé. Une coordonnée devient fausse au premier changement de mise en page. |
| « Ça n'a pas réagi, je retape au même endroit » | Relis l'arbre : l'écran a peut-être changé, ou un dialogue couvre tout. |
| « Je décris à l'utilisateur ce que je vois à l'écran » | Il le voit aussi, dans son onglet. Dis-lui ce que tu cherches. |
| « Je démarre l'appareil, je l'afficherai après » | La fenêtre du Simulateur s'ouvre alors par-dessus son travail. Sers l'appareil et appelle `apercu` AVANT. |
| « Je n'arrive pas à tester ce cas, je le note comme OK » | Non. Dis lequel tu n'as pas pu vérifier, et pourquoi. |

---

*`serve-sim` est [EvanBacon/serve-sim](https://github.com/EvanBacon/serve-sim) et
`serve-emu` est [expo/serve-emu](https://github.com/expo/serve-emu) — ils servent
l'appareil en vidéo sur une adresse locale, ce qui nous laisse l'afficher dans un
simple onglet. AXe est [cameroncooke/AXe](https://github.com/cameroncooke/AXe),
MIT, appuyé sur les frameworks d'`idb` (Meta) ; installé en binaire préparé
plutôt que par Homebrew, qui réclame des outils en ligne de commande plus récents
que ceux de la machine.*
