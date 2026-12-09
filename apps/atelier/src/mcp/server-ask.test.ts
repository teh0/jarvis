import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { migrate } from '../main/db.js'

/** The ask tool as a session lists it. */
const folder = mkdtempSync(join(tmpdir(), 'mcp-ask-'))
const dbPath = join(folder, 'atelier.db')
const db = new DatabaseSync(dbPath)
migrate(db)
db.close()
const client = new Client({ name: 'test', version: '1' })

afterAll(async () => {
  await client.close()
})

type Schema = { type?: string; maxItems?: number; items?: Schema; properties?: Record<string, Schema>; description?: string }

describe('ask, what a question is about', () => {
  it('takes `shows`, up to three files drawn above the choices, and says to show what it asks a verdict on', async () => {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [join(import.meta.dirname, 'server.mjs'), '--ticket', 'discussion-p', '--phase', 'discussion', '--db', dbPath, '--session', 's', '--project', '/p/app'],
        env: { ...(process.env as Record<string, string>), CLAUDE_CONFIG_DIR: folder },
        stderr: 'ignore',
      }),
    )
    const { tools } = await client.listTools()
    const ask = tools.find((t) => t.name === 'ask')!
    const question = (ask.inputSchema.properties as Record<string, Schema>).questions.items!
    const shows = question.properties!.shows
    expect(shows.type).toBe('array')
    expect(shows.items?.type).toBe('string')
    expect(shows.maxItems).toBe(3)
    expect(ask.description).toContain('never a verdict on what the person can\'t see')
    // The link to the canvas no longer waits for the options' pictures.
    expect(question.properties!.canvas.description).not.toContain('visuals')
  })
})
