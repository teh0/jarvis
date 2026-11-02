import { describe, expect, it } from 'vitest'
import { alertsAfterRefusal, alertsAtStart, refusedToken, serverOfTool } from './mcpAlerts'

describe("a session's MCP servers in trouble", () => {
  it('keeps the servers its start could not plug in, and drops those it plugged in since', () => {
    const first = alertsAtStart([], [{ name: 'supabase', status: 'failed' }, { name: 'linear', status: 'needs-auth' }, { name: 'context7', status: 'connected' }, { name: 'figma', status: 'pending' }])
    expect(first).toEqual([{ server: 'supabase', cause: 'failed' }, { server: 'linear', cause: 'needs_login' }])
    expect(alertsAtStart(first, [{ name: 'supabase', status: 'connected' }, { name: 'linear', status: 'needs-auth' }])).toEqual([{ server: 'linear', cause: 'needs_login' }])
  })

  it("reads a tool's server and a refused token, as servers word it", () => {
    expect(serverOfTool('mcp__supabase__list_tables')).toBe('supabase')
    expect(serverOfTool('mcp__claude_ai_Gmail__search')).toBe('claude_ai_Gmail')
    expect(serverOfTool('Bash')).toBe('')
    expect(refusedToken('HTTP 401: Unauthorized')).toBe(true)
    expect(refusedToken('Invalid access token')).toBe(true)
    expect(refusedToken('relation "users" does not exist')).toBe(false)
    expect(alertsAfterRefusal([{ server: 'supabase', cause: 'failed' }], 'supabase')).toEqual([{ server: 'supabase', cause: 'refused' }])
  })
})
