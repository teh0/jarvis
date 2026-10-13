# Les règles vérifiées : le harness, pas la prison

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Quelle place pour ce qui **vérifie** (lint d'architecture, tests de base, CI) dans la fondation ?
Est-ce une brique (la fondation dit quelles vérifications existent et comment les lancer), un
prérequis que l'init contrôle (« pas de test : un ticket ne peut rien prouver »), ou les deux ?
Qu'est-ce qui reste du texte que l'IA est libre de suivre, et qu'est-ce qui devient une règle que
la machine fait respecter ?

Point de départ (2026-10-12, à valider en séance) : on uniformise la façon dont une archi est
décidée et tenue, pas l'archi elle-même. Chaque projet déclare son archi dans sa fondation (quelle
qu'elle soit, avec son pourquoi), et ses deux ou trois règles importantes sont traduites en lint ou
en tests ; les mêmes conventions de base partout (`apps/`, `services/`, `packages/`, des tests qui
tournent, pas de secret).

## Answer

2026-10-12, première version : la règle qui compte est celle que Jarvis lance lui-même, `verify` de `jarvis.yaml` (les lint et tests du projet), entre le code et la relecture ; la relecture vérifie ensuite les règles écrites (`architecture.md`, `guardrails.md`). Une règle qui pourrait être vérifiée par une machine et ne l'est pas : `foundation-update` le signale. Plus loin (hooks, CI) : quand un cas le demande.
