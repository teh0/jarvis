// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ToolCall } from '../../../../shared/chat'
import { doingOf, shownTarget } from './tools'

const call = (name: string, input: Record<string, unknown>): ToolCall => ({ id: 'c', name, input, status: 'running', result: '' }) as ToolCall
const bash = (command: string, description = ''): string => doingOf(call('Bash', description ? { command, description } : { command }), '/repo')

describe('what an agent does, in words (Theo, 2026-10-28: « pas terrible l’affichage de la preview des commandes lancées »)', () => {
  it("says a command by the agent's own description", () => {
    expect(bash('ls apps/dashboard/messages/fr/ | head -40', 'lit les messages du dashboard')).toBe('Lit les messages du dashboard')
  })

  it('reads the first command when the agent gave no description', () => {
    expect(bash('ls apps/dashboard/messages/fr/ | head -40; echo ---; git grep -n "\\"status\\"\\|trialing" apps/dashboard')).toBe('Lit messages/fr')
    expect(bash('cd /repo/apps/atelier && pnpm test -- aiGauge')).toBe('Lance les tests')
    expect(bash('npx vitest run src/guard')).toBe('Lance les tests')
    expect(bash('git grep -n "trialing" apps')).toBe('Cherche « trialing » dans le code')
    expect(bash("rg -l 'useAgentNow' src")).toBe('Cherche « useAgentNow » dans le code')
    expect(bash('grep -rn "a very long pattern that goes on and on" .')).toBe('Cherche « a very long pattern that goes… » dans le code')
    expect(bash('cat /repo/src/main/repo.ts')).toBe('Lit repo.ts')
    expect(bash('head -40 package.json')).toBe('Lit package.json')
    expect(bash('git log --oneline -5')).toBe("Regarde l'historique git")
    expect(bash('git status --short')).toBe("Regarde l'historique git")
    expect(bash('pnpm -s typecheck')).toBe('Vérifie le code')
    expect(bash('pnpm build')).toBe('Vérifie le code')
    expect(bash('curl -s https://example.com')).toBe('Lance une commande')
  })

  it('says loading its tools in words, never the raw query of tool names', () => {
    const c = call('ToolSearch', { query: 'select:mcp__atelier__ticket_read,mcp__atelier__mission_ticket', max_results: 5 })
    expect(doingOf(c, '/repo')).toBe('Charge ses outils')
    expect(shownTarget(c, '/repo')).toBe('')
    expect(shownTarget(call('ToolSearch', { query: 'slack send' }), '/repo')).toBe('"slack send"')
  })

  it('says the other tools by their verb and their file, never a path', () => {
    expect(doingOf(call('Read', { file_path: '/repo/src/components/bureau/taskbar.tsx' }), '/repo')).toBe('Lit taskbar.tsx')
    expect(doingOf(call('Edit', { file_path: '/repo/src/a.ts', old_string: 'a', new_string: 'b' }), '/repo')).toBe('Modifie a.ts')
    expect(doingOf(call('Write', { file_path: '/repo/src/b.test.ts', content: '' }), '/repo')).toBe('Modifie b.test.ts')
    expect(doingOf(call('Grep', { pattern: 'useAgentNow' }), '/repo')).toBe('Cherche « useAgentNow »')
    expect(doingOf(call('Glob', { pattern: '**/*.tsx' }), '/repo')).toBe('Cherche « **/*.tsx »')
    expect(doingOf(call('WebFetch', { url: 'https://x.dev' }), '/repo')).toBe('Cherche sur le web')
    expect(doingOf(call('WebSearch', { query: 'shiki' }), '/repo')).toBe('Cherche sur le web')
    expect(doingOf(call('Agent', { subagent_type: 'jarvis:investigator', description: 'x' }), '/repo')).toBe("Lance l'Enquêteur")
    expect(doingOf(call('mcp__atelier__ticket_read', { ticket: 'abc' }), '/repo')).toBe('Lit le ticket')
  })
})
