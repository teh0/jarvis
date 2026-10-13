# Jarvis — l'app

Ce que Jarvis est et pourquoi : le [README du dépôt](../../README.md). Les mots : le
[glossaire](../../GLOSSARY.md). Les décisions : [`docs/decisions/`](../../docs/decisions/).

## Lancer

Depuis la racine du dépôt :

```bash
pnpm install
scripts/atelier
```

## Le socle

Electron 43 · React 19 · Vite 7 · Tailwind 4 · TypeScript, aligné sur
[stablyai/orca](https://github.com/stablyai/orca) (MIT).

La base est **`node:sqlite`**, pas `better-sqlite3` : elle marche dans le Node 24 que transporte
Electron 43, donc aucun module natif à recompiler. Elle se trouve dans le dossier de données de
l'app : `~/.jarvis/data/atelier.db` pour Jarvis.app, `~/.jarvis-dev/data/atelier.db` pour le
Jarvis lancé depuis le dépôt — les deux ne partagent rien.

Le dossier de données garde son ancien nom, même si l'app s'appelle Jarvis : Electron le déduit du
nom de l'app, et le renommer ferait démarrer sur une base vide. Il est fixé à la main dans
`src/main/dataFolder.ts`, avant toute lecture ; ne pas y toucher.

## Où regarder

| Dossier | Contenu |
|---|---|
| `src/main/` | le processus principal : base, projets, dossiers de travail, sessions dans un terminal |
| `src/mcp/server.mjs` | les outils donnés aux sessions (`ticket_read`, `ticket_write`, `ask`, `preview`, `device`, et `phase_done` pour la mise au propre) |
| `src/renderer/` | l'interface |
| `src/shared/` | les types partagés entre les deux |

## Jarvis.app sur ce Mac

`pnpm run dist:mac` fabrique `dist/mac-arm64/Jarvis.app` : l'appli, le plugin (skills,
`chain.yaml`, méthodes, workflows) et le serveur MCP en un seul fichier. Elle n'est pas signée
par Apple (signature ad hoc) : fabriquée sur cette machine, macOS l'ouvre sans notarisation. Elle
a ses fichiers sous `~/.jarvis` (`data/`, `worktrees/`, `build/`), le Jarvis de développement sous
`~/.jarvis-dev` : les deux tournent en même temps sans se toucher. Une Jarvis.app d'avant 1.0.2
déplace seule ses données de `Application Support/ignobles-atelier` au premier lancement.

**Une version** est un tag `jarvis-v<version>` poussé sur le dépôt. Jarvis.app regarde au
lancement puis toutes les six heures ; une version plus récente se voit à côté de « Réglages » et
dans Réglages › Jarvis. « Mettre à jour » la fabrique dans `~/.jarvis/build` (un clone à
part, jamais le dépôt où l'on travaille), puis « Redémarrer pour installer » remplace l'appli et la
rouvre.

**L'icône** : `build/icon.png`, 1024 × 1024 ; electron-builder en tire l'icône du Mac.

Pour la signature Apple et la mise à jour automatique (une équipe), voir
`electron-builder.yml` : il faudra une identité, la notarisation et un lieu de publication.
