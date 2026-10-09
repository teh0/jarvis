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
 * pas : on paie le corps de toute façon. Voir `corpsDeSkill`.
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
 * Le corps d'une de nos skills, sans son en-tête.
 *
 * Pour les skills qu'on invoque à CHAQUE démarrage d'une phase — la découpe,
 * l'implémentation — la commande n'achète rien et coûte deux choses. Son texte
 * se déplie dans la conversation, au-dessus de la demande qu'on voulait lire. Et
 * il arrive dans un emballage ANGLAIS (« Base directory for this skill »,
 * « ARGUMENTS: »), ce qui faisait répondre en anglais à des questions posées en
 * français.
 *
 * On lit donc le fichier et on le pose dans le rôle. Le contenu reste où il
 * doit être — un Markdown qu'on relit et qu'on corrige sans toucher au code —
 * et la session le reçoit sans cérémonie.
 */
export function corpsDeSkill(nom: string): string {
  const racine = pluginDir()
  if (!racine) return ''
  try {
    const brut = readFileSync(join(racine, 'skills', nom, 'SKILL.md'), 'utf8')
    // L'en-tête YAML ne sert qu'au chargeur de skills : il nomme et décrit.
    return brut.replace(/^---\n[\s\S]*?\n---\n/, '').trim()
  } catch {
    return ''
  }
}
