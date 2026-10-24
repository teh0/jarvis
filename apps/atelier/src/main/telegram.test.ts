import { describe, expect, it, vi } from 'vitest'
import { createBridge, TelegramError, type BridgeStore, type Conversation, type Topic } from './telegram'
import type { ChatRecord } from '../shared/chat'
import { MASK } from '../shared/redact'

/** Telegram, faked: every call kept, the updates handed out as queued. No network. */
function fakeTelegram() {
  const calls: { method: string; params: Record<string, unknown> }[] = []
  const updates: unknown[][] = []
  let thread = 100
  let message = 0
  const fail: Record<string, TelegramError[]> = {}
  const api = () => async (method: string, params: Record<string, unknown> = {}) => {
    calls.push({ method, params })
    const f = fail[method]?.shift()
    if (f) throw f
    if (method === 'getMe') return { username: 'jarvis_test_bot' }
    if (method === 'getUpdates') return updates.shift() ?? []
    if (method === 'createForumTopic') return { message_thread_id: ++thread }
    if (method === 'sendMessage') return { message_id: ++message }
    return true
  }
  const sent = (): { thread: unknown; text: string; parse_mode: unknown }[] =>
    calls.filter((c) => c.method === 'sendMessage').map((c) => ({ thread: c.params.message_thread_id, text: String(c.params.text), parse_mode: c.params.parse_mode }))
  return { calls, updates, api, sent, fail }
}

function memoryStore(): BridgeStore & { data: Map<string, string>; list: Topic[] } {
  const data = new Map<string, string>()
  let list: Topic[] = []
  return {
    data,
    get list() {
      return list
    },
    get: (k) => data.get(k) ?? '',
    set: (k, v) => void data.set(k, v),
    topics: () => list,
    saveTopic: (t) => void (list = [...list.filter((x) => x.key !== t.key), t]),
    dropTopic: (k) => void (list = list.filter((x) => x.key !== k)),
    clearTopics: () => void (list = []),
  }
}

const cipher = {
  available: () => true,
  encrypt: (plain: string) => Buffer.from(`enc:${[...plain].reverse().join('')}`),
  decrypt: (b: Buffer) => [...b.toString().slice(4)].reverse().join(''),
}

const TOKEN = '123456789:AAHfakefakefakefakefakefake'
const GROUP = -1001
const OWNER = 7

const mission = (key: string, title: string, over: Partial<Conversation> = {}): Conversation => ({
  key,
  session: `${key}-session`,
  project: '/basta',
  projectName: 'Basta',
  title,
  mission: { number: 1, status: 'running' },
  live: true,
  ...over,
})

const message = (id: number, text: string, over: Record<string, unknown> = {}) => ({
  update_id: id,
  message: { message_id: id * 10, text, from: { id: OWNER }, chat: { id: GROUP, type: 'supergroup', title: 'Jarvis', is_forum: true }, ...over },
})

/** A bridge on the fakes, switched on with a token; `pair` binds the group. */
async function setup(opts: { conversations?: Conversation[]; mask?: string[]; pair?: boolean } = {}) {
  const tg = fakeTelegram()
  const store = memoryStore()
  const conversations = opts.conversations ?? [mission('m1', 'Paiement'), mission('m2', 'Onboarding')]
  const send = vi.fn((_key: string, _text: string): boolean => true)
  const bridge = createBridge({
    api: tg.api,
    store,
    cipher,
    conversations: () => conversations,
    send: (k, text) => send(k, text),
    mask: () => opts.mask ?? [],
    sleep: async () => undefined,
    spacingMs: 0,
  })
  expect(await bridge.setToken(TOKEN)).toEqual({ ok: true, reason: '' })
  if (opts.pair !== false) {
    tg.updates.push([message(1, `/start ${bridge.status().code}`)])
    await bridge.pollOnce()
    await vi.waitFor(() => expect(bridge.queued()).toBe(0))
    tg.calls.length = 0
  }
  return { tg, store, bridge, send, conversations }
}

const flushed = async (bridge: { queued: () => number; drain: () => Promise<void> }): Promise<void> => {
  await vi.waitFor(() => expect(bridge.queued()).toBe(0))
  await bridge.drain()
}

describe('the Telegram bridge', () => {
  it('keeps the token encrypted and never shows it back', async () => {
    const { store, bridge } = await setup({ pair: false })
    expect(store.get('telegram.token')).not.toContain(TOKEN)
    expect(JSON.stringify(bridge.status())).not.toContain(TOKEN)
    expect(bridge.status()).toMatchObject({ hasToken: true, bot: 'jarvis_test_bot', on: true, paired: false })
    expect(bridge.status().code).toMatch(/^[A-Z2-9]{8}$/)
  })

  it('binds the first group that sends the code, and hears no other chat nor person', async () => {
    const { tg, bridge, send } = await setup({ pair: false })
    const code = bridge.status().code
    tg.updates.push([
      message(1, '/start WRONGCODE'),
      message(2, `/start ${code}`, { chat: { id: -2002, type: 'private' }, from: { id: 99 } }),
    ])
    await bridge.pollOnce()
    expect(bridge.status().paired).toBe(false)
    tg.updates.push([message(3, `/start ${code.toLowerCase()}`)])
    await bridge.pollOnce()
    expect(bridge.status()).toMatchObject({ paired: true, group: 'Jarvis', forum: true, code: '' })

    // The code was one-time; another group, or someone else in this one, is not heard.
    await bridge.tick()
    await flushed(bridge)
    const m1 = tg.calls.find((c) => c.method === 'createForumTopic' && String(c.params.name).includes('Paiement'))
    expect(m1).toBeTruthy()
    tg.calls.length = 0
    tg.updates.push([
      message(4, `/start ${code}`, { chat: { id: -3003, type: 'supergroup', is_forum: true } }),
      message(5, 'coucou', { chat: { id: -3003, type: 'supergroup', is_forum: true }, is_topic_message: true, message_thread_id: 101 }),
      message(6, 'je ne suis pas Theo', { from: { id: 8 }, is_topic_message: true, message_thread_id: 101 }),
    ])
    await bridge.pollOnce()
    expect(send).not.toHaveBeenCalled()
    expect(tg.calls.filter((c) => c.method !== 'getUpdates')).toEqual([])

    // « Délier »: forgotten, a new code shown.
    bridge.unlink()
    expect(bridge.status()).toMatchObject({ paired: false })
    expect(bridge.status().code).not.toBe(code)
  })

  it("sends a topic's message to its own session, and marks it seen", async () => {
    const { tg, store, bridge, send } = await setup()
    await bridge.tick()
    const m2 = store.topics().find((x) => x.key === 'm2') as Topic
    expect(m2.name).toBe('Basta · Onboarding')
    tg.updates.push([message(7, 'Et le bouton retour ?', { is_topic_message: true, message_thread_id: m2.thread })])
    await bridge.pollOnce()
    expect(send).toHaveBeenCalledWith('m2', 'Et le bouton retour ?')
    expect(tg.calls.find((c) => c.method === 'setMessageReaction')?.params).toMatchObject({ chat_id: GROUP, message_id: 70, reaction: [{ type: 'emoji', emoji: '👀' }] })
  })

  it("sends the turn's last words as HTML, with one line for the work, never the tools", async () => {
    const { tg, bridge } = await setup()
    const records: ChatRecord[] = [
      { type: 'assistant', message: { content: [{ type: 'text', text: 'Je regarde.' }, { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'pnpm test' } }] } },
      { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
      { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a1', name: 'Agent', input: { description: 'review' } }] } },
      { type: 'assistant', parent_tool_use_id: 'a1', message: { content: [{ type: 'text', text: 'bavardage du sous-agent' }] } },
      { type: 'result', subtype: 'success', result: 'C’est **fait** :\n\n```sh\npnpm test < /dev/null\n```' },
    ]
    for (const r of records) bridge.onRecord('m1', r)
    await flushed(bridge)
    const out = tg.sent()
    expect(out).toHaveLength(1)
    expect(out[0].parse_mode).toBe('HTML')
    expect(out[0].text).toBe('<i>✓ 1 commande · 1 agent</i>\n\nC’est <b>fait</b> :\n\n<pre><code class="language-sh">pnpm test &lt; /dev/null</code></pre>')
    expect(out[0].text).not.toContain('bavardage')
    expect(out[0].text).not.toContain('Je regarde')
  })

  it('mirrors what was typed on the Mac, never what came from the phone', async () => {
    const { tg, store, bridge, send } = await setup()
    await bridge.tick()
    const m1 = store.topics().find((x) => x.key === 'm1') as Topic
    // The chat shows the phone's message as it shows any (chat.send records it): not sent back.
    send.mockImplementation((key, text) => {
      bridge.onRecord(key, { type: 'user', uuid: 'u1', message: { role: 'user', content: [{ type: 'text', text }] } })
      return true
    })
    tg.updates.push([message(8, 'Depuis le téléphone', { is_topic_message: true, message_thread_id: m1.thread })])
    await bridge.pollOnce()
    bridge.onRecord('m1', { type: 'user', uuid: 'u2', message: { role: 'user', content: [{ type: 'text', text: 'Depuis le Mac' }] } })
    await flushed(bridge)
    const texts = tg.sent().map((x) => x.text)
    expect(texts.join('\n')).not.toContain('Depuis le téléphone')
    expect(texts).toContain('<b>Toi (sur le Mac) :</b> Depuis le Mac')
  })

  it("masks the project's secrets in everything that leaves", async () => {
    const secret = 'sk_live_abcdef123456'
    const { tg, bridge } = await setup({ mask: [secret], conversations: [mission('m1', `Clé ${secret}`)] })
    bridge.onRecord('m1', { type: 'result', subtype: 'success', result: `La clé est ${secret}.` })
    bridge.toMac('m1-session', `ranger ${secret}`)
    await flushed(bridge)
    const all = JSON.stringify(tg.calls)
    expect(all).not.toContain(secret)
    expect(all).toContain(MASK)
    expect(tg.sent().at(-1)?.text).toContain('<b>À faire sur le Mac :</b> ranger')
  })

  it('keeps its place in the updates across a restart', async () => {
    const { tg, store, bridge } = await setup()
    tg.updates.push([message(41, 'a'), message(42, 'b')])
    await bridge.pollOnce()
    expect(store.get('telegram.offset')).toBe('43')
    const again = createBridge({ api: tg.api, store, cipher, conversations: () => [], send: () => true, mask: () => [], sleep: async () => undefined, spacingMs: 0 })
    tg.calls.length = 0
    await again.pollOnce()
    expect(tg.calls[0]).toMatchObject({ method: 'getUpdates', params: { offset: 43 } })
  })

  it('waits when Telegram asks, and falls back to plain text when it misreads the HTML', async () => {
    const { tg, bridge } = await setup()
    await bridge.tick()
    await flushed(bridge)
    tg.calls.length = 0
    tg.fail.sendMessage = [new TelegramError(429, 'Too Many Requests', 3), new TelegramError(400, "Bad Request: can't parse entities")]
    bridge.onRecord('m1', { type: 'result', subtype: 'success', result: 'a **b** c' })
    await flushed(bridge)
    const out = tg.sent()
    expect(out).toHaveLength(3)
    expect(out[2]).toMatchObject({ text: 'a b c', parse_mode: undefined })
  })

  it('survives the network dropping: it waits, then sends once it is back', async () => {
    const { tg, bridge } = await setup()
    await bridge.tick()
    await flushed(bridge)
    tg.calls.length = 0
    tg.fail.sendMessage = [new TelegramError(0, 'network'), new TelegramError(0, 'network')]
    tg.fail.getUpdates = [new TelegramError(0, 'network')]
    await expect(bridge.pollOnce()).rejects.toThrow()
    bridge.onRecord('m1', { type: 'result', subtype: 'success', result: 'revenu' })
    await flushed(bridge)
    expect(tg.sent().map((x) => x.text)).toEqual(['revenu', 'revenu', 'revenu'])
    expect(bridge.status().error).toBe('')
  })

  it('closes the topic of a mission done, and lists the others in General', async () => {
    const conversations = [mission('m1', 'Paiement'), mission('m2', 'Onboarding')]
    const { tg, store, bridge } = await setup({ conversations })
    await bridge.tick()
    await flushed(bridge)
    conversations[0].mission = { number: 1, status: 'done' }
    await bridge.tick()
    await flushed(bridge)
    expect(tg.calls.find((c) => c.method === 'closeForumTopic')?.params.message_thread_id).toBe(store.topics().find((x) => x.key === 'm1')?.thread)
    // The list was posted, then edited in place.
    const edit = tg.calls.filter((c) => c.method === 'editMessageText').at(-1)
    expect(String(edit?.params.text)).toContain('Basta · Onboarding — en cours')
    expect(String(edit?.params.text)).not.toContain('Paiement')
  })
})
