# 026 · Jarvis apprend : le dépôt est la source, la mémoire retient

**Adoptée.** 2026-10-15.

## Le problème
`.jarvis/jarvis.yaml` recopiait, pour chaque partie d'un projet, ses commandes : installer, lancer,
vérifier. Deux défauts, dits par Theo : l'IA sait aujourd'hui les trouver seule dans le dépôt
(manifestes, scripts, CI, README) ; et une copie crée une dépendance entre la config de Jarvis et la
vie du dépôt — le jour où l'équipe change un script, le fichier ment, et personne ne le corrige.

« Je veux quelque chose de vivant, qui apprend de lui-même et qui n'est pas bridé par une prison
structurelle. Et ça me paraît possible uniquement parce que les LLM sont devenus suffisamment
intelligents aujourd'hui. » (Theo)

## La décision
- **Ce que le dépôt dit, l'IA le lit**, chaque fois : comment installer, lancer, tester. Aucune copie.
- **Ce que l'IA apprend en faisant** (une commande, un piège, un détour) va dans la **mémoire du
  projet**, partagée par toutes ses sessions. Elle la vérifie avant de s'y fier et la corrige quand
  elle est fausse. C'est la règle du rôle de toute session.
- **La mémoire vit dans le dépôt**, `.jarvis/memory/` (Theo, 2026-10-15 : « le but, c'était une
  mémoire commune à tous les devs ») : chaque session écrit dans la copie de son dossier et commite
  chaque remarque à part ; une correction faite depuis la page du projet est commitée aussi. Il n'y a
  pas de mémoire par skill : une remarque sur la façon de faire une démo de basta est une remarque de
  basta.
- **La fondation ne garde que ce qui est décidé avec la personne** : le produit, les règles,
  l'architecture, la livraison. `jarvis.yaml` ne garde que ce que le dépôt ne peut pas dire : les
  autres dépôts du projet et les maquettes.
- **Le code de Jarvis déduit** ce qu'il fait mécaniquement : l'installation du dossier d'un ticket se
  lit dans ses fichiers de verrouillage (`main/installs.ts`). Un outil qu'il ne connaît pas : la
  session installe.
- Le skill `foundation-run` disparaît.

## Ce qu'on accepte
- Une session peut chercher un peu la première fois qu'elle lance une partie. La mémoire lui évite de
  chercher la deuxième.
- Un ancien `jarvis.yaml` qui liste encore des parties est lu sans être exigé ni refusé.
- Une remarque apprise pendant un ticket n'atteint les autres sessions qu'à la fusion de sa PR : un
  ticket ne reste jamais longtemps avant la prod.

## La question à se poser ensuite
Devant toute config, tout fichier ou toute règle : l'IA pourrait-elle le trouver ou l'apprendre seule ?
Si oui, on ne l'écrit pas.
