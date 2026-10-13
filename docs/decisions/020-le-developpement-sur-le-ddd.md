# 020 · Le développement repose sur le DDD : des domaines, un langage omniprésent

**Adoptée.** 2026-10-12. Précise le cap d'architecture du studio ([019](019-les-skills-sont-les-etapes.md)).

## Le problème
Chaque session est neuve et nomme les choses à sa façon : `Batch` ici, `Plan` là, `CookingSession`
ailleurs. Au fil des tickets, le code parle plusieurs langues, et ni le client, ni Theo, ni l'agent
suivant ne s'y retrouvent. Theo ne veut pas pour autant « imposer trop de barrières à l'IA ».

## La décision
Le développement de tous les projets repose sur le **DDD**, dans sa partie la plus utile et la plus
légère :
- **Les domaines** du projet sont identifiés (la cuisine, les courses, l'abonnement…), chacun avec ce
  qu'il couvre et l'endroit où il vit dans le code. Le code vit dans son domaine ; un domaine ne
  fouille pas dans les entrailles d'un autre.
- **Le langage omniprésent** (ubiquitous language) : les mêmes mots dans la bouche du client, les
  tickets, le code et les tests, avec ceux à éviter.

Les deux vivent dans **`.jarvis/glossary.md`, une pièce obligatoire de la fondation**, écrite par la
mise en place à partir de ce qui existe (un `CONTEXT.md`, un `GLOSSARY.md`, les noms du code). Toutes
les sessions le lisent avant de nommer ; `plan` dit le domaine du ticket et nomme avec ses mots ;
`review` refuse un synonyme listé à éviter ; `foundation-update` y ajoute un mot nouveau.

**Le code est rangé par domaine**, et l'architecture de chaque projet montre **un domaine modèle**,
pris dans son propre code (le mieux rangé à l'import, celui du scaffold à la création) : son
arborescence, une ligne par dossier. Un exemple à recopier guide mieux l'IA qu'une règle écrite ;
`.jarvis/architecture.md` devient donc obligatoire, court.

**Un projet importé qui ne range pas par domaine** : s'il a sa propre logique, cohérente, on la garde
et le domaine modèle la montre ; s'il n'en a pas, la mise en place pose un domaine modèle **cible**,
le code neuf le suit (018), l'existant reste en place, et un ticket de rangement par domaine est
proposé, que Theo lance quand il veut.

Pas de DDD « tactique » imposé (agrégats, entités, repositories partout) : le cap d'architecture le
laisse à chaque stack. On en ajoutera si de vrais tickets le demandent.
