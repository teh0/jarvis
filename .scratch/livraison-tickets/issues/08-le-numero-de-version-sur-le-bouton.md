# 08: Le numéro de version sur le bouton

**What to build:** pour un projet dont le champ Livraison dit qu'il a un numéro, le bouton
affiche « Mettre en prod · 1.3.0 » : l'atelier le propose sans IA d'après ce qui est coché (au
moins une feature → chiffre du milieu ; que des bugs → dernier chiffre), un petit menu permet
d'en choisir un autre. Le clic vaut accord ; la session reçoit le numéro et l'applique (chez
Basta : la version du `pubspec`, puis le tag). Sans numéro (web déployé à la fusion), le
bouton dit seulement « Mettre en prod » et la livraison se nomme par sa date.

**Blocked by:** 05.

**Status:** ready-for-agent

**Décisions :** [Le numéro de version](../../livraison/issues/08-le-numero-de-version.md).

- [ ] La proposition se calcule à partir de la dernière version connue et des types cochés ; testée.
- [ ] Le menu propose les trois montées (dernier, milieu, premier chiffre).
- [ ] Une règle écrite dans le champ Livraison passe avant la règle par défaut.
