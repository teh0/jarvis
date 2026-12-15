import { describe, expect, it, vi } from 'vitest'

vi.mock('node-pty', () => ({ spawn: vi.fn() }))
const { askedAtStart, awayArgs, remoteUrlIn, turnEdge } = await import('./away')

const spec = {
  cwd: '/p',
  session: 's1',
  resuming: true,
  role: 'You are Jarvis.',
  tools: ['Read', 'Bash'],
  model: 'claude-opus-5-5',
  effort: 'high' as const,
  settingsPath: '/f/settings.json',
  mcpConfigPath: '/f/mcp.json',
  plugin: '/plugin',
  addDirs: ['/f', '/other'],
  env: {},
  mask: [],
}

describe('a conversation continued on the phone', () => {
  it('resumes the same session with Remote Control, the same rights, and questions asked in words', () => {
    const a = awayArgs(spec, 'Jarvis · Scannoo', '/tmp/mcp.json')
    expect(a.slice(0, 4)).toEqual(['--resume', 's1', '--remote-control', 'Jarvis · Scannoo'])
    expect(a[a.indexOf('--append-system-prompt') + 1]).toMatch(/^You are Jarvis\.\n\n.*phone/s)
    expect(a).toEqual(expect.arrayContaining(['--model', 'claude-opus-5-5', '--effort', 'high', '--mcp-config', '/tmp/mcp.json', '--strict-mcp-config', '--plugin-dir', '/plugin', '--dangerously-skip-permissions']))
    expect(a.join(' ')).toContain('--add-dir /f --add-dir /other')
    expect(a[a.indexOf('--disallowedTools') + 1]).toBe('AskUserQuestion')
  })

  it('finds the address Remote Control gives, through the terminal’s colours', () => {
    const out = '\x1b[2m  /remote-control is active · Continue here, on your phone, or at\x1b[0m\r\n  \x1b[4mhttps://claude.ai/code/session_017M8VePVMnzcLjnRJrFyDnq\x1b[24m'
    expect(remoteUrlIn(out)).toBe('https://claude.ai/code/session_017M8VePVMnzcLjnRJrFyDnq')
    expect(remoteUrlIn('Starting…')).toBe('')
  })

  it('knows the folder question, spaces drawn by the cursor', () => {
    expect(askedAtStart(' ❯ No, exit\r\n   Yes,\x1b[1CI\x1b[1Ctrust\x1b[1Cthis\x1b[1Cfolder')).toBe(true)
    expect(askedAtStart(' ❯ No, start without it\r\n   Yes, add it')).toBe(true)
    expect(askedAtStart('Claude Code v2.1.287')).toBe(false)
  })

  it('reads the turn from the transcript: a word of the person starts it, a last answer ends it', () => {
    expect(turnEdge({ type: 'user', message: { role: 'user', content: 'Où en est la démo ?' } })).toBe('busy')
    expect(turnEdge({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x' }] } })).toBeNull()
    expect(turnEdge({ type: 'assistant', message: { stop_reason: 'tool_use', content: [] } })).toBeNull()
    expect(turnEdge({ type: 'assistant', message: { stop_reason: 'end_turn', content: [] } })).toBe('idle')
  })
})
