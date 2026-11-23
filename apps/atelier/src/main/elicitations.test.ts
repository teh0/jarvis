import { describe, expect, it, vi } from 'vitest'
import { elicitations } from './elicitations'

const where = { key: 'appwin:discussion', session: 's1', site: '' }
const confirm = { serverName: 'supabase', message: 'Apply this migration?\n\n```sql\ndrop table users;\n```', title: 'Apply migration', displayName: 'Supabase' }
const form = {
  serverName: 'acme',
  message: 'Name the project',
  mode: 'form' as const,
  requestedSchema: { type: 'object', properties: { name: { type: 'string' }, size: { type: 'integer' } }, required: ['name'] },
}

describe("an MCP server's request (elicitation), waiting on the person", () => {
  it('waits as a card until the person answers, then the server gets that answer', async () => {
    const changed = vi.fn()
    const e = elicitations(changed)
    const out = e.ask(where, confirm, new AbortController().signal)
    const [card] = e.list()
    expect(card).toMatchObject({ key: where.key, session: 's1', server: 'supabase', label: 'Supabase', mode: 'form', title: 'Apply migration', message: confirm.message, fields: [] })
    expect(changed).toHaveBeenCalledTimes(1)
    expect(e.answer(card.id, 'accept')).toBe(true)
    await expect(out).resolves.toEqual({ action: 'accept' })
    expect(e.list()).toEqual([])
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('declines on « Refuser »; an answer to a card already gone does nothing', async () => {
    const e = elicitations()
    const out = e.ask(where, confirm, new AbortController().signal)
    const id = e.list()[0].id
    e.answer(id, 'decline')
    await expect(out).resolves.toEqual({ action: 'decline' })
    expect(e.answer(id, 'accept')).toBe(false)
  })

  it("sends a form's values in their types, and refuses an accept with a required field empty", async () => {
    const e = elicitations()
    const out = e.ask(where, form, new AbortController().signal)
    const id = e.list()[0].id
    expect(e.answer(id, 'accept', { name: '', size: '2' })).toBe(false)
    expect(e.list()).toHaveLength(1)
    expect(e.answer(id, 'accept', { name: 'appwin', size: '2' })).toBe(true)
    await expect(out).resolves.toEqual({ action: 'accept', content: { name: 'appwin', size: 2 } })
  })

  it('never accepts a form it could not draw: only a refusal goes', async () => {
    const e = elicitations()
    const out = e.ask(where, { ...form, requestedSchema: { type: 'object', properties: { tags: { type: 'array' } } } }, new AbortController().signal)
    const card = e.list()[0]
    expect(card.fields).toBeNull()
    expect(e.answer(card.id, 'accept')).toBe(false)
    e.answer(card.id, 'decline')
    await expect(out).resolves.toEqual({ action: 'decline' })
  })

  it('leaves the screen when the request is aborted, nothing sent', async () => {
    const changed = vi.fn()
    const e = elicitations(changed)
    const ctl = new AbortController()
    const out = e.ask(where, confirm, ctl.signal)
    const id = e.list()[0].id
    ctl.abort()
    await expect(out).resolves.toEqual({ action: 'cancel' })
    expect(e.list()).toEqual([])
    expect(changed).toHaveBeenCalledTimes(2)
    expect(e.answer(id, 'accept')).toBe(false)
  })

  it('a URL request: its link on the card, accepted when the server says it is done', async () => {
    const e = elicitations()
    const out = e.ask(where, { serverName: 'acme', message: 'Sign in', mode: 'url', url: 'https://acme.io/auth', elicitationId: 'el-1' }, new AbortController().signal)
    expect(e.list()[0]).toMatchObject({ mode: 'url', url: 'https://acme.io/auth' })
    e.completed('acme', 'el-2')
    expect(e.list()).toHaveLength(1)
    e.completed('acme', 'el-1')
    await expect(out).resolves.toEqual({ action: 'accept' })
    expect(e.list()).toEqual([])
  })

  it("a conversation stopped or closed: its requests end, the others stay", async () => {
    const e = elicitations()
    const mine = e.ask(where, confirm, new AbortController().signal)
    void e.ask({ ...where, key: 'other' }, confirm, new AbortController().signal)
    e.dropOf(where.key)
    await expect(mine).resolves.toEqual({ action: 'cancel' })
    expect(e.list().map((x) => x.key)).toEqual(['other'])
  })
})
