import { catalogueOf } from './mcp.js'

/**
 * An MCP server asking the person something in the middle of its tool (MCP elicitation): Supabase's confirmation
 * before a destructive SQL statement, a form, a page to open. Claude Code hands it to the chat's process
 * (`onElicitation`, main/chat.ts); without an answer from the screen it was declined, silently (2026-11-23: « Migration
 * was declined », nothing shown). The conversation shows it as a card and waits (question/elicitations.tsx).
 */

/** A field of a request's form, drawn from its flat JSON schema. */
export type ElicitField = {
  name: string
  /** its `title`, else its name */
  label: string
  description: string
  kind: 'text' | 'number' | 'integer' | 'boolean' | 'choice'
  required: boolean
  default?: string | number | boolean
  choices?: { value: string; label: string }[]
}

/** A request waiting on the person, as the screen gets it. */
export type Elicitation = {
  id: number
  /** the chat it came through, and its Claude session */
  key: string
  session: string
  /** the server's name in the MCP config, and the name it is shown by */
  server: string
  label: string
  /** a remote server's site (`https://supabase.com`), for its icon when the catalogue has none; '' otherwise */
  site: string
  mode: 'form' | 'url'
  title: string
  description: string
  /** what the server says, as it said it */
  message: string
  /** the page to open, in URL mode */
  url: string
  /** its form's fields ([] for a plain confirmation); null when its schema is too complex to draw */
  fields: ElicitField[] | null
  /** the call that asks, when it carries code: the statement to confirm (`callOf`) */
  call?: ElicitCall | null
  created_at: string
}

/** What the person answered: the server's `ElicitResult`. */
export type ElicitAction = 'accept' | 'decline' | 'cancel'
export type ElicitContent = Record<string, string | number | boolean>

/** A form's values as the screen holds them: what was typed, a switch, a choice. */
export type ElicitValues = Record<string, string | number | boolean | undefined>

type Json = Record<string, unknown>
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown): string => (typeof x === 'string' ? x : '')

/** One property, as a field; null when it isn't one a card draws (an object, a list, an unknown type). */
function fieldOf(name: string, p: unknown, required: boolean): ElicitField | null {
  if (!isObject(p)) return null
  const base = { name, label: str(p.title) || name, description: str(p.description), required }
  const choice = (choices: { value: string; label: string }[]): ElicitField => ({
    ...base,
    kind: 'choice',
    ...(typeof p.default === 'string' ? { default: p.default } : {}),
    choices,
  })
  if (Array.isArray(p.enum)) {
    const names = Array.isArray(p.enumNames) ? p.enumNames : []
    return choice(p.enum.map((v, i) => ({ value: String(v), label: str(names[i]) || String(v) })))
  }
  if (Array.isArray(p.oneOf) && p.oneOf.every((o) => isObject(o) && 'const' in o))
    return choice((p.oneOf as Json[]).map((o) => ({ value: String(o.const), label: str(o.title) || String(o.const) })))
  const kind = p.type === 'string' ? 'text' : p.type === 'number' || p.type === 'integer' || p.type === 'boolean' ? p.type : null
  if (!kind) return null
  const fits = kind === 'text' ? typeof p.default === 'string' : kind === 'boolean' ? typeof p.default === 'boolean' : typeof p.default === 'number'
  return { ...base, kind, ...(fits ? { default: p.default as string | number | boolean } : {}) }
}

/**
 * A request's form, from its `requestedSchema`: a field per flat property (the MCP spec keeps forms flat — text,
 * number, boolean, a choice). [] for none (a plain confirmation); null for one a card can't draw.
 */
export function fieldsOf(schema: unknown): ElicitField[] | null {
  if (schema === undefined || schema === null) return []
  if (!isObject(schema) || (schema.type !== undefined && schema.type !== 'object')) return null
  const props = isObject(schema.properties) ? schema.properties : {}
  const required = new Set(Array.isArray(schema.required) ? schema.required.map(String) : [])
  const fields = Object.entries(props).map(([name, p]) => fieldOf(name, p, required.has(name)))
  return fields.every((f) => f !== null) ? (fields as ElicitField[]) : null
}

/**
 * What an accepted form sends: each value in its type, the optional ones left empty out; or the fields still missing
 * or wrong, and nothing sent.
 */
export function contentOf(fields: ElicitField[], values: ElicitValues): { content: ElicitContent } | { missing: string[] } {
  const content: ElicitContent = {}
  const missing: string[] = []
  for (const f of fields) {
    const v = values[f.name] ?? f.default
    if (f.kind === 'boolean') {
      if (typeof v === 'boolean') content[f.name] = v
      else if (f.required) missing.push(f.name)
      continue
    }
    const text = v === undefined ? '' : String(v).trim()
    if (!text) {
      if (f.required) missing.push(f.name)
      continue
    }
    if (f.kind === 'number' || f.kind === 'integer') {
      const n = Number(text)
      if (!Number.isFinite(n) || (f.kind === 'integer' && !Number.isInteger(n))) missing.push(f.name)
      else content[f.name] = n
    } else if (f.kind === 'choice' && !f.choices?.some((c) => c.value === text)) missing.push(f.name)
    else content[f.name] = text
  }
  return missing.length ? { missing } : { content }
}

/** What an accepted form sent, as the person read it: each field's label, a choice by its words. */
export type ElicitAnswer = { label: string; value: string | number | boolean }
export function answersOf(fields: ElicitField[] | null, content: Record<string, unknown>): ElicitAnswer[] {
  return Object.entries(content).map(([name, v]) => {
    const f = fields?.find((x) => x.name === name)
    const value = typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : JSON.stringify(v)
    return { label: f?.label ?? name, value: f?.choices?.find((c) => c.value === v)?.label ?? value }
  })
}

/** The name a server is shown by: the one it gives, else the catalogue's (`supabase` → Supabase), else its own. */
export const labelOf = (server: string, displayName?: string): string => displayName?.trim() || catalogueOf(server)?.name || server

/**
 * A remote server's site, for its icon: its address's origin, the `mcp.`/`api.` of its host left out (the brand's
 * site carries the icon, its endpoint rarely). '' for a local server or no address.
 */
export function siteOf(url: string): string {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return ''
    if (['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) return ''
    const host = u.hostname.split('.').length > 2 ? u.hostname.replace(/^(?:mcp|api)\./, '') : u.hostname
    return `${u.protocol}//${host}`
  } catch {
    return ''
  }
}

/** A piece of what a server says: its words, or code (a fenced block, or SQL written bare). */
export type MessagePart = { kind: 'text'; text: string } | { kind: 'code'; text: string; lang: string }

/** A line that starts a SQL statement: what a database server asks to confirm. */
const SQL_LINE =
  /^\s*(?:select\b.*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b|(?:create|alter|drop)\s+(?:or\s+replace\s+)?(?:table|index|view|materialized|schema|function|trigger|policy|type|extension|sequence|role|database|unique)\b|truncate\s+\S|grant\s+\S|revoke\s+\S|with\s+\w+\s+as\b|begin\s*;|commit\s*;)/i
const FENCE = /^\s*```\s*([\w-]*)\s*$/
const FENCE_END = /^\s*```\s*$/

/**
 * What a server says, in parts: its words as they are (another's text, never read as Markdown), and its code — a fenced
 * block, or a run of lines from one that starts a SQL statement to the next blank line —, to read in mono.
 */
export function partsOf(message: string): MessagePart[] {
  const parts: MessagePart[] = []
  const words: string[] = []
  const say = (): void => {
    const text = words.splice(0).join('\n').trim()
    if (text) parts.push({ kind: 'text', text })
  }
  const lines = message.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const fence = FENCE.exec(lines[i])
    if (fence) {
      say()
      const code: string[] = []
      for (i++; i < lines.length && !FENCE_END.test(lines[i]); i++) code.push(lines[i])
      parts.push({ kind: 'code', text: code.join('\n'), lang: fence[1].toLowerCase() })
    } else if (SQL_LINE.test(lines[i])) {
      say()
      const code: string[] = []
      for (; i < lines.length && lines[i].trim(); i++) code.push(lines[i])
      parts.push({ kind: 'code', text: code.join('\n'), lang: 'sql' })
    } else words.push(lines[i])
  }
  say()
  return parts
}

/**
 * The call a request comes from, as the card shows it (Theo, 2026-12-09: « je ne sais pas ce que ça va faire »): a
 * server's confirmation says « destructive SQL » but not which, the statement being in the call that asks. Its tool,
 * and its code — what a database tool runs (`query`, `sql`, `statement`) —; null when it carries none.
 */
export type ElicitCall = { tool: string; code: string; lang: 'sql' }

export function callOf(name: string, input: unknown): ElicitCall | null {
  if (!isObject(input)) return null
  const code = [input.query, input.sql, input.statement].find((x): x is string => typeof x === 'string' && x.trim() !== '')
  return code ? { tool: name.replace(/^mcp__.+?__/, ''), code: code.trim(), lang: 'sql' } : null
}

/** What a statement does that can't be undone: its kind, on what, and which rows when it says so ('' for all). */
export type SqlEffect =
  | { kind: 'dropTable' | 'truncate'; target: string }
  | { kind: 'dropOther'; what: Droppable; target: string }
  | { kind: 'dropColumn'; target: string; column: string }
  | { kind: 'delete' | 'update'; target: string; where: string }

const NAME = String.raw`((?:"[^"]+"|[\w$]+)(?:\.(?:"[^"]+"|[\w$]+))?)`
const IF_EXISTS = String.raw`(?:if\s+exists\s+)?`
const DROPPABLE = ['materialized view', 'view', 'function', 'schema', 'index', 'policy', 'trigger', 'type', 'sequence', 'extension', 'role', 'database'] as const
/** What else a statement drops, by its SQL word. */
export type Droppable = (typeof DROPPABLE)[number]

/** A clause shown in one line: spaces folded, cut long. */
const clause = (s: string): string => {
  const one = s.replace(/\s+/g, ' ').trim()
  return one.length > 120 ? `${one.slice(0, 119)}…` : one
}
const unquote = (s: string): string => s.replace(/"/g, '')

/**
 * What a SQL text deletes or changes, statement by statement: dropped tables and objects, emptied tables, dropped
 * columns, deleted and updated rows — with their `where`, '' meaning every row. What only adds or reads says nothing.
 */
export function sqlEffects(sql: string): SqlEffect[] {
  const bare = sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ')
  const out: SqlEffect[] = []
  for (const st of bare.split(';').map((s) => s.trim()).filter(Boolean)) {
    let m: RegExpExecArray | null
    if ((m = new RegExp(String.raw`^drop\s+table\s+${IF_EXISTS}([\s\S]+?)(?:\s+(?:cascade|restrict))?$`, 'i').exec(st)))
      for (const t of m[1].split(',')) out.push({ kind: 'dropTable', target: unquote(t.trim()) })
    else if ((m = new RegExp(String.raw`^drop\s+(${DROPPABLE.join('|').replace(/ /g, String.raw`\s+`)})\s+${IF_EXISTS}${NAME}`, 'i').exec(st)))
      out.push({ kind: 'dropOther', what: m[1].toLowerCase().replace(/\s+/g, ' ') as Droppable, target: unquote(m[2]) })
    else if ((m = new RegExp(String.raw`^truncate\s+(?:table\s+)?(?:only\s+)?([\s\S]+?)(?:\s+(?:restart|continue|cascade|restrict)[\s\S]*)?$`, 'i').exec(st)))
      for (const t of m[1].split(',')) out.push({ kind: 'truncate', target: unquote(t.trim()) })
    else if ((m = new RegExp(String.raw`^alter\s+table\s+${IF_EXISTS}(?:only\s+)?${NAME}\s+([\s\S]+)$`, 'i').exec(st))) {
      for (const c of m[2].matchAll(/drop\s+(?:column\s+)?(?!constraint\b)(?:if\s+exists\s+)?("[^"]+"|[\w$]+)/gi))
        out.push({ kind: 'dropColumn', target: unquote(m[1]), column: unquote(c[1]) })
    } else if ((m = new RegExp(String.raw`^(?:with\s[\s\S]+?\)\s*)?delete\s+from\s+(?:only\s+)?${NAME}([\s\S]*)$`, 'i').exec(st)))
      out.push({ kind: 'delete', target: unquote(m[1]), where: clause(/\bwhere\b([\s\S]*?)(?:\breturning\b[\s\S]*)?$/i.exec(m[2])?.[1] ?? '') })
    else if ((m = new RegExp(String.raw`^(?:with\s[\s\S]+?\)\s*)?update\s+(?:only\s+)?${NAME}\s[\s\S]*?\bset\b([\s\S]*)$`, 'i').exec(st)))
      out.push({ kind: 'update', target: unquote(m[1]), where: clause(/\bwhere\b([\s\S]*?)(?:\breturning\b[\s\S]*)?$/i.exec(m[2])?.[1] ?? '') })
  }
  return out
}
