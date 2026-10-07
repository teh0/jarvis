# L'atelier

Voir ce que les agents font sur tous les projets, et répondre au même endroit.

> Le nom est provisoire — il tient en une ligne dans `package.json` et une dans l'en-tête.

## Lancer

```bash
pnpm install
pnpm dev
```

## Le socle

Electron 43 · React 19 · Vite 7 · Tailwind 4 · TypeScript, aligné sur
[stablyai/orca](https://github.com/stablyai/orca) (MIT), qui est le modèle de référence pour ce
genre d'app.

La base est **`node:sqlite`**, pas `better-sqlite3` : vérifié, il marche dans le Node 24 que
transporte Electron 43. Donc aucun module natif à recompiler.

## La règle d'architecture

**L'app est une vue, jamais une source de vérité.**

| Ce que le monde possède | Où ça vit |
|---|---|
| les tickets | GitHub Issues |
| la configuration MCP | le `.mcp.json` de chaque dépôt |
| les secrets | le trousseau macOS, 1Password |
| les skills et les agents | le dépôt `ignobles-ia-workflow` |

La base SQLite ne garde que **ce que l'app observe** : l'historique des relevés, et plus tard la
consommation des sessions. Si elle disparaît, on perd l'historique, jamais la vérité — et la
chaîne continue de tourner en ligne de commande.

## Ce qui marche aujourd'hui

Un écran : **les connexions**. Il lit les `.mcp.json` des dépôts et `~/.claude.json`, classe
chaque identifiant (`${VAR}`, en dur, en argument de ligne de commande), range le relevé en base
et montre ce qui cloche.

Relevé du 6 octobre 2026 sur la machine du studio : 15 projets, 33 déclarations, **11
identifiants en clair** dont trois en argv, donc lisibles par `ps` pour tout process.

## La suite

Les décisions qui cadrent ce travail sont dans
[`ignobles-ia-workflow/docs/decisions/`](https://github.com/Les-Ignobles/ignobles-ia-workflow/tree/main/docs/decisions).
Elles déménageront ici quand ce dépôt aura mûri.
