# Figma : l'affichage et l'accès MCP

Type: grilling
Status: resolved
Blocked by:

## Question

Comment Jarvis gère-t-il plusieurs comptes Figma, l'affichage des maquettes dans un ticket, et la
lecture des maquettes par les agents ?

## Answer

Theo, 2026-10-11 — deux mécanismes distincts, reliés par les maquettes du projet :

- **Plusieurs comptes Figma** dans Réglages › Comptes › Figma (le studio, chaque client qui invite).
  Chaque compte a deux lignes, avec leur état :
  - **« Affichage »** : la connexion web à Figma (identifiant et mot de passe ou Google, une fois), dans
    un espace de navigation propre à ce compte ; elle sert aux onglets Figma. « Connecté en tant que
    … » / « Se connecter… ».
  - **« Accès MCP »** : un jeton personnel en lecture seule, chiffré dans le trousseau, jamais écrit
    en clair ; description grise « Framelink : les sessions lisent les maquettes de ce compte ».
    « Jeton · expire dans 82 j » / « Ajouter un jeton… ». Pas d'OAuth (il exige un secret qu'une app
    de bureau ne peut pas cacher).
  Un compte peut n'avoir que l'une des deux.
- **Les maquettes d'un projet** : un ou plusieurs fichiers ou dossiers liés, depuis n'importe quel
  compte (onglet Figma du projet, et pendant l'init) ; chaque lien sait de quel compte il dépend.
- **Les agents lisent par Framelink** (`figma-developer-mcp`, déjà utilisé par Theo) : Jarvis le
  branche dans chaque session d'un projet qui a des maquettes (init, ticket, démo), avec le jeton du
  bon compte passé dans l'environnement de la session — jamais dans `.mcp.json`.
- **L'onglet Figma d'un ticket** s'ouvre sur l'écran lié au ticket, sinon sur la maquette du projet,
  dans la connexion du bon compte ; une barre pour passer d'une maquette à l'autre ; « Se connecter à
  Figma » dans l'onglet quand il le faut ; l'agent sait quel écran Theo regarde.
- **L'init demande le Figma tout de suite** après la description, et le lit avant de proposer les
  parties.
