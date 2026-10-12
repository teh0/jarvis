# Créer un projet de zéro : un tunnel pour itérer sur la structure

Type: grilling
Status: resolved
Blocked by:

## Question

Partant d'une idée sans dossier ni dépôt, comment Jarvis aide-t-il à choisir les parties du projet,
leurs stacks et leurs architectures, tout en restant souple ?

## Answer

Theo, 2026-10-11 : « Jarvis pose un tunnel pour itérer ensemble de la meilleure des manières pour
scaffolder le projet. »

1. **Theo décrit le projet** en quelques phrases.
2. **Un agent propose la structure** et pose ses questions (paiements ? back-office ?) : les parties,
   leur dossier (`apps/landing`, `apps/mobile`, `services/*`), leur stack, leur architecture. On
   itère jusqu'à ce que Theo valide ; chaque ligne se corrige à la main.
3. **L'architecture de chaque partie** : une **recette du studio** (documents dans une bibliothèque
   `architectures/` du dépôt de Jarvis, écrits et tenus par Theo, avec éventuellement un squelette et
   des règles de lint), ou **« À concevoir »** : le premier ticket de la partie devient alors une
   conversation d'architecture (questions, 2 ou 3 options comparées, Theo tranche, écrit dans
   `AGENTS.md` + fiche de décision, et proposé comme nouvelle recette). La bibliothèque se construit
   à partir des vrais projets ; rien à écrire d'avance.
4. **Jarvis crée tout sans IA** : dossier, git, structure, squelettes par les commandes officielles,
   l'architecture de chaque partie dans le `AGENTS.md` / `CLAUDE.md`, le dépôt privé après
   confirmation.
5. La suite du tunnel (workflows, MCP, fiche, Figma), puis **un premier ticket par partie**
   (« Poser l'architecture de apps/mobile »), prêt à lancer.

Ni skill ni agent spécial : du code (le déroulé), des documents (les recettes), un ticket normal
(le travail). Pour un projet **importé**, rien n'est imposé : l'agent des fiches décrit
l'architecture qu'il trouve et propose de l'écrire dans le `AGENTS.md`.
