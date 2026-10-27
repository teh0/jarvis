import { chatOf, type ChatState } from '../../../../shared/chat'
import type { Ask } from '../../../../shared/entities'
import { formatReply } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'

/**
 * A conversation for the System page, played through the chat's own reducer (shared/chat.ts) from transcript records
 * written here: what a real session writes, in the same shape — so the page shows the pieces as the window draws
 * them, never a drawing of them. `working`: a turn under way after a first one closed; `asking`: a question waiting
 * (`ask`, three choices); `round`: two questions in one card, the first already answered; `answered`: the same question
 * once answered, folded in the stream; `variants`: every shape a question takes (several answers, a field, a link, a
 * catalogue of technologies, a round of four); `reading`: a long reply read at rest — headings, lists, code, a quote, a table,
 * a closing proposal — after a run that changed a file.
 */
export function sampleConversation(): {
  working: ChatState
  asking: ChatState
  answered: ChatState
  reading: ChatState
  ask: Ask
  round: Ask
  variants: Record<'multi' | 'field' | 'link' | 'rich' | 'series', Ask>
  since: number
  cwd: string
} {
  const cwd = '/Users/theo/worktrees/basta/jauge-ia'
  const day = new Date()
  const at = (h: number, m: number, s = 0): string => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, s).toISOString()
  let n = 0
  const uuid = (): string => `apercu-${++n}`
  const user = (text: string, time: string): Record<string, unknown> => ({ type: 'user', uuid: uuid(), timestamp: time, message: { role: 'user', content: text } })
  const said = (text: string, time: string): Record<string, unknown> => ({ type: 'assistant', uuid: uuid(), timestamp: time, message: { role: 'assistant', content: [{ type: 'text', text }] } })
  // Stamped like the transcript: the thought lasts from the record before it to its own time (shared/chat.ts).
  const thought = (text: string, time?: string): Record<string, unknown> => ({ type: 'assistant', uuid: uuid(), ...(time ? { timestamp: time } : {}), message: { role: 'assistant', content: [{ type: 'thinking', thinking: text }] } })
  const call = (id: string, name: string, input: Record<string, unknown>): Record<string, unknown> => ({ type: 'assistant', uuid: uuid(), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
  const result = (id: string, content: string, failed = false): Record<string, unknown> => ({ type: 'user', uuid: uuid(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error: failed }] } })
  const file = (p: string): string => `${cwd}/${p}`
  const edit = `const WELL = 28
-const LABEL = true
+const LABEL = false
+const AMBER_UNDER = 20
+const RED_UNDER = 5`
  const first: Record<string, unknown>[] = [
    user(t('system.sample.you'), at(14, 2)),
    thought(t('system.sample.thinking'), at(14, 2, 6)),
    call('r1', 'Read', { file_path: file('apps/atelier/src/renderer/src/Desktop.tsx') }),
    call('r2', 'Read', { file_path: file('apps/atelier/src/renderer/src/components/bureau/window.tsx') }),
    call('g1', 'Grep', { pattern: 'plan()' }),
    call('r3', 'Read', { file_path: file('apps/atelier/src/preload/index.ts') }),
    call('g2', 'Grep', { pattern: 'weekly_all' }),
    call('r4', 'Read', { file_path: file('apps/atelier/src/renderer/src/TaskbarPlayer.tsx') }),
    result('r1', '1\timport …'),
    result('r2', '1\timport …'),
    result('g1', 'apps/atelier/src/preload/index.ts:88: plan: (): Promise<Plan> => …'),
    result('r3', '1\timport …'),
    result('g2', 'apps/atelier/src/shared/plan.ts:12: weekly_all'),
    result('r4', '1\timport …'),
    said(t('system.sample.prose'), at(14, 2, 40)),
    call('e1', 'Edit', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx'), old_string: edit.split('\n').filter((l) => !l.startsWith('+')).map((l) => l.replace(/^-/, '')).join('\n'), new_string: edit.split('\n').filter((l) => !l.startsWith('-')).map((l) => l.replace(/^\+/, '')).join('\n') }),
    result('e1', 'ok'),
    call('w1', 'Write', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.test.tsx'), content: Array.from({ length: 58 }, (_, k) => `// ${k}`).join('\n') }),
    result('w1', 'ok'),
    call('b1', 'Bash', { command: 'pnpm test -- aiGauge', description: 'Lance les tests de la jauge' }),
    result('b1', ' ✓ aiGauge.test.tsx > se remplit depuis la gauche\n ✓ aiGauge.test.tsx > ambre sous 20 %\n ✗ aiGauge.test.tsx > la carte au survol dit le forfait\n   AssertionError: expected "Aucun quota connu" to contain "semaine"\n\n Test Files  1 failed (1)\n      Tests  1 failed · 2 passed (3)\nExit code 1', true),
    said(t('system.sample.proseAfter'), at(14, 8, 40)),
  ]
  const second: Record<string, unknown>[] = [
    user(t('system.sample.youAgain'), at(14, 9)),
    call('a1', 'Agent', { description: t('system.sample.agent'), subagent_type: 'investigator', prompt: '…' }),
    { type: 'system', uuid: uuid(), subtype: 'task_progress', tool_use_id: 'a1', task_id: 't1', summary: t('system.sample.agentNow'), usage: { tool_uses: 6, duration_ms: 83_000 } },
    call('e2', 'Edit', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx'), old_string: 'Aucun quota connu', new_string: 'Aucun quota connu cette semaine' }),
    result('e2', 'ok'),
    call('b2', 'Bash', { command: 'pnpm test -- aiGauge', description: 'Relance les tests de la jauge' }),
    { type: 'jarvis', uuid: uuid(), event: 'busy' },
  ]
  const working = chatOf([...first, ...second])
  // The same conversation, its last turn done, a question waiting on you: three choices, the one I'd take marked, why I ask.
  const question: Ask['questions'][number] = {
    header: '',
    question: t('system.sample.question'),
    lead: t('system.sample.questionLead'),
    context: t('system.sample.questionContext'),
    options: [
      { label: t('system.sample.optionA'), why: t('system.sample.optionAWhy'), recommended: true },
      { label: t('system.sample.optionB'), why: t('system.sample.optionBWhy') },
      { label: t('system.sample.optionC'), why: t('system.sample.optionCWhy') },
    ],
  }
  const askCall = call('q1', 'mcp__atelier__ask', { questions: [question] })
  const asking = chatOf([...first, user(t('system.sample.youAgain'), at(14, 9)), askCall])
  const ask: Ask = { qid: 'apercu', session: '', questions: [question] }
  // Two questions in one round: the first answered, the second — several answers go — open.
  const round: Ask = {
    qid: 'apercu-round',
    session: '',
    questions: [
      question,
      {
        header: '',
        question: t('system.sample.question2'),
        lead: t('system.sample.question2Lead'),
        multiSelect: true,
        options: [
          { label: t('system.sample.option2A'), why: t('system.sample.option2AWhy'), recommended: true },
          { label: t('system.sample.option2B'), why: t('system.sample.option2BWhy'), recommended: true },
          { label: t('system.sample.option2C'), why: t('system.sample.option2CWhy') },
        ],
      },
    ],
  }
  // Each shape a question takes, for its window and its card.
  type Q = Ask['questions'][number]
  const several = round.questions[1]
  const field: Q = {
    header: '',
    question: t('system.sample.fieldQuestion'),
    lead: t('system.sample.fieldLead'),
    input: { kind: 'text', placeholder: t('system.sample.fieldPlaceholder') },
    options: [
      { label: t('system.sample.fieldA'), why: t('system.sample.fieldAWhy'), recommended: true },
      { label: t('system.sample.fieldB'), why: t('system.sample.fieldBWhy') },
    ],
  }
  const link: Q = {
    header: '',
    question: t('system.sample.linkQuestion'),
    lead: t('system.sample.linkLead'),
    input: { kind: 'link', placeholder: t('system.sample.linkPlaceholder') },
    options: [{ label: t('system.sample.linkNone'), why: t('system.sample.linkNoneWhy') }],
  }
  const lib = t('system.sample.groupLibraries')
  const low = t('system.sample.groupLow')
  const services = t('system.sample.groupServices')
  const rich: Q = {
    header: '',
    question: t('system.sample.richQuestion'),
    lead: t('system.sample.richLead'),
    context: t('system.sample.richContext'),
    options: [
      { label: t('system.sample.richChart'), why: t('system.sample.richChartWhy'), cost: t('system.sample.richChartCost'), stacks: ['Chart.js'], group: lib, recommended: true },
      { label: t('system.sample.richEcharts'), why: t('system.sample.richEchartsWhy'), cost: t('system.sample.richEchartsCost'), stacks: ['Apache ECharts'], group: lib },
      { label: t('system.sample.richPlotly'), why: t('system.sample.richPlotlyWhy'), stacks: ['Plotly'], group: lib },
      { label: t('system.sample.richObservable'), why: t('system.sample.richObservableWhy'), stacks: ['Observable'], group: lib },
      { label: t('system.sample.richD3'), why: t('system.sample.richD3Why'), cost: t('system.sample.richD3Cost'), stacks: ['D3'], group: low },
      { label: t('system.sample.richCanvas'), why: t('system.sample.richCanvasWhy'), stacks: ['Canvas'], group: low },
      { label: t('system.sample.richVega'), why: t('system.sample.richVegaWhy'), stacks: ['Vega'], group: low },
      { label: t('system.sample.richGrafana'), why: t('system.sample.richGrafanaWhy'), stacks: ['Grafana'], group: services },
    ],
  }
  const variants = {
    multi: { qid: 'apercu-multi', session: '', questions: [several] },
    field: { qid: 'apercu-field', session: '', questions: [field] },
    link: { qid: 'apercu-link', session: '', questions: [link] },
    rich: { qid: 'apercu-rich', session: '', questions: [rich] },
    series: { qid: 'apercu-series', session: '', questions: [question, several, field, link] },
  }
  // The question answered: its card folded in the stream, the turn gone on.
  const answered = chatOf([
    ...first,
    user(t('system.sample.youAgain'), at(14, 9)),
    askCall,
    result('q1', formatReply([question], [t('system.sample.optionA')])),
    said(t('system.sample.proseAnswered'), at(14, 12)),
  ])
  // A long reply, read at rest: the turn opened at 14:20, read two files, changed one, and answered at 14:23:09.
  const reading = chatOf([
    ...first,
    user(t('system.sample.youLong'), at(14, 20)),
    call('r5', 'Read', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx') }),
    call('r6', 'Read', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.test.tsx') }),
    call('g3', 'Grep', { pattern: 'plan()' }),
    result('r5', '1\timport …'),
    result('r6', '1\timport …'),
    result('g3', 'apps/atelier/src/renderer/src/Desktop.tsx:212: plan()'),
    call('e3', 'Edit', { file_path: file('apps/atelier/src/renderer/src/components/bureau/aiGauge.tsx'), old_string: 'Aucun quota connu', new_string: 'Aucun forfait connu cette semaine' }),
    result('e3', 'ok'),
    said(t('system.sample.proseLong'), at(14, 23, 9)),
    user(t('system.sample.youRich'), at(14, 30)),
    said(t('system.sample.proseRich'), at(14, 30, 40)),
  ])
  return { working, asking, answered, reading, ask, round, variants, since: Date.now() - 83_000, cwd }
}
