// Every block a conversation draws, on one day's records: the kit page's sample (kitConversation.tsx).
import { chatOf, type ChatRecord, type ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { withFiles } from './attachments'

/** Where the sample's project lies: its paths are shown relative to it. */
export const KIT_CWD = '/Users/theo/Sites/scannoo'

/**
 * The public PRs the sample's cards read live from GitHub (`gh pr view`, reading only): one merged, one open, one
 * draft, one closed — what they say on GitHub today, never written here.
 */
export const KIT_PRS = ['https://github.com/vitejs/vite/pull/19000', 'https://github.com/cli/cli/pull/15095', 'https://github.com/cli/cli/pull/14927', 'https://github.com/cli/cli/pull/11000']

/** A small picture drawn here, for the image you send: a few cells of the app's grey, as a screenshot would hold. */
function picture(): string {
  try {
    const c = document.createElement('canvas')
    c.width = 240
    c.height = 150
    const g = c.getContext('2d')
    if (!g) return ''
    const ink = getComputedStyle(document.documentElement)
    g.fillStyle = ink.getPropertyValue('--bg-surface-high') || 'grey'
    g.fillRect(0, 0, 240, 150)
    g.fillStyle = ink.getPropertyValue('--text-muted') || 'white'
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) if ((x * 7 + y * 3) % 5 < 2) g.fillRect(16 + x * 26, 18 + y * 24, 20, 18)
    return c.toDataURL('image/png').split(',')[1] ?? ''
  } catch {
    return ''
  }
}

/**
 * The sample, played through the chat's own reducer (shared/chat.ts) from records in the shape a session writes them:
 * your words with a quote, an image and two files; a thought; my answer with its headings, list, code, table, quote and
 * callout; a burst of reads, searches and commands with what they produced (a commit, four PRs, two tickets, a page);
 * an edit; a failed command; a task list; a memory kept; two agents, one back, one failed; an interruption, an error;
 * the turn's files by git's count; a command still running.
 */
export function kitConversation(): ChatState {
  const day = new Date()
  const at = (h: number, m: number): string => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).toISOString()
  let n = 0
  const uuid = (): string => `kit-${++n}`
  const file = (p: string): string => `${KIT_CWD}/${p}`
  const said = (text: string, time: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), timestamp: time, message: { role: 'assistant', content: [{ type: 'text', text }] } })
  const call = (id: string, name: string, input: Record<string, unknown>, time?: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), ...(time ? { timestamp: time } : {}), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
  const result = (id: string, content: string, error = false): ChatRecord => ({ type: 'user', uuid: uuid(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, ...(error ? { is_error: true } : {}) }] } })
  const done = (id: string, name: string, input: Record<string, unknown>, out: string, time?: string): ChatRecord[] => [call(id, name, input, time), result(id, out)]
  const pr = (k: number, url: string): ChatRecord[] => done(`pr${k}`, 'Bash', { command: `gh pr create --title "${t('kit.chat.prTitle')}" --base main` }, `${url}\n`)
  const image = picture()
  const you = {
    type: 'user',
    uuid: 'kit-you',
    timestamp: at(10, 2),
    message: {
      role: 'user',
      content: [
        { type: 'text', text: withFiles(`> ${t('kit.chat.quoted')}\n\n${t('kit.chat.you')}`, [file('docs/maquette-paiement.pdf'), file('src/payments/notes.md')]) },
        ...(image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: image } }] : []),
      ],
    },
  }
  const records: ChatRecord[] = [
    you,
    { type: 'assistant', uuid: uuid(), timestamp: at(10, 2), message: { role: 'assistant', content: [{ type: 'thinking', thinking: t('kit.chat.thought') }] } },
    said(t('kit.chat.prose'), at(10, 3)),
    ...done('r1', 'Read', { file_path: file('src/payments/checkout.ts') }, 'export function checkout() {}', at(10, 3)),
    ...done('r2', 'Read', { file_path: file('src/payments/cart.ts') }, 'export const cart = []'),
    ...done('g1', 'Grep', { pattern: 'applyDiscount' }, 'src/payments/checkout.ts:12'),
    ...done('b1', 'Bash', { command: 'pnpm test', description: 'Run the tests' }, ' ✓ checkout.test.ts (12)\n ✓ cart.test.ts (4)\n\n Test Files  2 passed (2)\n      Tests  16 passed (16)'),
    ...done('e1', 'Edit', { file_path: file('src/payments/checkout.ts'), old_string: 'const total = price\nreturn total', new_string: 'const total = applyDiscount(price, code)\nif (total < 0) throw new Error("negative")\nreturn total' }, 'ok'),
    ...done('c1', 'Bash', { command: `git commit -am "${t('kit.chat.commit')}"` }, `[refacto/domain 79cc0a3] ${t('kit.chat.commit')}\n 3 files changed, 42 insertions(+), 7 deletions(-)`),
    ...KIT_PRS.flatMap((url, k) => pr(k, url)),
    ...done('t2', 'mcp__jarvis__mission_ticket', { position: 2, title: t('kit.chat.ticket2'), type: 'feature' }, 'ok'),
    ...done('t3', 'mcp__jarvis__mission_ticket', { position: 3, title: t('kit.chat.ticket3'), type: 'feature' }, 'ok'),
    ...done('p1', 'mcp__jarvis__preview', { url: 'https://vite.dev/guide/', title: t('kit.chat.page') }, 'ok'),
    call('f1', 'Bash', { command: 'pnpm build' }),
    result('f1', 'src/payments/checkout.ts:14:9 - error TS2304: Cannot find name \'code\'.\n\nFound 1 error.', true),
    ...done('todo', 'TodoWrite', { todos: [{ content: t('kit.chat.todo1'), status: 'completed' }, { content: t('kit.chat.todo2'), status: 'in_progress', activeForm: t('kit.chat.todo2Doing') }, { content: t('kit.chat.todo3'), status: 'pending' }] }, 'ok'),
    ...done('m1', 'Write', { file_path: file('.jarvis/memory/paiement.md'), content: `---\ndescription: ${t('kit.chat.memory')}\n---\n` }, 'ok'),
    call('a1', 'Agent', { description: t('kit.chat.agentTask'), subagent_type: 'jarvis:reviewer', prompt: 'Review the payments refactor.' }, at(10, 9)),
    result('a1', `Status: done\n\nFor the person: ${t('kit.chat.agentSaid')}\n<usage>tool_uses: 14\nduration_ms: 252000</usage>`),
    call('a2', 'Agent', { description: t('kit.chat.agentFailedTask'), subagent_type: 'jarvis:demo', prompt: 'Play the payment.' }, at(10, 14)),
    result('a2', 'Status: failed\n\nFor the person: the simulator did not start.\n<usage>tool_uses: 3\nduration_ms: 41000</usage>', true),
    { type: 'user', uuid: uuid(), timestamp: at(10, 16), message: { role: 'user', content: '[Request interrupted by user]' } },
    { type: 'jarvis', event: 'error', text: t('kit.chat.error'), timestamp: at(10, 16) },
    said(t('kit.chat.closing'), at(10, 17)),
    { type: 'jarvis', event: 'turn', turn: 'kit-you', head: 'abc1234', files: [{ path: 'src/payments/checkout.ts', additions: 31, deletions: 6 }, { path: 'src/payments/cart.ts', additions: 4, deletions: 1 }, { path: 'src/payments/checkout.test.ts', additions: 58, deletions: 0 }, { path: 'docs/paiement.md', additions: 12, deletions: 3 }, { path: 'package.json', additions: 1, deletions: 1 }, { path: 'public/logo.svg', additions: 0, deletions: 9 }] },
    call('run', 'Bash', { command: 'pnpm dev --port 5173', description: 'Start the app' }, at(10, 18)),
  ]
  return chatOf(records)
}
