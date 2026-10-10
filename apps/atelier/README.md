# L'atelier — l'app

Ce que l'atelier est et pourquoi : le [README du dépôt](../../README.md). Les mots : le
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
l'app (`atelier.db`).

## Où regarder

| Dossier | Contenu |
|---|---|
| `src/main/` | le processus principal : base, projets, dossiers de travail, sessions dans un terminal |
| `src/mcp/server.mjs` | les outils donnés aux sessions (`ticket_read`, `ticket_write`, `demander`, `apercu`, `appareil`, et `phase_done` pour la mise au propre) |
| `src/renderer/` | l'interface |
| `src/shared/` | les types partagés entre les deux |
