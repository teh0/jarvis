import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/**
 * A mission's folder at the go: a worktree from the branch the foundation names (`base:`), fetched from origin,
 * with the foundation in it and the repo's `.env` files linked. Mission 1 of 2026-10-24 started from a local
 * `main` twenty days old, without `.jarvis/`, which lived on `dev`.
 */
const root = mkdtempSync(join(tmpdir(), 'mcp-mission-folder-'))
const origin = join(root, 'origin.git')
const project = join(root, 'project')
const worktrees = join(root, 'worktrees')
const dbPath = join(root, 'atelier.db')
const git = (cwd: string, ...args: string[]): string => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim()

let db: DatabaseSync
const clients: Client[] = []
const serverFor = async (session: string): Promise<(name: string, args?: Record<string, unknown>) => Promise<{ text: string; isError: boolean }>> => {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [
        join(import.meta.dirname, 'server.mjs'),
        '--ticket', `discussion-${session}`, '--phase', 'discussion', '--db', dbPath, '--folder', join(root, `chat-${session}`),
        '--session', session, '--project', project, '--worktrees', worktrees,
      ],
      stderr: 'ignore',
    }),
  )
  clients.push(client)
  return async (name, args = {}) => {
    const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean }
    return { text: r.content[0]?.text ?? '', isError: r.isError === true }
  }
}

beforeAll(() => {
  db = new DatabaseSync(dbPath)
  migrate(db)
  db.prepare("insert into project (path, slug, name, added_at) values (?, 'l/larder', 'Larder', '')").run(project)
  // A remote with `main` (no foundation) and `dev` (the foundation, naming itself as the base); the person's clone
  // sits on `dev` with a stale `main` and an ignored `.env`.
  execFileSync('git', ['init', '--bare', '-q', '-b', 'main', origin])
  execFileSync('git', ['clone', '-q', origin, project], { stdio: 'ignore' })
  git(project, 'config', 'user.email', 't@t')
  git(project, 'config', 'user.name', 't')
  writeFileSync(join(project, 'README.md'), 'larder\n')
  writeFileSync(join(project, '.gitignore'), '.env\n')
  git(project, 'add', '-A')
  git(project, 'commit', '-qm', 'init')
  git(project, 'push', '-q', 'origin', 'main')
  // As a clone of a repo with commits has it: the remote's default branch is `main`.
  git(project, 'remote', 'set-head', 'origin', 'main')
  git(project, 'checkout', '-qb', 'dev')
  mkdirSync(join(project, '.jarvis'))
  writeFileSync(join(project, '.jarvis', 'jarvis.yaml'), 'jarvis: 3\n\nbase: dev   # tickets start from dev\n')
  git(project, 'add', '-A')
  git(project, 'commit', '-qm', 'foundation')
  git(project, 'push', '-q', '-u', 'origin', 'dev')
  writeFileSync(join(project, '.env'), 'SECRET=x\n')
  // What a teammate pushed since: the person's clone hasn't fetched it.
  const other = join(root, 'other')
  execFileSync('git', ['clone', '-q', '-b', 'dev', origin, other], { stdio: 'ignore' })
  git(other, 'config', 'user.email', 't@t')
  git(other, 'config', 'user.name', 't')
  writeFileSync(join(other, 'NEW.md'), 'pushed by a teammate\n')
  git(other, 'add', '-A')
  git(other, 'commit', '-qm', 'teammate')
  git(other, 'push', '-q', 'origin', 'dev')
}, 30_000)

afterAll(async () => {
  for (const c of clients) await c.close()
})

describe("a mission's folder at the go", () => {
  it('starts from the up-to-date base branch the foundation names, with the foundation and the .env files in it', async () => {
    const call = await serverFor('s1')
    await call('mission_write', { title: 'Des quantités justes', status: 'discussion' })
    const r = await call('mission_write', { status: 'running' })
    expect(r.isError).toBe(false)
    const folder = join(worktrees, 'l/larder', 'mission-1-des-quantites-justes')
    expect(r.text).toContain(folder)
    expect(r.text).toContain('from origin/dev')
    expect(git(folder, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('mission/1-des-quantites-justes')
    expect(existsSync(join(folder, '.jarvis', 'jarvis.yaml'))).toBe(true)
    expect(existsSync(join(folder, 'NEW.md'))).toBe(true)
    expect(lstatSync(join(folder, '.env')).isSymbolicLink()).toBe(true)
    expect(db.prepare("select folder, branch, status from mission where session = 's1'").get()).toEqual({ folder, branch: 'mission/1-des-quantites-justes', status: 'running' })
  })

  it('refuses the go when the folder would have no foundation, and says which line to set', async () => {
    // The foundation now says nothing of its base: the repo's default, `main`, has no `.jarvis/`.
    writeFileSync(join(project, '.jarvis', 'jarvis.yaml'), 'jarvis: 3\n')
    const call = await serverFor('s2')
    await call('mission_write', { title: 'Les portions', status: 'discussion' })
    const r = await call('mission_write', { status: 'running' })
    expect(r.isError).toBe(true)
    expect(r.text).toContain('base:')
    expect(existsSync(join(worktrees, 'l/larder', 'mission-2-les-portions'))).toBe(false)
    expect(db.prepare("select folder, status, go_at from mission where session = 's2'").get()).toEqual({ folder: '', status: 'discussion', go_at: null })
  })
})
