import { describe, expect, it } from 'vitest'
import { answersOf, callOf, contentOf, fieldsOf, labelOf, partsOf, siteOf, sqlEffects } from './elicitation'

describe('what the server says, read', () => {
  it('keeps a fenced block as code, in its language', () => {
    expect(partsOf('Apply this migration?\n\n```sql\ndrop table users;\n```\nThis cannot be undone.')).toEqual([
      { kind: 'text', text: 'Apply this migration?' },
      { kind: 'code', text: 'drop table users;', lang: 'sql' },
      { kind: 'text', text: 'This cannot be undone.' },
    ])
  })

  it('reads bare SQL as code, up to the next blank line', () => {
    expect(partsOf('You are about to run:\nDROP TABLE users;\nALTER TABLE x ADD y int;\n\nProceed?')).toEqual([
      { kind: 'text', text: 'You are about to run:' },
      { kind: 'code', text: 'DROP TABLE users;\nALTER TABLE x ADD y int;', lang: 'sql' },
      { kind: 'text', text: 'Proceed?' },
    ])
  })

  it('leaves plain words as they are, never read as Markdown', () => {
    expect(partsOf('Delete *all* rows in _users_?')).toEqual([{ kind: 'text', text: 'Delete *all* rows in _users_?' }])
    expect(partsOf('')).toEqual([])
  })
})

describe("an MCP server's request (elicitation): the fields of its form", () => {
  it('reads a flat schema: text, number, integer, boolean, choices, what is required, the defaults', () => {
    const fields = fieldsOf({
      type: 'object',
      properties: {
        name: { type: 'string', title: 'Nom', description: 'Le nom du projet' },
        size: { type: 'integer', default: 3 },
        ratio: { type: 'number' },
        public: { type: 'boolean', title: 'Public', default: false },
        region: { type: 'string', enum: ['eu', 'us'], enumNames: ['Europe', 'États-Unis'], default: 'eu' },
        plan: { type: 'string', oneOf: [{ const: 'free', title: 'Gratuit' }, { const: 'pro', title: 'Pro' }] },
      },
      required: ['name', 'region'],
    })
    expect(fields).toEqual([
      { name: 'name', label: 'Nom', description: 'Le nom du projet', kind: 'text', required: true },
      { name: 'size', label: 'size', description: '', kind: 'integer', required: false, default: 3 },
      { name: 'ratio', label: 'ratio', description: '', kind: 'number', required: false },
      { name: 'public', label: 'Public', description: '', kind: 'boolean', required: false, default: false },
      { name: 'region', label: 'region', description: '', kind: 'choice', required: true, default: 'eu', choices: [{ value: 'eu', label: 'Europe' }, { value: 'us', label: 'États-Unis' }] },
      { name: 'plan', label: 'plan', description: '', kind: 'choice', required: false, choices: [{ value: 'free', label: 'Gratuit' }, { value: 'pro', label: 'Pro' }] },
    ])
  })

  it('has no field for a plain confirmation: no schema, or one without properties', () => {
    expect(fieldsOf(undefined)).toEqual([])
    expect(fieldsOf({ type: 'object', properties: {} })).toEqual([])
  })

  it('says a schema it cannot draw: a nested object, a list, a type it does not know', () => {
    expect(fieldsOf({ type: 'object', properties: { a: { type: 'object', properties: {} } } })).toBeNull()
    expect(fieldsOf({ type: 'object', properties: { a: { type: 'array', items: { type: 'string' } } } })).toBeNull()
    expect(fieldsOf({ type: 'object', properties: { a: {} } })).toBeNull()
    expect(fieldsOf({ type: 'array' })).toBeNull()
  })
})

describe('what an accepted form sends back', () => {
  const fields = fieldsOf({
    type: 'object',
    properties: { name: { type: 'string' }, size: { type: 'integer' }, ratio: { type: 'number' }, public: { type: 'boolean' }, region: { type: 'string', enum: ['eu', 'us'] } },
    required: ['name', 'region'],
  })!

  it('sends each value in its type, leaving out the optional ones left empty', () => {
    expect(contentOf(fields, { name: 'appwin', size: '4', ratio: '0.5', public: true, region: 'us' })).toEqual({ content: { name: 'appwin', size: 4, ratio: 0.5, public: true, region: 'us' } })
    expect(contentOf(fields, { name: 'appwin', size: '', region: 'eu' })).toEqual({ content: { name: 'appwin', region: 'eu' } })
  })

  it('names the fields still missing or wrong, and sends nothing then', () => {
    expect(contentOf(fields, { name: ' ', region: '' })).toEqual({ missing: ['name', 'region'] })
    expect(contentOf(fields, { name: 'x', region: 'eu', size: '2.5' })).toEqual({ missing: ['size'] })
    expect(contentOf(fields, { name: 'x', region: 'mars' })).toEqual({ missing: ['region'] })
  })
})

describe('what was sent, as the person read it', () => {
  it('names each value by its field, a choice by its words', () => {
    const fields = fieldsOf({ type: 'object', properties: { region: { type: 'string', title: 'Région', enum: ['eu'], enumNames: ['Europe'] }, seed: { type: 'boolean' } } })
    expect(answersOf(fields, { region: 'eu', seed: true, extra: 3 })).toEqual([
      { label: 'Région', value: 'Europe' },
      { label: 'seed', value: true },
      { label: 'extra', value: 3 },
    ])
  })
})

describe('who asks', () => {
  it('names the server by its display name, else the catalogue’s, else its own', () => {
    expect(labelOf('supabase', 'Supabase DB')).toBe('Supabase DB')
    expect(labelOf('supabase')).toBe('Supabase')
    expect(labelOf('my-tool')).toBe('my-tool')
  })

  it("reads a remote server's site, for its icon: never a local one", () => {
    expect(siteOf('https://mcp.supabase.com/mcp?project_ref=abc')).toBe('https://supabase.com')
    expect(siteOf('https://api.example.dev/v1/mcp')).toBe('https://example.dev')
    expect(siteOf('https://tools.acme.io/mcp')).toBe('https://tools.acme.io')
    expect(siteOf('http://localhost:3000/mcp')).toBe('')
    expect(siteOf('')).toBe('')
  })
})

describe('the statement a request asks to confirm', () => {
  it('is read from the call that asks: its tool, its query', () => {
    expect(callOf('mcp__supabase__execute_sql', { query: ' delete from t; ' })).toEqual({ tool: 'execute_sql', code: 'delete from t;', lang: 'sql' })
    expect(callOf('mcp__supabase__apply_migration', { name: 'x', query: 'drop table a' })?.tool).toBe('apply_migration')
    expect(callOf('mcp__supabase__list_tables', { schemas: ['public'] })).toBeNull()
  })

  it('says what a real cleanup deletes: the table, which rows', () => {
    const sql =
      "delete from auth.users u where u.id in ('3f023c46-d458-48d1-b3e0-407c57078af5') and u.is_anonymous and not exists (select 1 from user_profiles p where p.uuid=u.id) returning u.id;"
    const [e] = sqlEffects(sql)
    expect(e).toMatchObject({ kind: 'delete', target: 'auth.users' })
    expect(e.kind === 'delete' && e.where.startsWith("u.id in ('3f023c46")).toBe(true)
  })

  it('tells every row from some, and what is dropped or emptied', () => {
    expect(
      sqlEffects(`-- clean
        DROP TABLE IF EXISTS public.old_logs CASCADE;
        truncate table events, "Sessions";
        alter table profiles drop column legacy_id, add column x int;
        drop materialized view if exists stats;
        update profiles set premium = false;
        delete from carts where created_at < now() - interval '30 days';
        create table kept (id int);
        select * from kept`),
    ).toEqual([
      { kind: 'dropTable', target: 'public.old_logs' },
      { kind: 'truncate', target: 'events' },
      { kind: 'truncate', target: 'Sessions' },
      { kind: 'dropColumn', target: 'profiles', column: 'legacy_id' },
      { kind: 'dropOther', what: 'materialized view', target: 'stats' },
      { kind: 'update', target: 'profiles', where: '' },
      { kind: 'delete', target: 'carts', where: "created_at < now() - interval '30 days'" },
    ])
  })
})
