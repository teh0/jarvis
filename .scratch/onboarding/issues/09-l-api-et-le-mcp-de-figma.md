# L'API et le MCP de Figma pour lister les projets d'un compte

Type: research
Status: resolved
Blocked by:

## Question

Pour « connecter son compte Figma » puis « cocher les projets du client » : connexion par jeton
personnel ou OAuth (ce que demande une app de bureau, les droits en lecture seule), ce que l'API REST
permet de lister (équipes ? projets d'une équipe, fichiers d'un projet, miniatures, date de
modification) et ses limites (pas de liste des équipes d'un compte ?) ; ce que le serveur MCP
officiel de Figma (distant ou bureau) apporte en plus pour les agents ; où ranger le jeton (trousseau)
sans jamais l'écrire dans un fichier.

## Answer

Recherche : branche `research/figma-compte-et-projets`, fichier `docs/recherche/figma-compte-et-projets.md`.

- **Figma a changé en août 2026** : les « projets » s'appellent des « dossiers », imbriquables ;
  lister passe par `/v2/teams/:id/folders` et `/v2/folders/:id/files` (les appels v1 sont dépréciés,
  un jeton neuf y prend un 403). L'écran dit « dossiers » là où la maquette disait « projets ».
- **Aucun appel ne liste les équipes d'un compte** (`/v1/me` : nom, e-mail, photo) : on colle le lien
  de chaque équipe, l'atelier en tire l'identifiant — comme décidé.
- **Connexion : un jeton personnel en lecture seule** (90 jours au plus, à renouveler). OAuth exige un
  secret client impossible à cacher dans une app de bureau ; OAuth privé plus tard si d'autres
  comptes que le studio s'en servent.
- **Le jeton** : chiffré par `safeStorage` d'Electron (clé dans le trousseau), jamais en clair ;
  l'app doit être signée, sinon macOS redemande l'accès à chaque mise à jour.
- **Le MCP officiel** lit une maquette à partir d'un lien mais ne liste rien : c'est l'outil des
  agents, pas du tunnel. Il passe par OAuth depuis un client agréé (Claude Code) et demande un siège
  Dev ou Full payant (sinon 20 appels par mois).
- Non vérifié (noté dans le fichier) : une adresse de retour locale pour OAuth, la durée exacte du
  jeton personnel, les règles du plan gratuit.
