import { describe, expect, it } from 'vitest'
import { CATALOGUE, proposalsFor, isPresent, secretKind, toVariables, varsOf, type McpServer } from './mcp'

const entry = (id: string) => CATALOGUE.find((c) => c.id === id)!

describe('where a server keeps its secret', () => {
  it('sees a token written in the file', () => {
    expect(secretKind({ type: 'http', url: 'https://x', headers: { Authorization: 'Bearer sbp_0123456789abcdef' } })).toBe('inline')
    expect(secretKind({ command: 'npx', env: { FIGMA_API_KEY: 'figd_abcdefghijkl' } })).toBe('inline')
    expect(secretKind({ type: 'http', url: 'https://x', headers: { Authorization: 'Bearer phx_abcdefghijklmnop' } })).toBe('inline')
  })

  it('sees a secret passed as an argument', () => {
    expect(secretKind({ command: 'npx', args: ['-y', 'x', '--api-key=abcdefgh1234'] })).toBe('argv')
  })

  it('is fine with a variable, and with nothing', () => {
    expect(secretKind({ type: 'http', url: 'https://x', headers: { Authorization: 'Bearer ${TOKEN}' } })).toBe('variable')
    expect(secretKind({ command: 'npx', args: ['-y', '@playwright/mcp@latest'] })).toBe('none')
  })
})

describe('« Passer en variable »', () => {
  it('keeps the name of an env entry as the variable', () => {
    const r = toVariables('figma', { command: 'npx', args: ['-y', 'figma-developer-mcp'], env: { FIGMA_API_KEY: 'figd_abcdefghijkl' } })
    expect(r.server).toEqual({ command: 'npx', args: ['-y', 'figma-developer-mcp'], env: { FIGMA_API_KEY: '${FIGMA_API_KEY}' } })
    expect(r.vars).toEqual(['FIGMA_API_KEY'])
  })

  it("takes the catalogue's variable for a known server's header", () => {
    const r = toVariables('supabase', {
      type: 'http',
      url: 'https://mcp.supabase.com/mcp?project_ref=abc',
      headers: { Authorization: 'Bearer sbp_0123456789abcdef' },
    })
    expect(r.server).toEqual({
      type: 'http',
      url: 'https://mcp.supabase.com/mcp?project_ref=abc',
      headers: { Authorization: 'Bearer ${SUPABASE_ACCESS_TOKEN}' },
    })
    expect(r.vars).toEqual(['SUPABASE_ACCESS_TOKEN'])
  })

  it("names the variable after an unknown server", () => {
    const r = toVariables('my-api', { type: 'http', url: 'https://x', headers: { 'X-Key': 'sk-abcdefghijklmnop' } })
    expect(r.server).toEqual({ type: 'http', url: 'https://x', headers: { 'X-Key': '${MY_API_TOKEN}' } })
    expect(r.vars).toEqual(['MY_API_TOKEN'])
  })

  it('takes a secret out of an argument', () => {
    const r = toVariables('stripe', { command: 'npx', args: ['-y', '@stripe/mcp', '--api-key=sk_live_abcdefghijkl'] })
    expect(r.server).toEqual({ command: 'npx', args: ['-y', '@stripe/mcp', '--api-key=${STRIPE_SECRET_KEY}'] })
    expect(r.vars).toEqual(['STRIPE_SECRET_KEY'])
    expect(secretKind(r.server)).toBe('variable')
  })

  it('gives two secrets two variables, and leaves the rest alone', () => {
    const s: McpServer = {
      command: 'x',
      args: ['--token=ghp_abcdefghijklmnop'],
      env: { A_TOKEN: 'ghp_zyxwvutsrqponmlk', B: '${B}', MODE: 'read' },
    }
    const r = toVariables('gh', s)
    expect(r.server).toEqual({ command: 'x', args: ['--token=${GH_TOKEN}'], env: { A_TOKEN: '${A_TOKEN}', B: '${B}', MODE: 'read' } })
    expect(r.vars).toEqual(['GH_TOKEN', 'A_TOKEN'])
    expect(varsOf(r.server)).toEqual(['GH_TOKEN', 'A_TOKEN', 'B'])
  })

  it('changes nothing when nothing is in plain text', () => {
    const s: McpServer = { type: 'http', url: 'https://mcp.figma.com/mcp' }
    expect(toVariables('figma', s)).toEqual({ server: s, vars: [] })
  })
})

describe('the servers proposed for a stack', () => {
  it('proposes by stack, and by dependency', () => {
    const p = proposalsFor({ stacks: ['Flutter', 'Supabase'], dependencies: ['posthog_flutter'] }, {})
    expect(p.map((x) => [x.entry.id, x.because])).toEqual([
      ['supabase', 'Supabase'],
      ['figma', 'Flutter'],
      ['posthog', 'posthog_flutter'],
      ['dart', 'Flutter'],
    ])
  })

  it('proposes nothing to a stack it does not know', () => {
    expect(proposalsFor({ stacks: ['Terraform'], dependencies: [] }, {})).toEqual([])
  })

  it('does not propose again a server already there, whatever its name', () => {
    const servers: Record<string, McpServer> = {
      db: { type: 'http', url: 'https://mcp.supabase.com/mcp?project_ref=${REF}' },
      'Framelink Figma MCP': { command: 'npx', args: ['-y', 'figma-developer-mcp', '--stdio'] },
    }
    const p = proposalsFor({ stacks: ['Next.js', 'Supabase'], dependencies: [] }, servers)
    expect(p.map((x) => x.entry.id)).toEqual(['next-devtools'])
  })

  it('recognizes a server by its command or its address', () => {
    expect(isPresent(entry('firebase'), { x: { command: 'npx', args: ['-y', 'firebase-tools@latest', 'experimental:mcp'] } })).toBe(true)
    expect(isPresent(entry('dart'), { x: { command: 'dart', args: ['mcp-server'] } })).toBe(true)
    expect(isPresent(entry('expo'), { x: { type: 'http', url: 'https://mcp.expo.dev/mcp' } })).toBe(true)
    expect(isPresent(entry('expo'), {})).toBe(false)
  })

  it('never writes a value in a template: only variables', () => {
    for (const c of CATALOGUE) {
      expect(secretKind(c.template)).not.toBe('inline')
      expect(varsOf(c.template)).toEqual(c.vars)
    }
  })
})
