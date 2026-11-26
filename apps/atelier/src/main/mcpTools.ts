import { secretKind, toVariables, varsOf, type McpServer } from '../shared/mcp.js'
import { scopedServers, sessionServers } from '../shared/mcpScopes.js'
import type { McpHealth } from '../shared/mcpHealth.js'
import * as mcp from './mcp.js'

/**
 * The session tools that install an MCP server (`mcp_list`, `mcp_add`, `mcp_check`, `mcp_remove` on the `jarvis`
 * server, src/mcp/server.mjs): the session asks, Jarvis's main process does it here — it holds the secrets to try a
 * server with, and the running session to plug it into. The texts are for the AI, in English; a result is JSON.
 */

/** What a call needs from Jarvis, given by main/index.ts (and by the tests). */
export type McpToolsContext = {
  /** the session's project (its repo); '' for a session without one */
  project: string
  /** Jarvis's data folder: where its list for every project lives (mcp.globalFile) */
  dataDir: string
  /** the servers the session runs with now (its mcp.json, or what was last applied live), to tell Jarvis's own from the others */
  started: Record<string, unknown>
  /** the project's sessions' environment: the machine's, then its secrets — read for names, never shown */
  env: () => Record<string, string | undefined>
  /** a server tried for real (main/mcpProbe.ts), `force` skipping what was tried in the last minutes */
  check: (name: string, server: McpServer, force: boolean) => Promise<McpHealth>
  /** the calling session's whole set of servers replaced live (main/chat.ts setMcpServers); null when it isn't running here */
  applyLive: ((servers: Record<string, unknown>) => Promise<{ added: string[]; removed: string[]; errors: Record<string, string> }>) | null
}

export type ToolAnswer = { text: string; isError: boolean }

const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/
const refused = (text: string): ToolAnswer => ({ text: `Refused: ${text}`, isError: true })
const json = (o: object): ToolAnswer => ({ text: JSON.stringify(o, null, 2), isError: false })

/** A server as given by the session, checked: only the keys of `.mcp.json`, each of its type. */
export function serverFrom(x: unknown): McpServer | string {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return '`server` is an object: {type:"stdio",command,args?,env?} or {type:"http"|"sse",url,headers?}.'
  const s = x as Record<string, unknown>
  const strings = (v: unknown): v is Record<string, string> => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((y) => typeof y === 'string')
  const type = s.type ?? 'stdio'
  if (type === 'stdio') {
    const extra = Object.keys(s).filter((k) => !['type', 'command', 'args', 'env'].includes(k))
    if (extra.length) return `a stdio server takes command, args and env only (not ${extra.join(', ')}).`
    if (typeof s.command !== 'string' || !s.command.trim()) return 'a stdio server needs `command` (npx, uvx, a path).'
    if (s.args !== undefined && !(Array.isArray(s.args) && s.args.every((a) => typeof a === 'string'))) return '`args` is a list of strings.'
    if (s.env !== undefined && !strings(s.env)) return '`env` maps names to strings.'
    return { type: 'stdio', command: s.command.trim(), ...(s.args ? { args: s.args as string[] } : {}), ...(s.env ? { env: s.env } : {}) }
  }
  if (type === 'http' || type === 'sse') {
    const extra = Object.keys(s).filter((k) => !['type', 'url', 'headers'].includes(k))
    if (extra.length) return `an ${type} server takes url and headers only (not ${extra.join(', ')}).`
    if (typeof s.url !== 'string' || !/^https?:\/\//.test(s.url.replace(/\$\{[^}]+\}/g, 'x'))) return 'an http or sse server needs `url`, starting with https:// (or http://).'
    if (s.headers !== undefined && !strings(s.headers)) return '`headers` maps names to strings.'
    return { type, url: s.url, ...(s.headers ? { headers: s.headers } : {}) }
  }
  return '`type` is stdio, http or sse.'
}

/** What a server launches or calls, in one line. */
const targetOf = (s: McpServer): string => ('url' in s ? s.url : [s.command, ...(s.args ?? [])].join(' '))

/** Where each list lives, and what this project gets from them now. */
function state(ctx: McpToolsContext) {
  const globals = mcp.readGlobal(ctx.dataDir).servers
  const repo = mcp.read(ctx.project).servers
  const off = mcp.offIn(ctx.project)
  /** Jarvis's own: what the session started with that neither list gave it. */
  const jarvis = Object.keys(ctx.started).filter((n) => n === 'jarvis' || (!(n in repo) && !(n in globals)))
  return { globals, repo, off, jarvis }
}

/** The variables a server reads that no session of the project gets. */
const missingOf = (s: McpServer, env: Record<string, string | undefined>): string[] => varsOf(s).filter((v) => !env[v])

/**
 * The calling session given the project's servers as they are now, live: the change's servers filled from the
 * project's secrets (a token given since it started is not in its environment), the others exactly as it got them.
 */
async function goLive(ctx: McpToolsContext, before: ReturnType<typeof state>, touched: string): Promise<string> {
  if (!ctx.applyLive) return 'next_session'
  const after = state(ctx)
  const own = Object.fromEntries(before.jarvis.map((n) => [n, ctx.started[n]]))
  const wanted = sessionServers(after.globals, after.off, after.repo, own)
  const env = ctx.env()
  const fill = (v: unknown): unknown => (v === undefined ? v : JSON.parse(JSON.stringify(v).replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (whole, n: string) => (env[n] ? JSON.stringify(env[n]).slice(1, -1) : whole))))
  // As the session would get it now: a token given since it was plugged in (secret_request) is a change.
  if (JSON.stringify(fill(wanted[touched])) === JSON.stringify(ctx.started[touched])) return 'unchanged'
  const live = Object.fromEntries(Object.entries(wanted).map(([n, s]) => [n, n === touched ? fill(s) : (ctx.started[n] ?? s)]))
  try {
    const r = await Promise.race([ctx.applyLive(live), new Promise<never>((_, no) => setTimeout(() => no(new Error('no answer in 20 s')), 20_000))])
    return r.errors[touched] ? `failed: ${r.errors[touched]}` : 'applied'
  } catch (e) {
    return `failed: ${e instanceof Error ? e.message : String(e)}`
  }
}

const LIVE: Record<string, string> = {
  applied: 'Applied to this session: its tools are usable now (as mcp__<name>__<tool>).',
  next_session: 'This session is not running in Jarvis: the tools arrive in the next session.',
  unchanged: 'Nothing changes for this session.',
}
/** A server's scope as a session gives it: `project` or `global`, and `all`, the word for global before 2026-11-12. */
const scopeWord = (s: unknown): 'project' | 'global' | null => (s === 'project' ? 'project' : s === 'global' || s === 'all' ? 'global' : null)
const liveNote = (live: string): string => LIVE[live] ?? `Not applied to this session (${live.replace(/^failed: /, '')}): the tools arrive in the next session.`

/** One tool call, answered. */
export async function runMcpTool(op: string, a: Record<string, unknown>, ctx: McpToolsContext): Promise<ToolAnswer> {
  if (!ctx.project) return refused('this session has no project.')
  const now = state(ctx)
  const env = ctx.env()
  const name = String(a.name ?? '').trim()

  if (op === 'mcp_list') {
    const rows = scopedServers(now.globals, now.off, now.repo, now.jarvis).map((r) => ({
      name: r.name,
      // `global`, the word the tools say (shared/vault.mjs); the screen's lists say `all`.
      scope: r.scope === 'all' ? 'global' : r.scope,
      editable: r.scope !== 'jarvis',
      ...(r.scope === 'all' ? { on: r.on, ...(r.off && { off_in_this_project: true }), ...(r.shadowed && { replaced_by_project: true }) } : {}),
      ...(r.server ? { transport: 'url' in r.server ? r.server.type : 'stdio', target: targetOf(r.server), variables: varsOf(r.server), missing: missingOf(r.server, env) } : {}),
    }))
    return json({ project: ctx.project, files: { global: mcp.globalFile(ctx.dataDir), project: `${ctx.project}/.mcp.json` }, servers: rows })
  }

  if (!NAME.test(name)) return refused('`name` is letters, digits, - and _, 48 at most, starting with a letter or digit.')
  if (now.jarvis.includes(name)) return refused(`${name} is Jarvis's own server: it can't be changed from here.`)

  if (op === 'mcp_add') {
    const scope = scopeWord(a.scope)
    if (!scope) return refused('`scope` is `project` (this repo\'s .mcp.json) or `global` (every project).')
    const server = serverFrom(a.server)
    if (typeof server === 'string') return refused(server)
    const kind = secretKind(server)
    if (kind === 'inline' || kind === 'argv') {
      const fixed = toVariables(name, server)
      return refused(
        `the server holds a secret in plain text (${kind === 'argv' ? 'in an argument' : 'in a value'}). A value never goes in a file. ` +
          `Write it as a variable: ${JSON.stringify(fixed.server)}, ask the person for ${fixed.vars.join(', ')} with secret_request ` +
          `(scope: '${scope}'), then call mcp_add again.`,
      )
    }
    const list = scope === 'global' ? now.globals : now.repo
    if (name in list && a.replace !== true)
      return refused(`${name} already exists in ${scope === 'global' ? 'the list for every project' : "the repo's .mcp.json"}: ${JSON.stringify(list[name])}. Pass replace: true to overwrite it.`)
    try {
      if (scope === 'global') {
        mcp.writeGlobal(ctx.dataDir, { ...now.globals, [name]: server })
        // Asked from this project: it's on here.
        mcp.setOffIn(ctx.project, name, false)
      } else mcp.write(ctx.project, { ...now.repo, [name]: server })
    } catch (e) {
      return { text: `The file doesn't parse, nothing was written: ${e instanceof Error ? e.message : String(e)}. It is fixed by hand.`, isError: true }
    }
    const shadowed = scope === 'global' && name in now.repo
    const h = await ctx.check(name, server, true)
    const live = shadowed ? 'not_in_this_project' : await goLive(ctx, now, name)
    return json({
      name,
      scope,
      file: scope === 'global' ? mcp.globalFile(ctx.dataDir) : `${ctx.project}/.mcp.json`,
      status: h.state,
      message: h.message,
      tools: h.tools ?? [],
      missing: h.missing,
      live: live.startsWith('failed') ? 'next_session' : live,
      note: [
        shadowed ? `This repo's .mcp.json has its own ${name}: here, the repo's wins.` : liveNote(live),
        h.missing.length ? `Missing variables: ask for each with secret_request (scope '${scope}'), then mcp_check.` : '',
      ].filter(Boolean).join(' '),
    })
  }

  if (op === 'mcp_check') {
    const scope = name in now.repo ? 'project' : name in now.globals ? 'global' : null
    if (!scope) return refused(`no server ${name} for this project. mcp_list names them.`)
    const server = scope === 'project' ? now.repo[name] : now.globals[name]
    const h = await ctx.check(name, server, true)
    // Working now — its token given since it was added —: plugged into this session too, no restart.
    const live = h.state === 'ok' ? await goLive(ctx, now, name) : ''
    return json({
      name,
      scope,
      status: h.state,
      message: h.message,
      tools: h.tools ?? [],
      missing: h.missing,
      ...(scope === 'global' && now.off.includes(name) && { off_in_this_project: true }),
      ...(live && { live: live.startsWith('failed') ? 'next_session' : live, note: live === 'unchanged' ? 'Already in this session.' : liveNote(live) }),
    })
  }

  if (op === 'mcp_remove') {
    const scope = scopeWord(a.scope)
    if (!scope) return refused('`scope` is `project` or `global`.')
    const list = scope === 'global' ? now.globals : now.repo
    if (!(name in list)) return refused(`no server ${name} in ${scope === 'global' ? 'the list for every project' : "the repo's .mcp.json"}.`)
    const rest = Object.fromEntries(Object.entries(list).filter(([n]) => n !== name))
    try {
      if (scope === 'global') mcp.writeGlobal(ctx.dataDir, rest)
      else mcp.write(ctx.project, rest)
    } catch (e) {
      return { text: `The file doesn't parse, nothing was written: ${e instanceof Error ? e.message : String(e)}.`, isError: true }
    }
    const live = await goLive(ctx, now, name)
    return json({ name, scope, removed: true, live: live.startsWith('failed') ? 'next_session' : live, note: live === 'applied' ? 'Removed from this session too.' : liveNote(live) })
  }

  return refused(`unknown tool ${op}.`)
}
