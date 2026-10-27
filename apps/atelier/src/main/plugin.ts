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
 * See `jarvisMap`.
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
 * The map (skills/brain), whole, for every session's prompt: read on every start, a skill cost one
 * more round trip before the first answer — 27 s for a « Salut » on 2026-10-27. Its file stays the
 * one place it's written (the organigram and the evals read it there); null without the plugin.
 */
export function jarvisMap(): string | null {
  const dir = pluginDir()
  const file = dir ? join(dir, 'skills', 'brain', 'SKILL.md') : ''
  return file && existsSync(file) ? readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, '').trim() : null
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
