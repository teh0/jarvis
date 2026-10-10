import { app } from 'electron'
import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'

/**
 * Le dossier du plugin de l'atelier — celui qui porte nos skills.
 *
 * Nos sessions tournent avec `--setting-sources project` : elles ne voient que
 * le `.claude/` du dépôt du projet, donc aucune skill installée sur la machine.
 * C'est ce réglage qui tient le prompt système à 16 542 jetons au lieu de 31 131.
 * `--plugin-dir` charge le nôtre explicitement, sans rien rouvrir d'autre —
 * vérifié le 2026-10-07 : une sonde invoquée par `/echo-probe` a répondu alors
 * que `--setting-sources project` était posé.
 *
 * Une skill ne coûte que son nom et sa description dans le prompt ; son corps
 * n'arrive qu'à l'invocation. Vrai, et c'est ce qui en fait le bon rangement
 * pour ce qu'on n'invoque QUE PARFOIS — un entretien, le pilotage d'un
 * simulateur. Pour ce qu'on invoque à CHAQUE démarrage, l'économie n'existe
 * pas : on paie le corps de toute façon. Voir `methode`.
 */
export function pluginDir(): string | null {
  // Empaqueté : le plugin est copié dans les ressources (extraResources).
  const shipped = join(process.resourcesPath ?? '', 'plugin')
  if (existsSync(join(shipped, '.claude-plugin', 'plugin.json'))) return shipped

  // En dev, l'atelier vit dans apps/atelier : le plugin est deux crans au-dessus.
  const repo = join(app.getAppPath(), '..', '..')
  if (existsSync(join(repo, '.claude-plugin', 'plugin.json'))) return repo

  // Sans plugin, les sessions marchent quand même : elles perdent les skills,
  // pas leur rôle. On ne refuse pas de travailler pour ça.
  return null
}


/**
 * Le serveur MCP de l'atelier, celui qui donne à une session l'accès aux données
 * de son ticket.
 *
 * Il tourne dans un processus node séparé. On réutilise le binaire d'Electron
 * avec ELECTRON_RUN_AS_NODE plutôt que d'exiger un node sur la machine : c'est le
 * même moteur, et il est là par construction.
 */
export function mcpServerPath(): string {
  const livre = join(process.resourcesPath ?? '', 'mcp', 'server.mjs')
  if (existsSync(livre)) return livre
  return join(app.getAppPath(), 'src', 'mcp', 'server.mjs')
}

/**
 * Une méthode : un Markdown de `methodes/` qu'on pose dans le prompt système
 * d'une session, sous un titre. Vide si le fichier manque — la session garde
 * son rôle, elle perd le détail.
 *
 * `methodes/` et `skills/` ne sont pas la même chose, et la distinction est la
 * seule qui compte ici :
 *
 *   skills/    ce qu'un agent invoque PARFOIS, quand il en a besoin — /grilling
 *              pour mener un entretien, /simulateur pour piloter un appareil.
 *              Elles sont déclarées dans le manifeste, donc visibles de lui.
 *   methodes/  ce qu'une session reçoit TOUJOURS. Déclarées nulle part : l'agent
 *              ne doit pas pouvoir les invoquer, puisqu'il les a déjà.
 *
 * Il n'en reste qu'une, `normalisation`, celle de la mise au propre : la suite
 * appartient au workflow de la fiche.
 */
export function methode(nom: string): string[] {
  const racine = pluginDir()
  if (!racine) return []
  try {
    const corps = readFileSync(join(racine, 'methodes', `${nom}.md`), 'utf8').trim()
    return corps === '' ? [] : ['', '═══ TA MÉTHODE ═══', '', corps]
  } catch {
    return []
  }
}
