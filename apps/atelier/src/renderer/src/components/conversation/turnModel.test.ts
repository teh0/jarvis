// A turn's work folded in one line (Theo, 2026-12-04: « ça devient très verbeux visuellement »): what came out of it, its detail, where it stands.
import { describe, expect, it } from 'vitest'
import { chatOf, type ChatRecord, type ToolCall } from '../../../../shared/chat'
import { actionsOf, backgroundable, turnSummary, exploreSummary, type Part, type WorkItem } from './turnModel'
import { errorLines, explores, outcomeOf, testResult } from './commands'
import { blocksOf } from './blocks'

const call = (id: string, name: string, input: Record<string, unknown> = {}, status: ToolCall['status'] = 'done', result = ''): ToolCall => ({ id, name, input, status, result }) as ToolCall
const sh = (command: string, result = '', status: ToolCall['status'] = 'done'): ToolCall => call(command, 'Bash', { command }, status, result)
const tools = (id: string, ...calls: ToolCall[]): WorkItem => ({ kind: 'tools', id, calls })
const line = (parts: Part[]): string => parts.map((p) => (p.danger ? `[${p.text}]` : p.text)).join(' · ')

describe('what only explores', () => {
  it.each([
    'sed -n 380,420p domain/cards.use-cases.ts',
    'cd apps/api && grep -rn "solutionOriginalId" src | head -20',
    'ls domain/*.spec.ts | head -20; grep -ln "x" domain/*.spec.ts',
    'git log --oneline -5 2>&1',
    'git status && git diff --stat',
    'gh pr checks 17 --repo Les-Ignobles/boomium',
    'cat .env.example 2>/dev/null | wc -l',
    'find . -name "*.ts" -not -path "*/node_modules/*"',
    'git branch --show-current',
    'grep -n "solutionOriginalId\\|describe(\\|UpdateCardUseCase" src/a.spec.ts',
    "grep -rn 'a > b' src",
  ])('folds %s', (command) => expect(explores(sh(command))).toBe(true))

  it.each([
    "python3 - <<'PY'\np='a.ts'; open(p,'w').write('x')\nPY",
    "sed -i '' 's/a/b/' x.ts",
    'cat a > b',
    'git add -A && git commit -qm "fix"',
    'git push -q -u origin feat/x',
    'grep -n x a.ts && pnpm test',
    'gh pr create --title "x"',
    'railway variables --help',
    'for i in $(seq 1 60); do gh pr checks 17; sleep 20; done',
    'git branch -D old',
    'find . -name "*.tmp" -delete',
    'node -e "1"',
  ])('keeps %s as an action', (command) => expect(explores(sh(command))).toBe(false))

  it('never folds what failed', () => expect(explores(sh('cat nope', 'No such file', 'error'))).toBe(false))
})

describe('the tests a command ran', () => {
  it('reads vitest, jest, pytest, cargo, xcodebuild and flutter', () => {
    expect(testResult(sh('pnpm exec vitest run', ' Test Files  72 passed (72)\n      Tests  563 passed (563)'))).toEqual({ ok: true, passed: 563 })
    expect(testResult(sh('pnpm test', ' Test Files  1 failed | 211 passed (212)\n      Tests  1 failed | 1516 passed (1517)', 'error'))).toEqual({ ok: false, passed: 1516, failed: 1 })
    expect(testResult(sh('npx jest', 'Tests:       2 failed, 79 passed, 81 total', 'error'))).toEqual({ ok: false, passed: 79, failed: 2 })
    expect(testResult(sh('pytest -q', '===== 41 passed, 1 failed in 2.31s =====', 'error'))).toEqual({ ok: false, passed: 41, failed: 1 })
    expect(testResult(sh('cargo test', 'test result: ok. 12 passed; 0 failed; 0 ignored'))).toEqual({ ok: true, passed: 12 })
    expect(testResult(sh('xcodebuild -scheme App test', 'Executed 30 tests, with 2 failures (0 unexpected)', 'error'))).toEqual({ ok: false, passed: 28, failed: 2 })
    expect(testResult(sh('flutter test', '00:04 +18: All tests passed!'))).toEqual({ ok: true, passed: 18 })
  })

  it('says ✓ or ✗ when it can not count, nothing when sent to the background', () => {
    expect(testResult(sh('go test ./...', 'ok  \texample/pkg\t0.2s'))).toEqual({ ok: true })
    expect(testResult(sh('go test ./...', 'FAIL', 'error'))).toEqual({ ok: false })
    expect(testResult(sh('pnpm test', 'Command running in background with ID: x'))).toBeNull()
    expect(testResult(sh('git status'))).toBeNull()
  })
})

describe('what came out of a command', () => {
  it('says the tests, the PR, the branch pushed; what only looked stays silent', () => {
    expect(outcomeOf(sh('pnpm test', 'Tests  79 passed (79)'))).toEqual({ text: '79 tests ✓', danger: false })
    expect(outcomeOf(sh('pnpm test', 'Tests  2 failed | 77 passed (79)', 'error'))).toEqual({ text: '2 tests en échec', danger: true })
    expect(outcomeOf(sh('gh pr create --repo a/b --title x', 'https://github.com/a/b/pull/17'))?.text).toBe('PR #17')
    expect(outcomeOf(sh('git push -q -u origin feat/ai-image-edit 2>&1 | tail -1', ''))?.text).toBe('→ feat/ai-image-edit')
    expect(outcomeOf(sh('pnpm build', 'vite v7 building…\n✓ built in 3.21s'))?.text).toBe('build en 3.21s')
    expect(outcomeOf(sh('sed -n 1,10p a.ts', 'x'))).toBeNull()
  })

  it("shows a failure's lines from the one that names the error", () => {
    expect(errorLines(sh('node x', '/p/node_modules/sharp/lib/x.js:12\nconst stack = Error();\n^\nError: Input file is missing: /tmp/m.png\n    at Sharp', 'error'))).toEqual(['Error: Input file is missing: /tmp/m.png', '    at Sharp'])
  })

  it("shows a failure's first lines, without « Exit code »", () => {
    expect(errorLines(sh('x', 'Exit code 1\nerror: unknown flag --foo\n\nUsage: railway variable set\n  more\n  more', 'error'))).toEqual(['error: unknown flag --foo', 'Usage: railway variable set', '  more'])
  })
})

describe('the folded line of a turn', () => {
  it('says what came out: the time, the files changed, the tests, the PR', () => {
    const calls = [sh('sed -n 1,5p a.ts'), call('e', 'Edit'), sh('pnpm test', 'Tests  79 passed (79)'), sh('gh pr create --title x', 'https://github.com/a/b/pull/17')]
    expect(line(turnSummary({ calls, files: 2, durationMs: 221_000, live: false }))).toBe("J'ai travaillé 3 min 41 s · 2 fichiers modifiés · 79 tests ✓ · PR #17")
  })

  it('says what failed in the danger ink, the tests by themselves', () => {
    const calls = [sh('railway up', 'Exit code 1\nunauthorized', 'error'), sh('pnpm test', 'Tests  2 failed | 77 passed (79)', 'error')]
    expect(line(turnSummary({ calls, files: 0, durationMs: 12_000, live: false }))).toBe("J'ai travaillé 12 s · [2 tests en échec] · [1 en échec]")
  })

  it('with nothing notable, the time alone; while I work, « Je travaille »', () => {
    expect(line(turnSummary({ calls: [sh('cat a'), sh('ls')], files: 0, durationMs: 4 * 60_000, live: false }))).toBe("J'ai travaillé 4 min")
    expect(line(turnSummary({ calls: [sh('pnpm build', '', 'running')], files: 0, durationMs: 0, live: true }))).toBe('Je travaille')
  })
})

describe('the detail of a turn', () => {
  it('folds the exploring in a row into one line, keeps each action, shows no thought', () => {
    const items: WorkItem[] = [
      { kind: 'thinking', id: 't1', text: 'un', seconds: 3 },
      tools('x', call('r1', 'Read', { file_path: '/p/a.ts' }), sh('grep -n foo a.ts'), sh('pnpm test'), call('r3', 'Read')),
      { kind: 'thinking', id: 't2', text: 'deux', seconds: 4 },
      tools('y', sh('git log -3')),
    ]
    const actions = actionsOf(items)
    expect(actions.map((a) => a.kind)).toEqual(['explore', 'call', 'explore'])
    expect(actions[0].kind === 'explore' && exploreSummary(actions[0].calls)).toBe("J'ai exploré le code · 2 lectures")
    expect(actions[2].kind === 'explore' && actions[2].calls.map((c) => c.id)).toEqual(['r3', 'git log -3'])
  })
})

const at = (n: number): string => new Date(Date.UTC(2026, 11, 4, 13, 0, n)).toISOString()
const said = (uuid: string, n: number, text: string): ChatRecord => ({ type: 'assistant', uuid, timestamp: at(n), message: { content: [{ type: 'text', text }] } })
const ran = (uuid: string, n: number, id: string): ChatRecord[] => [
  { type: 'assistant', uuid, timestamp: at(n), message: { content: [{ type: 'tool_use', id, name: 'Bash', input: { command: `echo ${id}` } }] } },
  { type: 'user', uuid: `${uuid}r`, timestamp: at(n), message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } },
]

describe('a turn in the stream', () => {
  const records: ChatRecord[] = [
    { type: 'user', uuid: 'u', timestamp: at(0), message: { role: 'user', content: 'Mets en prod' } },
    said('a1', 1, 'Je regarde.'),
    ...ran('c1', 2, 'b1'),
    said('a2', 3, 'Clé ajoutée.'),
    ...ran('c2', 4, 'b2'),
    said('a3', 60, 'La PR attend sa CI.'),
  ]

  it('sets each run of work under the words that announced it, in time (Theo, 2026-12-09: « on s’y perd dans l’ordre »)', () => {
    const blocks = blocksOf(chatOf(records), '/p')
    const ids = (b: (typeof blocks)[number]): string[] => (b.kind === 'work' ? b.items.flatMap((x) => (x.kind === 'tools' ? x.calls.map((c) => c.id) : [])) : [])
    expect(blocks.map((b) => (b.kind === 'item' ? b.item.kind : b.kind))).toEqual(['you', 'ai', 'work', 'ai', 'work', 'ai'])
    expect(blocks[2]).toMatchObject({ kind: 'work', durationMs: 60_000, live: false })
    expect([ids(blocks[2]), ids(blocks[4])]).toEqual([['b1'], ['b2']])
  })

  it('begins a turn again where I woke on my own (a background task came back)', () => {
    const woke: ChatRecord = { type: 'user', uuid: 'n', timestamp: at(100), message: { content: '<task-notification><task-id>x</task-id><status>completed</status></task-notification>' } }
    const blocks = blocksOf(chatOf([...records, woke, said('a4', 101, 'CI verte.'), ...ran('c3', 102, 'b3'), said('a5', 103, 'Fusionné.')]), '/p')
    expect(blocks.filter((b) => b.kind === 'work')).toHaveLength(3)
  })

  it('while I work, the run going on is live, the ones before it are not', () => {
    const s = chatOf(records.slice(0, -1))
    s.busy = true
    expect(blocksOf(s, '/p').flatMap((b) => (b.kind === 'work' ? [b.live] : []))).toEqual([false, true])
  })
})

describe('what can go to the background (⌃B)', () => {
  it('is a command or a foreground subagent the turn waits on, never what already runs there or is over', () => {
    expect(backgroundable(call('a', 'Bash', { command: 'xcodebuild test' }, 'running'))).toBe(true)
    expect(backgroundable(call('b', 'Bash', { command: 'pnpm dev', run_in_background: true }, 'running'))).toBe(false)
    expect(backgroundable(call('c', 'Bash', { command: 'ls' }, 'done'))).toBe(false)
    expect(backgroundable(call('d', 'Agent', { description: 'x', run_in_background: false }, 'running'))).toBe(true)
    expect(backgroundable(call('e', 'Agent', { description: 'x' }, 'running'))).toBe(false)
    expect(backgroundable(call('f', 'Read', { file_path: '/a' }, 'running'))).toBe(false)
  })
})
