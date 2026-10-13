import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ingestLine, commitOf, readEvents, linkSubagent, newThreadState, redirections, activeSubagents, testOk, type ThreadEvent } from './thread.js'

/** A real superpowers session (Claude Code 2.1.287), trimmed and anonymized. */
const session = readFileSync(join(import.meta.dirname, '__fixtures__', 'session.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)

/** The number of active subagents after the line that contains `marker`. */
function activeAfter(marker: string): number {
  const e = newThreadState()
  for (const l of session) {
    ingestLine(e, l)
    if (l.includes(marker)) return activeSubagents(e)
  }
  throw new Error(`marker missing: ${marker}`)
}

describe('activeSubagents', () => {
  it('none before the first launch', () => {
    expect(activeAfter('superpowers:writing-plans')).toBe(0)
  })

  it('a background subagent stays active after the "launched" result', () => {
    // The main session's turn ends while it works: the case that wrongly
    // showed "waiting on you".
    expect(activeAfter('"pendingBackgroundAgentCount": 1')).toBe(1)
  })

  it('its end notification removes it', () => {
    expect(activeAfter('Agent \\"Implement Task 1: provider fix\\" finished')).toBe(0)
  })

  it('the reviewer is active during the review, then finished', () => {
    expect(activeAfter('Revue en cours sur le diff')).toBe(1)
    const e = newThreadState()
    for (const l of session) ingestLine(e, l)
    expect(activeSubagents(e)).toBe(0)
  })

  it('a foreground subagent finishes with its tool result', () => {
    const e = newThreadState()
    ingestLine(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x1', name: 'Task', input: {} }] } }))
    expect(activeSubagents(e)).toBe(1)
    ingestLine(e, JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'x1' }] }, toolUseResult: { status: 'completed' } }))
    expect(activeSubagents(e)).toBe(0)
  })

  it('a session restart buries the earlier subagents', () => {
    const e = newThreadState()
    ingestLine(e, JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x2', name: 'Agent', input: {} }] } }))
    ingestLine(e, JSON.stringify({ type: 'attachment', attachment: { type: 'hook_success', hookEvent: 'SessionStart' } }))
    expect(activeSubagents(e)).toBe(0)
  })

  it('an unreadable line is ignored', () => {
    const e = newThreadState()
    ingestLine(e, '{pas du json')
    expect(activeSubagents(e)).toBe(0)
  })
})

describe('readEvents', () => {
  const subagentLines = readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
  const meta = JSON.parse(
    readFileSync(join(import.meta.dirname, '__fixtures__', 'agent-implementer.meta.json'), 'utf8'),
  ) as { toolUseId: string }
  const RULING = [{ pattern: '^Ruling:', label: 'décision' }]

  /** The real ticket's full thread: the session, then the implementing subagent. */
  function thread(markers = RULING): ThreadEvent[] {
    const e = newThreadState('/Users/moi/.ignobles/worktrees/appli/tmv2mwp98')
    const out = readEvents(session, markers, e)
    linkSubagent(e, 'a8586ee19847a7bbb', meta.toolUseId)
    return [...out, ...readEvents(subagentLines, markers, e)].sort((a, b) => a.at.localeCompare(b.at))
  }
  const show = (l: ThreadEvent[]): string[] => l.map((x) => `${x.agent} ${x.kind} ${x.text}`)

  it('invoked skills, in order', () => {
    expect(thread().filter((x) => x.kind === 'skill').map((x) => x.text)).toEqual([
      'superpowers:brainstorming',
      'superpowers:writing-plans',
      'superpowers:subagent-driven-development',
    ])
  })

  it('subagents: named, launched with their model, finished with duration and tokens', () => {
    const l = show(thread().filter((x) => x.kind === 'launched' || x.kind === 'finished'))
    expect(l).toEqual([
      'implement·1 launched lancé (sonnet) — Implement Task 1: provider fix',
      'implement·1 finished fini — 53 s · 42 k jetons',
      'review·1 launched lancé (opus) — Review Task 1 + branch',
      'review·1 finished fini — 37 s · 43 k jetons',
    ])
  })

  it('what the subagent does is under its name: file written, commands, commit', () => {
    const l = show(thread().filter((x) => x.agent === 'implement·1'))
    expect(l).toContain('implement·1 wrote app/test/session_creation_provider_test.dart')
    expect(l).toContain('implement·1 commit a6e2b4dc')
    expect(l.some((x) => x.startsWith('implement·1 bash flutter test test/session_creation_provider_test.dart'))).toBe(true)
  })

  it('the question asked through `ask`, by its header', () => {
    expect(show(thread().filter((x) => x.kind === 'question'))).toEqual(['main question Spec'])
  })

  it('main session texts, on one line', () => {
    const t = thread().filter((x) => x.kind === 'text')
    expect(t[0].text).toBe("Je regarde d'abord le code du parcours.")
    expect(t.every((x) => x.agent === 'main' && !x.text.includes('\n'))).toBe(true)
  })

  it('workflow sheet markers: each Ruling once, even if reread or rewritten', () => {
    const r = thread().filter((x) => x.kind === 'marker')
    expect(r).toHaveLength(3)
    expect(r.every((x) => x.label === 'décision' && x.text.startsWith('Ruling:'))).toBe(true)
    expect(r[1].text).toMatch(/^Ruling: on borne la demande \(recipeCountFor\)/)
  })

  it('without markers, the thread is still complete', () => {
    const l = thread([])
    expect(l.some((x) => x.kind === 'marker')).toBe(false)
    expect(l.filter((x) => x.kind === 'launched')).toHaveLength(2)
    expect(l.filter((x) => x.kind === 'commit')).toHaveLength(1)
  })

  it('a subagent with a specific type keeps its type, numbered', () => {
    const e = newThreadState()
    const launch = (id: string, agentType: string): string =>
      JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Agent', input: { subagent_type: agentType, description: 'x' } }] } })
    expect(readEvents([launch('a', 'code-reviewer'), launch('b', 'code-reviewer')], [], e).map((x) => x.agent)).toEqual([
      'code-reviewer·1',
      'code-reviewer·2',
    ])
  })

  it('a commit with the usual output gives its hash and subject', () => {
    expect(commitOf('git commit -m "x"', '[feat/y 1a2b3c4] fix: le sujet\n 1 file changed')).toEqual({
      hash: '1a2b3c4',
      subject: 'fix: le sujet',
    })
    expect(commitOf('git status', '[feat/y 1a2b3c4] fix')).toBeNull()
  })

  it('the answer to a question, linked to its call', () => {
    const r = thread().filter((x) => x.kind === 'question' || x.kind === 'answer')
    expect(r.map((x) => [x.kind, x.text])).toEqual([
      ['question', 'Spec'],
      ['answer', 'Oui, go'],
    ])
    expect(r[0].callId).toBe(r[1].callId)
  })

  it('test commands, and whether their output shows a failure', () => {
    const t = thread().filter((x) => x.kind === 'test' && x.agent === 'implement·1')
    expect(t[0].ok).toBe(false) // the red test first
    expect(t.at(-1)?.ok).toBe(true)
    expect(testOk('All tests passed! 0 failed', false)).toBe(true)
    expect(testOk('Tests: 1 failed, 3 passed', false)).toBe(false)
    expect(testOk('ok', true)).toBe(false)
  })

  it('workflow sheet documents, written by Write or by redirection, with their tasks', () => {
    const e = newThreadState('/w')
    e.documents = [{ pattern: 'docs/plans/*.md', label: 'Plan', countPattern: '^###\\s+Task\\s+(\\d+):' }]
    const plan = '# Plan\n### Task 1: a\n### Task 2: b\n```\n### Task 9: exemple\n```\n'
    const writeCall = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', id: 'w', name: 'Write', input: { file_path: '/w/docs/plans/p.md', content: plan } }] },
    })
    const bash = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', id: 'b', name: 'Bash', input: { command: `cat > ../docs/plans/q.md <<'EOF'\n${plan}EOF` } }] },
    })
    const d = readEvents([writeCall, bash], [], e).filter((x) => x.kind === 'document')
    expect(d.map((x) => [x.label, x.path, x.taskCount])).toEqual([
      ['Plan', 'docs/plans/p.md', 2],
      ['Plan', 'docs/plans/q.md', 2],
    ])
    expect(redirections('echo x 2>&1 > "$W/a.md"; cat > out.txt; ls >> /dev/null')).toEqual(['out.txt'])
  })
})

describe('tool names from before and after the English rename', () => {
  const call = (name: string, input: object): string =>
    JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: `id-${name}`, name, input }] } })
  it('reads a question, a plan and a step under either name', () => {
    const kinds = (lines: string[]) => readEvents(lines).map((e) => [e.kind, e.text])
    const before = kinds([
      call('mcp__atelier__demander', { questions: [{ header: 'Spec' }] }),
      call('mcp__atelier__demo_plan', { etapes: [{}, {}, {}] }),
      call('mcp__atelier__demo_etape', { n: 1, statut: 'ok', note: 'vu' }),
    ])
    const after = kinds([
      call('mcp__atelier__ask', { questions: [{ header: 'Spec' }] }),
      call('mcp__atelier__demo_plan', { steps: [{}, {}, {}] }),
      call('mcp__atelier__demo_step', { n: 1, status: 'ok', note: 'vu' }),
    ])
    expect(after).toEqual(before)
    expect(after.map(([k]) => k)).toEqual(['question', 'verification', 'verification'])
  })
})

describe('what counts as a test', () => {
  const run = (command: string) => {
    const s = newThreadState()
    const use = JSON.stringify({ type: 'assistant', timestamp: 't', message: { content: [{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command } }] } })
    const result = JSON.stringify({ type: 'user', timestamp: 't', message: { content: [{ type: 'tool_result', tool_use_id: 'b1', content: 'ok' }] }, toolUseResult: { stdout: 'ok', stderr: '' } })
    return readEvents([use, result], [], s).filter((e) => e.kind === 'test').length
  }
  it('a test runner, not a command that names a test file', () => {
    expect(run('cat cart.js cart.test.js')).toBe(0)
    expect(run('npm test')).toBe(1)
    expect(run('cd app && npx vitest run src')).toBe(1)
  })
})

describe("a subagent's answer", () => {
  it('its first line comes back with its end: the verdict a card shows', () => {
    const launch = JSON.stringify({
      type: 'assistant',
      message: { role: 'assistant', content: [{ type: 'tool_use', id: 'call-r', name: 'Agent', input: { description: 'Relecture', subagent_type: 'general-purpose' } }] },
    })
    const done = JSON.stringify({
      type: 'user',
      toolUseResult: { totalDurationMs: 55000, totalTokens: 31000 },
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call-r', content: [{ type: 'text', text: '\naccepted\n\nEvery Done when holds.' }] }] },
    })
    const end = readEvents([launch, done]).find((e) => e.kind === 'finished')
    expect(end?.result).toBe('accepted')
  })
})
