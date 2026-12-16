import { describe, expect, it } from 'vitest'
import { commandWritten, memoryWrite, todoNoted, chatOf, fromJarvis, lastSentence, newChat, reduceChat, stepsOf, type ChatItem } from './chat.js'
import { keptWake } from './keptAsk.js'

const you = (text: string, uuid = Math.random().toString()) => ({ type: 'user', uuid, message: { role: 'user', content: text } })
const ai = (content: unknown[], parent: string | null = null) => ({ type: 'assistant', uuid: Math.random().toString(), parent_tool_use_id: parent, message: { content } })
const result = (id: string, text: string, isError = false, parent: string | null = null) => ({
  type: 'user',
  uuid: Math.random().toString(),
  parent_tool_use_id: parent,
  message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text }], is_error: isError }] },
})

describe('the chat, from transcript or live records', () => {
  it('shows what was said, and gathers tool calls in a row', () => {
    const s = chatOf([
      you('Read the README'),
      ai([{ type: 'tool_use', id: 'a', name: 'Read', input: { file_path: '/p/README.md' } }]),
      ai([{ type: 'tool_use', id: 'b', name: 'Bash', input: { command: 'ls' } }]),
      result('a', 'contenu'),
      result('b', 'boom', true),
      ai([{ type: 'text', text: 'There.' }]),
    ])
    expect(s.items.map((i) => i.kind)).toEqual(['you', 'tools', 'ai'])
    const tools = s.items[1]
    expect(tools.kind === 'tools' && tools.calls.map((c) => [c.name, c.status, c.result])).toEqual([
      ['Read', 'done', 'contenu'],
      ['Bash', 'error', 'boom'],
    ])
  })

  it("shows what Jarvis wrote to the session on its own as its line, not as the person's (2026-10-17)", () => {
    const s = chatOf([you(fromJarvis('AI demo (attempt 1): play the test plan.')), you('The ticket is ready.\n\nAjoute le tri par famille')])
    expect(s.items.map((i) => i.kind)).toEqual(['note', 'you'])
    expect(s.items[0]).toEqual(expect.objectContaining({ text: 'jarvis:AI demo (attempt 1): play the test plan.' }))
  })

  it('keeps the images you sent, to show them in your message (Theo, 2026-10-19: no preview of the image)', () => {
    // Claude Code adds a line naming the file it kept: the thumbnail says it, the words don't repeat it.
    const r = { type: 'user', uuid: 'img', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }, { type: 'text', text: 'look' }, { type: 'text', text: '[Image: source: /tmp/x/images/1.png, original 2700x372, displayed at 2000x276. Multiply coordinates by 1.35 to map to original image.]' }] } }
    const s = chatOf([r])
    expect(s.items).toEqual([expect.objectContaining({ kind: 'you', text: 'look', images: ['data:image/png;base64,AAAA'] })])
  })

  it('reads back the words cut by images placed in them as one text, each tag where it was written', () => {
    const img = (data: string) => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } })
    const r = { type: 'user', uuid: 'inline', message: { role: 'user', content: [{ type: 'text', text: 'A, voici : [Image 1]' }, img('AAAA'), { type: 'text', text: '\nB, voilà : [Image 2]' }, img('BBBB')] } }
    expect(chatOf([r]).items).toEqual([expect.objectContaining({ kind: 'you', text: 'A, voici : [Image 1]\nB, voilà : [Image 2]', images: ['data:image/png;base64,AAAA', 'data:image/png;base64,BBBB'] })])
  })

  it('gives the same ids when the same transcript is read again: a re-read thread keeps its rows (Theo, 2026-10-19: it blinked)', () => {
    const records = [you('go', 'a'), { type: 'assistant', uuid: 'b', message: { role: 'assistant', content: [{ type: 'text', text: 'ok' }] } }]
    expect(chatOf(records).items.map((i) => i.id)).toEqual(chatOf(records).items.map((i) => i.id))
  })

  describe('a message sent while I work (Theo, 2026-11-12: above the box until read, then in the thread where it was read)', () => {
    // As the SDK streamed it on 2026-11-12 (Claude Code 2.1.287): sent during a command, taken right after its answer.
    const sent = { type: 'user', uuid: 'q1', timestamp: '2026-11-12T10:00:09.000Z', queued: true, message: { role: 'user', content: [{ type: 'text', text: 'Also: tell me BANANA.' }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }] } }
    const live = [
      { type: 'jarvis', event: 'busy' },
      { type: 'command_lifecycle', command_uuid: 'u0', state: 'started' },
      ai([{ type: 'text', text: 'I run them one at a time.' }]),
      ai([{ type: 'tool_use', id: 'one', name: 'Bash', input: { command: 'sleep 6 && echo one' } }]),
      sent,
      { type: 'command_lifecycle', command_uuid: 'q1', state: 'queued' },
      result('one', 'one'),
      { type: 'command_lifecycle', command_uuid: 'q1', state: 'started' },
      ai([{ type: 'tool_use', id: 'two', name: 'Bash', input: { command: 'sleep 6 && echo two' } }]),
      result('two', 'two'),
      ai([{ type: 'text', text: 'Done. BANANA.' }]),
      { type: 'command_lifecycle', command_uuid: 'q1', state: 'completed' },
      { type: 'result', subtype: 'success' },
      { type: 'jarvis', event: 'idle' },
    ]
    const kinds = (s: { items: ChatItem[] }) => s.items.map((i) => i.kind)

    it('waits apart, with its images, while it is not read', () => {
      const s = chatOf(live.slice(0, 7))
      expect(kinds(s)).toEqual(['ai', 'tools'])
      expect(s.waiting).toEqual([expect.objectContaining({ kind: 'you', text: 'Also: tell me BANANA.', images: ['data:image/png;base64,AAAA'], uuid: 'q1' })])
    })

    it('lands in the thread when the session takes it, after what I did before, joined to my turn', () => {
      const s = chatOf(live.slice(0, 8))
      expect(s.waiting).toEqual([])
      expect(kinds(s)).toEqual(['ai', 'tools', 'you'])
      expect(s.items[2]).toEqual(expect.objectContaining({ uuid: 'q1', joined: true }))
      reduceChat(s, live[8])
      expect(kinds(s)).toEqual(['ai', 'tools', 'you', 'tools'])
      for (const r of live.slice(9)) reduceChat(s, r)
      expect(kinds(s)).toEqual(['ai', 'tools', 'you', 'tools', 'ai'])
    })

    it('stacks several in the order sent, each landing on its own signal', () => {
      const s = chatOf([{ type: 'jarvis', event: 'busy' }, { ...sent, uuid: 'a' }, { ...sent, uuid: 'b' }])
      expect(s.waiting.map((w) => w.uuid)).toEqual(['a', 'b'])
      reduceChat(s, { type: 'command_lifecycle', command_uuid: 'a', state: 'started' })
      expect(s.waiting.map((w) => w.uuid)).toEqual(['b'])
      expect(s.items.map((i) => i.kind === 'you' && i.uuid)).toEqual(['a'])
    })

    it('lands at the turn\'s end if no signal came, as the next turn\'s first words', () => {
      const s = chatOf([{ type: 'jarvis', event: 'busy' }, sent, { type: 'result', subtype: 'success' }, { type: 'jarvis', event: 'idle' }])
      expect(s.waiting).toEqual([])
      expect(s.items).toEqual([expect.objectContaining({ kind: 'you', uuid: 'q1' })])
      expect(s.items[0]).not.toHaveProperty('joined')
      // Its signal after that changes nothing.
      reduceChat(s, { type: 'command_lifecycle', command_uuid: 'q1', state: 'started' })
      expect(s.items).toHaveLength(1)
    })

    // The transcript keeps no `user` line for it: an attachment `queued_command`, where it was read.
    const read = {
      type: 'attachment',
      uuid: 'att',
      timestamp: '2026-11-12T10:00:09.000Z',
      attachment: { type: 'queued_command', prompt: sent.message.content, source_uuid: 'q1', commandMode: 'prompt', origin: { kind: 'human' }, humanTurn: true },
    }
    const transcript = [you('Run them', 'u0'), ai([{ type: 'tool_use', id: 'one', name: 'Bash', input: { command: 'sleep 6' } }]), result('one', 'one'), read, ai([{ type: 'text', text: 'Done. BANANA.' }])]

    it('reads back from the transcript at the point it was read, once', () => {
      const s = chatOf(transcript)
      expect(kinds(s)).toEqual(['you', 'tools', 'you', 'ai'])
      expect(s.items[2]).toEqual(expect.objectContaining({ text: 'Also: tell me BANANA.', images: ['data:image/png;base64,AAAA'], uuid: 'q1', joined: true }))
      // Read again with the live record that sent it (a reopening while it worked): never twice.
      const again = chatOf([...transcript, sent])
      expect(kinds(again)).toEqual(['you', 'tools', 'you', 'ai'])
      expect(again.waiting).toEqual([])
    })

    it('opened while it still waits: the transcript has nothing of it yet, the waiting record says it, then its trace lands it', () => {
      const s = chatOf([...transcript.slice(0, 2), { type: 'jarvis', event: 'busy' }, sent])
      expect(s.waiting).toHaveLength(1)
      reduceChat(s, result('one', 'one'))
      reduceChat(s, read)
      expect(s.waiting).toEqual([])
      expect(kinds(s)).toEqual(['you', 'tools', 'you'])
    })

    it('keeps a background agent\'s return read mid-turn as its block\'s, not as your words', () => {
      const s = chatOf([ai([{ type: 'tool_use', id: 'ag', name: 'Agent', input: { description: 'Relecture' } }]), result('ag', 'Async agent launched successfully.'), { type: 'attachment', uuid: 'n', attachment: { type: 'queued_command', prompt: '<task-notification>\n<tool-use-id>ag</tool-use-id>\n<status>completed</status>\n<result>All good.</result>\n</task-notification>' } }])
      expect(kinds(s)).toEqual(['agent', 'agentDone'])
    })
  })

  it("hides what nobody typed, and never shows a record twice", () => {
    const s = chatOf([you('<system-reminder>x</system-reminder>'), you('Load the jarvis:foundation skill and run it on this project.'), { ...you('hello', 'u1'), isMeta: true }, you('salut', 'u2'), you('salut', 'u2')])
    expect(s.items).toEqual([expect.objectContaining({ kind: 'you', text: 'salut' })])
  })

  it('puts a subagent in its own card, with what it did', () => {
    const s = chatOf([
      ai([{ type: 'tool_use', id: 'ag', name: 'Agent', input: { description: 'Relecture', subagent_type: 'general-purpose' } }]),
      ai([{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: '/x' } }], 'ag'),
      result('r1', 'ok', false, 'ag'),
      result('ag', 'Verdict : ok'),
    ])
    expect(s.items).toHaveLength(1)
    const a = s.items[0]
    expect(a.kind).toBe('agent')
    if (a.kind !== 'agent') return
    expect(a.call.status).toBe('done')
    expect(a.call.result).toBe('Verdict : ok')
    expect(a.items.map((i) => i.kind)).toEqual(['tools'])
  })

  it("knows each speaker's model: mine from my messages, a subagent's from its own, a synthetic message none", () => {
    const said = (model: string, parent: string | null = null) => ({ ...ai([{ type: 'text', text: 'ok' }], parent), message: { model, content: [{ type: 'text', text: 'ok' }] } })
    const s = chatOf([
      said('claude-opus-5-5'),
      ai([{ type: 'tool_use', id: 'ag', name: 'Agent', input: { description: 'Relecture', subagent_type: 'reviewer' } }]),
      said('claude-haiku-4-5-20251001', 'ag'),
      said('<synthetic>'),
    ])
    expect(s.model).toBe('claude-opus-5-5')
    expect(s.agents.get('ag')?.model).toBe('claude-haiku-4-5-20251001')
    expect(newChat().model).toBe('')
  })

  it('shows questions, and the task list', () => {
    const s = chatOf([
      ai([{ type: 'tool_use', id: 'q', name: 'mcp__jarvis__ask', input: { questions: [{ header: 'Choix', question: 'On y va ?' }] } }]),
      result('q', 'Oui'),
      ai([{ type: 'tool_use', id: 't', name: 'TodoWrite', input: { todos: [{ content: 'Lire', status: 'completed' }] } }]),
    ])
    expect(s.items.map((i) => i.kind)).toEqual(['question', 'todos'])
  })

  it('says the answer to a question asked back above the card asked again (Theo, 2026-12-16: it was tucked in the card)', () => {
    const s = chatOf([
      ai([{ type: 'tool_use', id: 'q2', name: 'mcp__jarvis__ask', input: { reply: 'iCloud reste chez Apple ; Supabase, chez nous.', questions: [{ header: 'Stockage', question: 'Où garder les données ?' }] } }]),
    ])
    expect(s.items.map((i) => i.kind)).toEqual(['ai', 'question'])
    expect(s.items[0].kind === 'ai' && s.items[0].text).toBe('iCloud reste chez Apple ; Supabase, chez nous.')
  })

  it("shows a kept question's answer on its card when it comes back, never the tool's words (Theo, 2026-10-24: his answer seemed ignored)", () => {
    const asked = (id: string, question: string) => ai([{ type: 'tool_use', id, name: 'mcp__jarvis__ask', input: { wait: false, questions: [{ header: 'Q', question }] } }])
    const s = chatOf([
      asked('q1', 'Do we ship?'),
      result('q1', 'Asked (card k1): the card waits for the person; their answer will wake you.'),
      // Asked before the card's id was in the tool's words: found by its question.
      asked('q2', 'What name?'),
      result('q2', 'Asked: the card waits for the person; their answer will wake you.'),
      asked('q3', 'What colour?'),
      result('q3', 'Asked (card k3): the card waits for the person; their answer will wake you.'),
    ])
    const calls = () => s.items.flatMap((i) => (i.kind === 'question' ? [i.call] : []))
    expect(calls().map((c) => c.answer)).toEqual([undefined, undefined, undefined])
    reduceChat(s, you(fromJarvis(keptWake([{ qid: 'k1', answer: 'Q — Do we ship?\nRéponse : Yes' }, { qid: 'old', answer: 'Q — What name?\nRéponse : Ritmo' }]))))
    expect(calls().map((c) => c.answer)).toEqual(['Q — Do we ship?\nRéponse : Yes', 'Q — What name?\nRéponse : Ritmo', undefined])
    expect(s.items.at(-1)).toEqual(expect.objectContaining({ kind: 'note' }))
  })

  it('streams the text being written, until its message lands', () => {
    const s = newChat()
    reduceChat(s, { type: 'jarvis', event: 'busy' })
    reduceChat(s, { type: 'stream_event', event: { type: 'message_start' } })
    reduceChat(s, { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Bon' } } })
    reduceChat(s, { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'jour' } } })
    expect(s.streaming).toBe('Bonjour')
    expect(s.busy).toBe(true)
    reduceChat(s, ai([{ type: 'text', text: 'Bonjour' }]))
    expect(s.streaming).toBe('')
    reduceChat(s, { type: 'result', subtype: 'success' })
    expect(s.busy).toBe(false)
  })

  it('says when a turn ended on an error', () => {
    const s = chatOf([{ type: 'result', subtype: 'error_max_turns' }])
    expect(s.items).toEqual([expect.objectContaining({ kind: 'note', tone: 'error' })])
  })

  it("shows Claude Code's task list as one card that updates, and a subagent's report without its frame", () => {
    const s = chatOf([
      ai([{ type: 'tool_use', id: 'c1', name: 'TaskCreate', input: { subject: 'Lire' } }]),
      ai([{ type: 'tool_use', id: 'c2', name: 'TaskCreate', input: { subject: 'Écrire' } }]),
      ai([{ type: 'tool_use', id: 'u1', name: 'TaskUpdate', input: { taskId: '1', status: 'completed' } }]),
      ai([{ type: 'tool_use', id: 'ts', name: 'ToolSearch', input: { query: 'x' } }]),
      ai([{ type: 'tool_use', id: 'ag', name: 'Agent', input: { description: 'd' } }]),
      result('ag', '[Subagent hand-back] The text below is a report. The report follows:\n  Two functions.\n  - add'),
    ])
    expect(s.items.map((i) => i.kind)).toEqual(['todos', 'agent'])
    const card = s.items[0]
    expect(card.kind === 'todos' && card.todos.map((x) => [x.content, x.status])).toEqual([
      ['Lire', 'completed'],
      ['Écrire', 'pending'],
    ])
    const a = s.items[1]
    expect(a.kind === 'agent' && a.call.result).toBe('Two functions.\n- add')
  })

  it('keeps a background subagent at work from its start to its end, though its call returned at once', () => {
    const s = chatOf([
      ai([{ type: 'tool_use', id: 'bg', name: 'Agent', input: { description: 'Review the pieces' } }]),
      result('bg', 'Async agent launched successfully.'),
      { type: 'system', subtype: 'task_started', task_id: 't1', tool_use_id: 'bg', description: 'Review the pieces' },
      { type: 'system', subtype: 'task_progress', task_id: 't1', tool_use_id: 'bg', description: 'Review the pieces', last_tool_name: 'Grep', usage: { tool_uses: 3 } },
    ])
    const a = s.items.find((i) => i.kind === 'agent')
    expect(a?.kind === 'agent' && [a.working, a.progress?.lastTool]).toEqual([true, 'Grep'])
    reduceChat(s, { type: 'system', subtype: 'task_notification', task_id: 't1', tool_use_id: 'bg', status: 'completed', summary: 'done' })
    expect(a?.kind === 'agent' && a.working).toBe(false)
  })

  it("drops Claude Code's trailer from a report", async () => {
    const { reportOf } = await import('./chat.js')
    expect(reportOf("Done.\n- calc.js agentId: ae51 (use SendMessage with to: 'ae51', summary: '<5-10 word recap>' to continue this agent)\n<usage>subagent_tokens: 1 tool_uses: 3</usage>")).toBe('Done.\n- calc.js')
  })
})

describe('a remark kept in the memory', () => {
  const dir = '/Users/t/.claude/projects/-Users-t-basta/memory'
  it('says what it is about, from its description', () => {
    expect(memoryWrite({ name: 'Write', input: { file_path: `${dir}/prod-only.md`, content: '---\nname: prod-only\ndescription: "Prod is the only environment"\n---\nbody' } })).toBe('Prod is the only environment')
  })
  it('falls back on its name, keeps its index quiet, and leaves other writes alone', () => {
    expect(memoryWrite({ name: 'Edit', input: { file_path: `${dir}/ask_first.md`, new_string: 'x' } })).toBe('ask first')
    expect(memoryWrite({ name: 'Edit', input: { file_path: `${dir}/MEMORY.md`, new_string: '- [A](a.md)' } })).toBe('')
    expect(memoryWrite({ name: 'Write', input: { file_path: '/repo/docs/memory/notes.md', content: '' } })).toBeNull()
    expect(memoryWrite({ name: 'Write', input: { file_path: '/wt/basta/BAS-4/.jarvis/memory/trap.md', content: 'description: A trap\n' } })).toBe('A trap')
  })
})

describe('a line noted in the « À faire »', () => {
  it('says its text in one line of the thread, not as a tool call', () => {
    const s = chatOf([ai([{ type: 'tool_use', id: 'n', name: 'mcp__jarvis__todo_add', input: { text: ' Vérifier le paywall\n sur iPhone SE ' } }]), ai([{ type: 'tool_use', id: 'l', name: 'mcp__jarvis__todo_list', input: {} }])])
    expect(s.items.map((i) => (i.kind === 'tools' ? `tools:${i.calls.map((c) => c.name).join('+')}` : i.kind === 'noted' ? `noted:${i.text}` : i.kind))).toEqual(['noted:Vérifier le paywall sur iPhone SE', 'tools:mcp__jarvis__todo_list'])
    expect(todoNoted({ name: 'mcp__other__todo_add', input: { text: 'x' } })).toBeNull()
  })
})

describe('the thread in steps', () => {
  const ai = (id: string): ChatItem => ({ kind: 'ai', id, text: id })
  const tools = (id: string): ChatItem => ({ kind: 'tools', id, calls: [] })
  it('what Jarvis says and the work after it make a step; its answer, and you, stay plain', () => {
    const blocks = stepsOf([
      { kind: 'you', id: 'y', text: 'go', images: [] },
      tools('t0'),
      ai('a1'),
      tools('t1'),
      { kind: 'thinking', id: 'th', text: '' },
      ai('a2'),
      tools('t2'),
      ai('answer'),
    ])
    expect(blocks.map((b) => (b.kind === 'step' ? `step:${b.text?.id ?? '-'}:${b.work.map((w) => w.id).join('+')}` : `item:${b.id}`))).toEqual([
      'item:y',
      'step:-:t0',
      'step:a1:t1+th',
      'step:a2:t2',
      'item:answer',
    ])
  })
})

describe('a subagent moved to the background', () => {
  const call = { type: 'assistant', uuid: 'a1', message: { content: [{ type: 'tool_use', id: 'agent1', name: 'Agent', input: { description: 'Relire le code' } }] } }
  const placeholder = { type: 'user', uuid: 'u1', message: { content: [{ type: 'tool_result', tool_use_id: 'agent1', content: 'Async agent launched successfully.' }] } }
  const back = {
    type: 'user',
    uuid: 'u2',
    message: { content: '<task-notification>\n<task-id>t1</task-id>\n<tool-use-id>agent1</tool-use-id>\n<status>completed</status>\n<summary>done</summary>\n<result>Trois remarques, aucune bloquante.</result>\n</task-notification>' },
  }
  it('takes its report from the transcript, and says it came back once', () => {
    const s = chatOf([call, placeholder, back, back])
    const agent = s.items.find((x) => x.kind === 'agent')
    expect(agent?.kind === 'agent' && agent.call.result).toBe('Trois remarques, aucune bloquante.')
    expect(s.items.filter((x) => x.kind === 'agentDone')).toHaveLength(1)
    expect(s.items.some((x) => x.kind === 'you')).toBe(false)
  })
  it('knows when it was sent, when it came back, and what it spent', () => {
    const sent = { ...call, timestamp: '2026-10-23T22:11:15.000Z' }
    const spent = {
      ...back,
      timestamp: '2026-10-23T22:11:48.000Z',
      message: { content: back.message.content.replace('</task-notification>', '<usage><subagent_tokens>30084</subagent_tokens><tool_uses>10</tool_uses><duration_ms>28323</duration_ms></usage>\n</task-notification>') },
    }
    const agent = chatOf([sent, placeholder, spent]).items.find((x) => x.kind === 'agent')
    expect(agent?.kind === 'agent' && [agent.at, agent.endedAt, agent.progress?.tools, agent.progress?.durationMs]).toEqual(['2026-10-23T22:11:15.000Z', Date.parse('2026-10-23T22:11:48.000Z'), 10, 28323])
  })
  it('a subagent waited for in the foreground gets no "back" line', () => {
    const answered = { type: 'user', uuid: 'u3', message: { content: [{ type: 'tool_result', tool_use_id: 'agent1', content: 'Done.' }] } }
    const s = chatOf([call, answered, { type: 'system', subtype: 'task_notification', tool_use_id: 'agent1', status: 'completed' }])
    expect(s.items.filter((x) => x.kind === 'agentDone')).toHaveLength(0)
  })
})

describe('how long a thought took', () => {
  const at = (s: number): string => new Date(Date.UTC(2026, 9, 25, 10, 0, s)).toISOString()
  const stamped = (r: Record<string, unknown>, s: number) => ({ ...r, timestamp: at(s) })

  it('counts from the record before it on a reading of the transcript, each thought from what preceded it', () => {
    const s = chatOf([
      stamped(you('Read the README'), 0),
      stamped(ai([{ type: 'thinking', thinking: 'Looking.' }]), 12),
      stamped(ai([{ type: 'text', text: 'There.' }]), 15),
      stamped(ai([{ type: 'thinking', thinking: 'Again.' }]), 20),
      stamped(ai([{ type: 'tool_use', id: 'a', name: 'Read', input: {} }]), 21),
    ])
    expect(s.items.filter((i) => i.kind === 'thinking').map((i) => i.kind === 'thinking' && i.seconds)).toEqual([12, 5])
  })

  it('skips a redacted thought and keeps the start for its summary; says nothing under a second, or without times', () => {
    const s = chatOf([
      stamped(you('Read the README'), 0),
      stamped(ai([{ type: 'thinking', thinking: '', signature: 'x' }]), 9),
      stamped(ai([{ type: 'thinking', thinking: 'Summary.' }]), 9),
      stamped(ai([{ type: 'tool_use', id: 'a', name: 'Read', input: {} }]), 9),
      stamped(result('a', 'ok'), 10),
      stamped(ai([{ type: 'thinking', thinking: 'Quick.' }]), 10),
      you('And this?'),
      ai([{ type: 'thinking', thinking: 'No time.' }]),
    ])
    const thoughts = s.items.filter((i): i is Extract<ChatItem, { kind: 'thinking' }> => i.kind === 'thinking')
    expect(thoughts.map((i) => i.text)).toEqual(['Summary.', 'Quick.', 'No time.'])
    expect(thoughts.map((i) => i.seconds)).toEqual([9, undefined, undefined])
  })

  it('takes the start the stream gives, live', () => {
    const s = newChat()
    reduceChat(s, stamped(you('Read the README'), 0))
    reduceChat(s, { type: 'stream_event', timestamp: at(2), event: { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } } })
    reduceChat(s, stamped(ai([{ type: 'thinking', thinking: 'Looking.' }]), 9))
    expect(s.items.at(-1)).toMatchObject({ kind: 'thinking', seconds: 7 })
  })

  it("leaves a subagent's thoughts uncounted: its lines interleave with the conversation's", () => {
    const s = chatOf([
      stamped(you('Vas-y'), 0),
      stamped(ai([{ type: 'tool_use', id: 'ag', name: 'Agent', input: { description: 'Relecture' } }]), 1),
      stamped(ai([{ type: 'thinking', thinking: 'Dans l’agent.' }], 'ag'), 30),
    ])
    const agent = s.agents.get('ag')!
    expect(agent.items[0]).toEqual({ kind: 'thinking', id: expect.any(String), text: 'Dans l’agent.' })
  })
})

describe('the thought seen live (Theo, 2026-12-04: « on voit très peu sa réflexion »)', () => {
  const ev = (event: Record<string, unknown>, parent: string | null = null) => ({ type: 'stream_event', parent_tool_use_id: parent, event })
  const delta = (thinking: string, parent: string | null = null) => ev({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking } }, parent)

  it('gathers the thought as it streams, and clears it when its record lands', () => {
    const s = newChat()
    reduceChat(s, you('Pourquoi le coupon ?'))
    reduceChat(s, ev({ type: 'message_start' }))
    reduceChat(s, ev({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } }))
    reduceChat(s, delta('Le bug vient du coupon. '))
    reduceChat(s, delta('Je vérifie le test.'))
    expect(s.thinkingLive).toBe('Le bug vient du coupon. Je vérifie le test.')
    reduceChat(s, ai([{ type: 'thinking', thinking: 'Le bug vient du coupon. Je vérifie le test.' }]))
    expect(s.thinkingLive).toBe('')
    expect(s.items.at(-1)).toMatchObject({ kind: 'thinking', text: 'Le bug vient du coupon. Je vérifie le test.' })
  })

  it('clears it when my words begin, at a new message, and at the turn’s end', () => {
    const s = newChat()
    reduceChat(s, delta('Je cherche.'))
    reduceChat(s, ev({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Voilà' } }))
    expect(s.thinkingLive).toBe('')
    reduceChat(s, delta('Encore.'))
    reduceChat(s, ev({ type: 'message_start' }))
    expect(s.thinkingLive).toBe('')
    reduceChat(s, delta('Encore.'))
    reduceChat(s, { type: 'result', subtype: 'success' })
    expect(s.thinkingLive).toBe('')
    reduceChat(s, delta('Toujours.'))
    reduceChat(s, { type: 'jarvis', event: 'idle' })
    expect(s.thinkingLive).toBe('')
  })

  it("leaves a subagent's thought out, and an empty thought's record clears it too", () => {
    const s = newChat()
    reduceChat(s, delta('Dans l’agent.', 'ag'))
    expect(s.thinkingLive).toBe('')
    reduceChat(s, delta('À moi.'))
    reduceChat(s, ai([{ type: 'thinking', thinking: '', signature: 'x' }]))
    expect(s.thinkingLive).toBe('')
    expect(s.items).toEqual([])
  })

  it("keeps the thinking's start the stream gave", () => {
    const at = (x: number): string => new Date(Date.UTC(2026, 11, 4, 10, 0, x)).toISOString()
    const s = newChat()
    reduceChat(s, { ...you('Vas-y'), timestamp: at(0) })
    reduceChat(s, { ...ev({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } }), timestamp: at(3) })
    reduceChat(s, { ...delta('Je lis.'), timestamp: at(5) })
    reduceChat(s, { ...ai([{ type: 'thinking', thinking: 'Je lis.' }]), timestamp: at(15) })
    expect(s.items.at(-1)).toMatchObject({ kind: 'thinking', seconds: 12 })
  })
})

describe('a thought’s last sentence, for its folded line', () => {
  it('takes the last paragraph’s last sentence, without its stop nor its Markdown', () => {
    expect(lastSentence('Le ticket parle du paiement.\n\nLe bug vient du coupon : il est appliqué deux fois. Je vérifie d’abord le test existant…')).toBe('Je vérifie d’abord le test existant')
    expect(lastSentence('**Checking the coupon**\n\nI read the cart, then **the tests**.\n')).toBe('I read the cart, then the tests')
    expect(lastSentence('Is 1009 prime? Yes!')).toBe('Yes!')
    expect(lastSentence('  ')).toBe('')
  })
})

describe("a turn's facts from git", () => {
  it('keeps them by the message that began the turn, and gives your message its uuid', () => {
    const s = chatOf([
      you('Change la jauge', 'u1'),
      ai([{ type: 'text', text: 'Fait.' }]),
      { type: 'jarvis', event: 'turn', turn: 'u1', at: '2026-10-25T10:00:30Z', head: 'abc123', files: [{ path: 'src/a.ts', additions: 7, deletions: 3 }, { bad: true }] },
    ])
    expect(s.items[0]).toMatchObject({ kind: 'you', uuid: 'u1' })
    expect(s.turns.get('u1')).toEqual({ files: [{ path: 'src/a.ts', additions: 7, deletions: 3 }], head: 'abc123' })
    expect(s.items).toHaveLength(2)
  })
})

describe('a turn cut short', () => {
  const ended = (subtype: string, errors: string[]) => ({ type: 'result', subtype, errors })
  const notes = (items: ChatItem[]) => items.filter((i) => i.kind === 'note').map((i) => (i as { text: string }).text)

  it('says « interrupted » once, never Claude Code’s diagnostic', () => {
    const s = chatOf([you('go'), you('[Request interrupted by user for tool use]'), ended('error_during_execution', ['[ede_diagnostic] result_type=user last_content_type=n/a stop_reason=tool_use'])])
    expect(notes(s.items)).toEqual(['interrupted'])
  })

  it('hides a diagnostic even without the interruption line', () => {
    expect(notes(chatOf([you('go'), ended('error_during_execution', ['[ede_diagnostic] result_type=user'])]).items)).toEqual([])
  })

  it('still says a real error', () => {
    expect(notes(chatOf([you('go'), ended('error_max_turns', ['Reached max turns'])]).items)).toEqual(['Reached max turns'])
  })
})

describe("an MCP server's request answered (elicitation)", () => {
  const elicited = (call: string, action = 'decline') => ({
    type: 'jarvis',
    event: 'elicited',
    uuid: `elicit-${call}`,
    call,
    server: 'supabase',
    label: 'Supabase',
    title: 'Apply migration',
    message: 'Apply it?',
    action,
    content: { name: 'x' },
  })
  const migrate = ai([{ type: 'tool_use', id: 't1', name: 'mcp__supabase__apply_migration', input: {} }])

  it('folds in the thread where it was asked, after the call that asked, live as read back', () => {
    const live = chatOf([you('go'), migrate, elicited('t1'), result('t1', 'Migration was declined'), ai([{ type: 'text', text: 'Declined.' }])])
    expect(live.items.map((i) => i.kind)).toEqual(['you', 'tools', 'elicited', 'ai'])
    expect(live.items[2]).toMatchObject({ kind: 'elicited', id: 'elicit-t1', server: 'supabase', label: 'Supabase', title: 'Apply migration', action: 'decline', answers: [{ label: 'name', value: 'x' }] })
    // Read back, it comes after the transcript: it still goes after its call.
    const read = chatOf([you('go'), migrate, result('t1', 'Migration was declined'), ai([{ type: 'text', text: 'Declined.' }]), elicited('t1')])
    expect(read.items.map((i) => i.kind)).toEqual(['you', 'tools', 'elicited', 'ai'])
  })

  it('counts as work in its step, and never shows twice', () => {
    const s = chatOf([you('go'), migrate, elicited('t1', 'accept'), elicited('t1', 'accept')])
    expect(s.items.filter((i) => i.kind === 'elicited')).toHaveLength(1)
    expect(stepsOf(s.items).at(-1)).toMatchObject({ kind: 'step', work: [{ kind: 'tools' }, { kind: 'elicited' }] })
  })

  it('without its call, at the end', () => {
    expect(chatOf([you('go'), elicited('')]).items.map((i) => i.kind)).toEqual(['you', 'elicited'])
  })
})

describe('what runs in the background', () => {
  it('keeps the commands and watchers, not its subagents nor its own watchers, and forgets them when they end', () => {
    const tasks = [
      { task_id: 'b1', task_type: 'local_bash', description: 'Watch the CI of PR #17' },
      { task_id: 'a1', task_type: 'local_agent', subagent_type: 'general-purpose', description: 'Research' },
      { task_id: 'w1', task_type: 'monitor', description: 'Own watcher', ambient: true },
    ]
    const s = chatOf([{ type: 'system', subtype: 'background_tasks_changed', tasks, timestamp: '2026-12-04T14:00:00Z' }])
    expect(s.background).toEqual([{ id: 'b1', description: 'Watch the CI of PR #17', since: Date.parse('2026-12-04T14:00:00Z') }])
    const later = chatOf([
      { type: 'system', subtype: 'background_tasks_changed', tasks, timestamp: '2026-12-04T14:00:00Z' },
      { type: 'system', subtype: 'background_tasks_changed', tasks, timestamp: '2026-12-04T14:05:00Z' },
      { type: 'system', subtype: 'background_tasks_changed', tasks: [], timestamp: '2026-12-04T14:09:00Z' },
    ])
    expect(later.background).toEqual([])
  })
})

describe('a skill called by its /', () => {
  it('reads back as what the person typed, its arguments after it', () => {
    expect(commandWritten('<command-message>jarvis:memory</command-message>\n<command-name>/jarvis:memory</command-name>\n<command-args>note ceci</command-args>')).toBe('/jarvis:memory note ceci')
    expect(commandWritten('<command-name>/design</command-name>\n<command-args></command-args>')).toBe('/design')
  })

  it('shows in the thread as your message', () => {
    const s = chatOf([you('<command-name>/design</command-name>\n<command-message>design</command-message>\n<command-args>la home</command-args>')])
    expect(s.items.map((x) => (x.kind === 'you' ? x.text : x.kind))).toEqual(['/design la home'])
  })
})
