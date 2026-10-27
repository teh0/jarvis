# 024 · Un seul Jarvis, le skill fait le métier

**Adoptée.** 2026-10-13. Complète [023](023-la-session-porte-le-ticket.md) : la session du ticket
n'est plus un cas à part, c'est Jarvis.

## Le problème
Chaque session avait son rôle, ses droits et sa liste d'outils : la discussion ne lisait pas un
ticket, la livraison ne créait pas de ticket ni ne lançait de sous-agent, la mise en place n'avait
presque rien. Le lancement était écrit trois fois, et chaque besoin imprévu demandait une exception
(la livraison qui ne trouvait pas son projet pour les secrets, le ticket qui ne pouvait pas créer de
ticket).

## La décision
**Quoi qu'on lui demande — discussion, ticket, livraison, mise en place — c'est le même Jarvis** :
le même rôle court, les mêmes droits (`main/jarvis.ts`), tous les outils de l'atelier, le même
modèle. **Le skill fait le métier** : `jarvis:ticket`, `jarvis:release`, `jarvis:foundation` (anciennement `jarvis:setup`), aucun pour
une discussion libre.

Il reste trois choses propres à chaque session, qui sont son contexte et pas ses droits :
- **où elle travaille** : le dossier du projet, celui du ticket, celui de la livraison ;
- **à quoi elle est rattachée** : un ticket, une livraison ou rien. Les outils d'un ticket ou d'une
  livraison ne répondent que dans une session rattachée, et disent sinon où regarder ;
- **par quoi elle commence** : son skill, ou attendre la personne.

La sécurité tient aux garde-fous du studio et du projet, et aux skills — un cap, pas une cage.

Restent à part : la mise au propre d'un ticket (quelques secondes en fond, sans toucher au dépôt)
et la création de projet (elle écrit des décisions dans un dossier vide).

## La carte (complément du 2026-10-14)

Inspirée de `ask-matt` (Matt Pocock), une troisième couche entre le rôle et les skills : **le skill
`jarvis:brain`**, la carte. Elle dit quel chemin prend une demande (de l'idée à la mise en prod), les
entrées (un bug, un projet neuf, un ticket raté), les outils à côté, et quoi faire à la fin d'une
étape (continuer, un sous-agent neuf, passer la main). Elle nomme les skills, ne répète pas leur
méthode. Toute session Jarvis l'a dans son prompt dès le départ (complément du 2026-10-27 : skill
chargé à chaque démarrage, il coûtait un aller-retour de plus avant la première réponse — 27 s pour
un « Salut » ; son texte reste dans `skills/brain/SKILL.md`, qui n'est plus un skill chargeable).

- **Le rôle** : qui tu es, où tu travailles, tes outils, les garde-fous.
- **La carte** (`skills/brain`, dans le prompt) : où tu en es, quel chemin.
- **Les skills** : la méthode de chaque étape.

Contrairement à `ask-matt`, qui recommande et s'arrête, Jarvis prend le chemin lui-même et ne
demande que quand il n'est pas clair, ou devant une porte à sens unique.
