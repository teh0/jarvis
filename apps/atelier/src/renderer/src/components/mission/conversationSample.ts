import { chatOf, type ChatRecord, type ChatState } from '../../../../shared/chat'
import type { Ask, MissionView, RunRow } from '../../../../shared/entities'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { t, type MessageKey } from '../../../../shared/i18n'
import { REPORTS, TASKS } from './conversationReports'

/**
 * The sample mission's conversation (missionSample.ts), played through the chat's own reducer (shared/chat.ts) from
 * transcript records written here, in the shape a brain's session writes them — so both views of the channel draw
 * what a real session gives them, never a drawing of it. Your request; my reading of the repo; then each agent I send:
 * its call (the run's id, its description, its brief in English) and its report when it hands back — one at a time in
 * the morning, in the background in the afternoon when three tickets move at once. A review fails and the code goes
 * again; a test waits on you; two agents are at work. The runs are the mission's own (`mission.runs`): the
 * conversation and the board tell the same day.
 */
export function sampleConversation(mission: MissionView): { s: ChatState; ask: Ask } {
  const runs = new Map(mission.runs.map((r) => [r.id, r]))
  const runOf = (id: string): RunRow => {
    const r = runs.get(id)
    if (!r) throw new Error(`no sample run ${id}`)
    return r
  }
  const day = new Date()
  const at = (h: number, m: number, s = 0): string => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, s).toISOString()
  let n = 0
  const uuid = (): string => `sample-${++n}`
  const user = (text: string, time: string): ChatRecord => ({ type: 'user', uuid: uuid(), timestamp: time, message: { role: 'user', content: text } })
  const said = (key: MessageKey, time: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), timestamp: time, message: { role: 'assistant', content: [{ type: 'text', text: t(key) }] } })
  const thought = (text: string, time: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), timestamp: time, message: { role: 'assistant', content: [{ type: 'thinking', thinking: text }] } })
  const call = (id: string, name: string, input: Record<string, unknown>, time?: string): ChatRecord => ({ type: 'assistant', uuid: uuid(), ...(time ? { timestamp: time } : {}), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
  const result = (id: string, content: string, time?: string): ChatRecord => ({ type: 'user', uuid: uuid(), ...(time ? { timestamp: time } : {}), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] } })

  const tag = (r: RunRow): string => missionTicketTag(mission, r.ticket)
  const title = (r: RunRow): string => mission.tickets.find((x) => x.id === r.ticket)?.title ?? ''
  const brief = (r: RunRow): string =>
    [
      `You are the ${r.agent} on ticket ${tag(r)} "${title(r)}" of the mission "${mission.title}".`,
      `## Your task\n${TASKS[r.id] ?? r.description}`,
      `## Where\nWork in ${mission.folder}. Read the ticket with ticket_read first: its plan is the contract.`,
      '## Rules\n- Stay inside the ticket: anything else goes in your report under Follow-ups.\n- Prove what you claim: a command and its output, a file and its line.\n- Never push, never merge: I do.',
      '## Hand back\nStart with `Status: done | failed | asks`, then what you did, the proof, the files you touched, what you learned. End with one line for the person, in their language: `For the person: …`.',
    ].join('\n\n')
  // What it handed back: its report, then its line for the person (the catalogue's: screen text).
  const report = (r: RunRow): string => `${REPORTS[r.id] ?? 'Status: done'}\n\nFor the person: ${t(`system.missionSample.talk.summary.${r.id}` as MessageKey)}`
  const minutes = (r: RunRow): number => (r.ended_at ? (Date.parse(r.ended_at) - Date.parse(r.started_at)) / 60_000 : 0)
  const usage = (r: RunRow): string => `<usage>tool_uses: ${Math.round(minutes(r) * 1.5) + 4}\nduration_ms: ${Math.round(minutes(r) * 60_000)}</usage>`

  /** An agent sent in the foreground: its call, then its report when it ends. */
  const sent = (id: string): ChatRecord[] => {
    const r = runOf(id)
    const out = [call(id, 'Agent', { description: r.description, subagent_type: `jarvis:${r.agent}`, prompt: brief(r) }, r.started_at)]
    if (r.ended_at) out.push(result(id, `${report(r)}\n${usage(r)}`, r.ended_at))
    return out
  }
  /** An agent sent in the background: its call, answered at once by its launch. */
  const launched = (id: string): ChatRecord[] => {
    const r = runOf(id)
    return [
      call(id, 'Agent', { description: r.description, subagent_type: `jarvis:${r.agent}`, prompt: brief(r), run_in_background: true }, r.started_at),
      result(id, `Async agent launched successfully.\nagentId: ${id}-agent (use SendMessage with to: '${id}-agent' to continue this agent)`, r.started_at),
    ]
  }
  /** A background agent back: Claude Code's notification, its report in it. */
  const back = (id: string): ChatRecord => {
    const r = runOf(id)
    return user(`<task-notification>\n<task-id>${id}-task</task-id>\n<tool-use-id>${id}</tool-use-id>\n<status>completed</status>\n<result>${report(r)}</result>\n${usage(r)}\n</task-notification>`, r.ended_at ?? r.started_at)
  }
  /** A background agent at work: where it is, as the SDK says it. */
  const working = (id: string, now: string, tools: number): ChatRecord => ({ type: 'system', uuid: uuid(), subtype: 'task_progress', tool_use_id: id, task_id: `${id}-task`, summary: now, usage: { tool_uses: tools, duration_ms: 0 } })

  const file = (p: string): string => `${mission.folder}/${p}`
  const question: Ask['questions'][number] = {
    header: '',
    question: t('system.missionSample.talk.question'),
    lead: t('system.missionSample.talk.questionLead'),
    options: [
      { label: t('system.missionSample.talk.ok'), why: t('system.missionSample.talk.okWhy'), recommended: true },
      { label: t('system.missionSample.talk.ko'), why: t('system.missionSample.talk.koWhy') },
    ],
  }
  const records: ChatRecord[] = [
    user(t('system.missionSample.talk.you'), at(9, 38)),
    thought(t('system.missionSample.talk.thinking'), at(9, 39)),
    call('g1', 'Grep', { pattern: 'plan:get' }),
    call('c1', 'Read', { file_path: file('apps/atelier/src/main/planUsage.ts') }),
    call('c2', 'Read', { file_path: file('apps/atelier/src/preload/index.ts') }),
    call('c3', 'Read', { file_path: file('apps/atelier/src/renderer/src/components/shell/userBar.tsx') }),
    result('g1', "apps/atelier/src/main/planUsage.ts:88: ipcMain.handle('plan:get', …)"),
    result('c1', '1\timport …'),
    result('c2', '1\timport …'),
    result('c3', '1\timport …'),
    said('system.missionSample.talk.go', at(9, 52)),
    ...sent('r8'),
    ...sent('r5'),
    ...sent('r4'),
    said('system.missionSample.talk.retry', at(10, 55, 30)),
    ...sent('r9'),
    ...sent('r10'),
    ...sent('r11'),
    said('system.missionSample.talk.shipped', at(11, 12)),
    said('system.missionSample.talk.next', at(12, 18)),
    ...sent('r3'),
    ...sent('r12'),
    ...sent('r13'),
    ...sent('r2'),
    call('q1', 'mcp__atelier__ask', { questions: [question] }, at(13, 21, 30)),
    said('system.missionSample.talk.parallel', at(13, 22)),
    ...launched('r7'),
    ...launched('r14'),
    back('r14'),
    ...launched('r1'),
    working('r1', t('system.missionSample.run1now'), 14),
    back('r7'),
    ...launched('r6'),
    working('r6', t('system.missionSample.talk.now6'), 5),
    { type: 'jarvis', uuid: uuid(), event: 'busy' },
  ]
  return { s: chatOf(records), ask: { qid: 'sample-test', session: '', questions: [question] } }
}
