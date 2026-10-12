# Ce que les moteurs lisent seuls dans un dépôt

Question (ticket `.scratch/fondation/issues/06`) : qu'est-ce que Claude Code et Codex lisent
d'eux-mêmes dans un dépôt, et est-ce que « un seul `AGENTS.md`, `CLAUDE.md` en lien vers lui »
tient tel quel ?

Méthode : les docs officielles (Claude Code, Codex, la page agents.md), puis des essais réels avec
Claude Code 2.1.287 sur macOS, dans des dépôts jetables (un `.mcp.json`, des `AGENTS.md` avec un
mot secret, `claude -p` pour demander quel mot il voit). Jarvis lance la commande `claude`
(`apps/atelier/src/main/index.ts`), donc c'est bien ce comportement-là qui compte.

## La réponse courte

**Oui, ça tient, avec deux corrections.**

1. **Un `CLAUDE.md` en lien à côté de chaque `AGENTS.md`**, pas seulement à la racine. Dès qu'un
   `CLAUDE.md` existe à la racine, Claude ne lit plus aucun `AGENTS.md` de lui-même, même celui
   d'un sous-projet. Un sous-projet qui a son `AGENTS.md` sans son `CLAUDE.md` est perdu pour Claude.
2. **Le lien plutôt que la ligne `@AGENTS.md`.** La ligne d'import casse quand on lance Claude
   depuis un sous-dossier ; le lien, non. Seul défaut du lien : Windows (voir plus bas).

Le reste de la carte est juste : `.mcp.json` à la racine, et aucun moteur ne lit `.jarvis/` seul.

## Claude Code

### `CLAUDE.md`

- Lu au lancement dans le dossier où on lance Claude **et dans tous les dossiers au-dessus**. Les
  fichiers s'ajoutent les uns aux autres, du plus haut au plus proche.
- Ceux des **sous-dossiers** sont lus plus tard, la première fois que Claude ouvre un fichier dans
  ce sous-dossier.
- Aussi accepté à `.claude/CLAUDE.md`. `CLAUDE.local.md` (perso, non commité) s'ajoute à côté.
- Conseil de la doc : moins de 200 lignes par fichier ; au-delà de 4 Mio, le fichier est ignoré.

Source : https://code.claude.com/docs/en/memory (« How CLAUDE.md files load »).

### `AGENTS.md` : oui, Claude le lit lui-même depuis la 2.1.277

- Depuis la **v2.1.277**, Claude lit `AGENTS.md` sans `CLAUDE.md`, sans import, sans réglage.
- Mais **seulement s'il n'y a aucun `CLAUDE.md`, `.claude/CLAUDE.md` ou `CLAUDE.local.md`** dans le
  dossier de lancement ou au-dessus. C'est le réglage par défaut (`claude-md-or-agents-md`).
- Dans ce cas, il lit tous les `AGENTS.md` du dossier de lancement et au-dessus, puis celui d'un
  sous-dossier quand il y ouvre un fichier (si ce sous-dossier n'a pas son propre `CLAUDE.md`).
- Un réglage `claude-md-and-agents-md` lit les deux, mais il ne se met que dans les réglages
  perso (`~/.claude/settings.json`) ou d'entreprise, **pas dans le dépôt**.
- Cas où il ne lit pas `AGENTS.md` : version avant 2.1.277, module intégré désactivé avec
  `/plugin`, parfois la première session après une mise à jour.
- Piège noté par la doc : ajouter un `CLAUDE.local.md` perso suffit à faire disparaître `AGENTS.md`.

Source : https://code.claude.com/docs/en/memory (section « AGENTS.md », « When Claude Code reads
AGENTS.md », « When AGENTS.md support is unavailable »).

### Les imports `@fichier`

- `@chemin/fichier` dans un `CLAUDE.md` (et dans un `AGENTS.md` lu par Claude) colle le fichier
  dans le contexte **au lancement**. Ça range, mais ça ne fait pas économiser de contexte.
- Chemins relatifs au fichier qui importe ; jusqu'à 4 niveaux d'imports en chaîne.
- Un import qui pointe **hors du dossier de lancement** est « externe » : Claude demande une
  autorisation la première fois ; sans réponse (mode `-p`, session de fond), il ne le charge pas.
- **Codex ne connaît pas les imports** : sa doc n'en parle pas, il lirait `@AGENTS.md` comme du texte.

Sources : https://code.claude.com/docs/en/memory (« Import additional files ») ;
https://developers.openai.com/codex/guides/agents-md (redirige vers learn.chatgpt.com).

### `CLAUDE.md` en lien symbolique

- **Recommandé par la doc** comme alternative à l'import : `ln -s AGENTS.md CLAUDE.md`. Claude lit
  le contenu une seule fois, pas deux.
- Les outils d'écriture de Claude refusent d'écrire à travers un lien et le renvoient vers
  `AGENTS.md` : c'est le comportement qu'on veut.
- **Windows** : créer un lien demande les droits admin ou le mode développeur, et Git récupère un
  lien commité comme un fichier texte d'une ligne (`AGENTS.md`) sauf si `core.symlinks` est
  activé. Ce clone-là a alors un `CLAUDE.md` d'une ligne… et comme un `CLAUDE.md` existe, Claude ne
  lit plus `AGENTS.md`. La doc conseille l'import `@AGENTS.md` dès que quelqu'un est sous Windows.
- Un lien vers un chemin réseau (`\\serveur\partage`, `/net`) n'est pas suivi.

Source : https://code.claude.com/docs/en/memory (« Share one file with other coding tools »).

### `.mcp.json`

- La doc dit : « à la racine du projet ». Les serveurs du projet demandent une autorisation en
  session interactive ; en `-p`, dans le SDK ou en mode `bypassPermissions` réglé ainsi, ils sont
  chargés sans demander.
- Essai réel (2.1.287) : Claude lit le `.mcp.json` **du dossier de lancement et des dossiers
  au-dessus**. Lancé à la racine, il **ne voit pas** un `.mcp.json` rangé dans un sous-dossier.
- Donc : `.mcp.json` à la racine marche, qu'on lance Claude à la racine ou dans un sous-projet.

Source : https://code.claude.com/docs/en/mcp (« Project scope ») ; essai ci-dessous.

### Un dossier comme `.jarvis/`

Aucune convention. Claude lit seul `.claude/` (réglages, règles, skills, agents), `CLAUDE.md`,
`AGENTS.md`, `.mcp.json`. Rien d'autre. Un fichier de `.jarvis/` n'arrive dans la tête de Claude que
si : un `@import` le colle (Claude seulement, et tout au lancement), une phrase de `AGENTS.md` dit
d'aller le lire (Claude l'ouvre quand il en a besoin), ou Jarvis le donne à la session.

Source : https://code.claude.com/docs/en/claude-directory.

## Codex

- Lit `~/.codex/AGENTS.md` (ou `AGENTS.override.md`), puis **de la racine du projet (en général la
  racine Git) jusqu'au dossier de lancement**, au plus un fichier par dossier : d'abord
  `AGENTS.override.md`, puis `AGENTS.md`, puis les noms de secours de `project_doc_fallback_filenames`.
- Les fichiers sont mis bout à bout, du haut vers le bas ; le plus proche passe en dernier.
- **Limite : 32 Kio au total** (`project_doc_max_bytes`) ; au-delà, il arrête d'ajouter des fichiers.
- La doc ne parle ni d'imports, ni des sous-dossiers **sous** le dossier de lancement : lancé à la
  racine, Codex ne lit que l'`AGENTS.md` de la racine.
- `CLAUDE.md` ne l'intéresse pas (sauf à l'ajouter en nom de secours).
- **Codex ne lit pas `.mcp.json`.** Ses serveurs MCP sont dans `~/.codex/config.toml`, ou dans un
  `.codex/config.toml` du dépôt, seulement si le projet est marqué « de confiance ».

Sources : https://developers.openai.com/codex/guides/agents-md (aujourd'hui servi sur
https://learn.chatgpt.com/docs/agent-configuration/agents-md) ; https://developers.openai.com/codex/mcp.

## La page agents.md

- `AGENTS.md` à la racine ; dans un monorepo, un par paquet ; « le plus proche du fichier modifié
  gagne ».
- Pour passer d'un autre nom de fichier, elle conseille elle-même de renommer en `AGENTS.md` et de
  laisser un **lien symbolique** pour l'ancien nom.
- Claude Code n'est pas dans sa liste d'outils compatibles, même si Claude le lit désormais.

Source : https://agents.md/.

## Les essais

Claude Code 2.1.287, macOS, dépôt jetable avec `AGENTS.md` (« PAPAYA ») à la racine et
`app/AGENTS.md` (« MANGO »), question posée avec `claude -p` :

| Montage | Lancé dans | Mots vus |
| :- | :- | :- |
| Aucun `CLAUDE.md` | `app/` | PAPAYA, MANGO |
| `CLAUDE.md` → `AGENTS.md` (lien) à la racine seulement | `app/` | PAPAYA (MANGO perdu) |
| `CLAUDE.md` = `@AGENTS.md` à la racine | `app/` | aucun : import « externe », non chargé |
| `CLAUDE.md` = `@AGENTS.md` à la racine | racine | PAPAYA |
| Lien à la racine | racine | PAPAYA |
| Lien à la racine **et** lien dans `app/` | `app/` | PAPAYA, MANGO |

`.mcp.json` (avec `claude mcp list`) : à la racine, vu depuis la racine et depuis `app/` ; dans
`app/`, vu seulement depuis `app/`.

## Recommandation

**Garder la décision, en la précisant ainsi :**

1. `AGENTS.md` est le seul fichier écrit. Court (Codex coupe à 32 Kio au total, Claude conseille
   moins de 200 lignes).
2. **Chaque `AGENTS.md` a un `CLAUDE.md` à côté, en lien symbolique** vers lui : la racine, et
   chaque sous-projet qui a le sien. C'est une règle qui se vérifie (un test ou un lint : « tout
   `AGENTS.md` a son `CLAUDE.md` lien, et aucun `CLAUDE.md` n'est un vrai fichier »), pas une règle
   qu'on écrit.
3. **Le lien, pas `@AGENTS.md`** : l'import casse dès qu'on lance Claude dans un sous-projet (et
   Jarvis le fera). Le jour où un client clone sous Windows, repasser à `@AGENTS.md` pour ce dépôt.
4. **Pas d'`@import` vers `.jarvis/`** : seul Claude le comprend, et il colle tout au lancement, ce
   qui va contre « chaque session ne charge que ce qui la concerne ». `AGENTS.md` dit en une phrase
   où est quoi dans `.jarvis/` ; Claude et Codex iront lire.
5. `.mcp.json` reste à la racine, c'est le bon endroit pour Claude. Pour Codex, il faudrait un
   `.codex/config.toml` en plus ; `jarvis.yaml` peut décrire les serveurs et Jarvis écrire les deux.

Pourquoi un lien plutôt que pas de `CLAUDE.md` du tout (Claude lit `AGENTS.md` seul depuis 2.1.277) :
le lien marche sur toutes les versions, ne dépend pas d'un module qu'on peut désactiver, et un
`CLAUDE.local.md` perso ne fait plus disparaître les consignes.
