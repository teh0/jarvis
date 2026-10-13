import { app } from 'electron'
import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'

/**
 * The atelier's plugin folder — the one that carries our skills.
 *
 * Our sessions run with `--setting-sources project`: they only see the project
 * repo's `.claude/`, so no skill installed on the machine. That setting is what
 * keeps the system prompt at 16,542 tokens instead of 31,131. `--plugin-dir`
 * loads ours explicitly, without reopening anything else — checked on
 * 2026-10-07: a probe invoked through `/echo-probe` answered while
 * `--setting-sources project` was set.
 *
 * A skill only costs its name and description in the prompt; its body only
 * arrives on invocation. True, and that's what makes it the right home for what
 * we invoke ONLY SOMETIMES — an interview, driving a simulator. For what we
 * invoke on EVERY start, the saving doesn't exist: we pay for the body anyway.
 * See `method`.
 */
export function pluginDir(): string | null {
  // Packaged: the plugin is copied into the resources (extraResources).
  const shipped = join(process.resourcesPath ?? '', 'plugin')
  if (existsSync(join(shipped, '.claude-plugin', 'plugin.json'))) return shipped

  // In dev, the atelier lives in apps/atelier: the plugin is two levels up.
  const repo = join(app.getAppPath(), '..', '..')
  if (existsSync(join(repo, '.claude-plugin', 'plugin.json'))) return repo

  // Without the plugin, sessions still work: they lose the skills, not their
  // role. We don't refuse to work over that.
  return null
}


/**
 * The atelier's MCP server, the one that gives a session access to its ticket's
 * data.
 *
 * It runs in a separate node process. We reuse Electron's binary with
 * ELECTRON_RUN_AS_NODE rather than requiring node on the machine: it's the same
 * engine, and it's there by construction.
 */
export function mcpServerPath(): string {
  const bundled = join(process.resourcesPath ?? '', 'mcp', 'server.mjs')
  if (existsSync(bundled)) return bundled
  return join(app.getAppPath(), 'src', 'mcp', 'server.mjs')
}

/**
 * A method: a Markdown file from `methods/` put into a session's system
 * prompt, under a heading. Empty if the file is missing — the session keeps its
 * role, it loses the detail.
 *
 * `methods/` and `skills/` aren't the same thing, and the distinction is the
 * only one that matters here:
 *
 *   skills/    what an agent invokes SOMETIMES, when it needs to — /grilling
 *              to run an interview, /simulator to drive a device. They're
 *              declared in the manifest, so visible to it.
 *   methods/   what a session ALWAYS gets. Declared nowhere: the agent must
 *              not be able to invoke them, since it already has them.
 *
 * There are two, the cleanup's and the creation's. The ticket session follows
 * the jarvis:ticket skill instead.
 */
export function method(name: string): string[] {
  const root = pluginDir()
  if (!root) return []
  try {
    const body = readFileSync(join(root, 'methods', `${name}.md`), 'utf8').trim()
    return body === '' ? [] : ['', '═══ TA MÉTHODE ═══', '', body]
  } catch {
    return []
  }
}
