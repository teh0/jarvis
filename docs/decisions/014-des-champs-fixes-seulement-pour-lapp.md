# 014 · Des champs fixes seulement pour ce que l'app utilise

**Adoptée à l'essai.** 2026-10-10. La pratique dira si elle tient.

## Le problème
L'atelier doit accueillir n'importe quel projet (mobile, web, API) et n'importe quel workflow. Le
piège est de coder un champ par cas : « simulateur », « bundle iOS », « compte de test ». Ça marche
pour le premier projet et ça rigidifie tout le reste.

## La décision
Dans une fiche, de workflow ou de projet :

- **un champ fixe** pour ce que l'app fait elle-même. « Où je vois le résultat » est fixe, parce que
  l'app doit savoir quel panneau ouvrir pour la démo : simulateur, navigateur, terminal ou aucun ;
- **du texte libre** pour tout le reste, que l'IA lit et suit. « Comment j'y entre » est du texte :
  si un projet se connecte par lien magique ou par Face ID, on l'écrit, et rien ne casse.

Quand un cas inédit arrive, on écrit une phrase, on ne code pas un champ.

C'est le choix de Matt Pocock pour son tracker : `docs/agents/issue-tracker.md` est un texte que
l'agent lit, pas un format que le code doit comprendre.
