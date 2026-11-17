import { isDeepStrictEqual } from 'node:util'
import { isMap, isScalar, isSeq, parse, parseDocument, stringify, type Pair, type YAMLMap } from 'yaml'
import type { FigmaEntry } from '../shared/designFigma.js'
import { t } from '../shared/i18n/index.js'

/**
 * The project's Figma links, written in its foundation (`.jarvis/jarvis.yaml`, `figma:` — docs/design/canvas.md « A
 * design in Figma »): the one list of them, which the person edits from Settings › Project › Figma too. Pure, on the
 * file's text: an entry is added or taken out by its lines only, so the rest of the file — its comments, its order,
 * its quoting — stays byte for byte; then the result is read again and refused unless every other key reads the same
 * and `figma:` is exactly what was asked. Main writes it (main/figmaLinks.ts), never commits it.
 */

const scalar = (v: string): string => (/[\n\r]/.test(v) ? JSON.stringify(v) : stringify(v, { lineWidth: 0 }).trimEnd())

/** An entry as written: `name`, `url`, and `note` only when there is one (the session asks it when absent). */
const plainEntry = (e: FigmaEntry): Record<string, string> => ({
  name: e.name.trim(),
  url: e.url.trim(),
  ...(e.note.trim() ? { note: e.note.trim() } : {}),
})

const entryLines = (e: FigmaEntry, indent: string): string[] =>
  Object.entries(plainEntry(e)).map(([k, v], i) => `${indent}${i === 0 ? '- ' : '  '}${k}: ${scalar(v)}`)

const lineStart = (text: string, at: number): number => text.lastIndexOf('\n', at - 1) + 1
/** Just after the line holding `at`: its newline included, or the end of the text. */
const afterLine = (text: string, at: number): number => {
  const nl = text.indexOf('\n', Math.max(0, at))
  return nl === -1 ? text.length : nl + 1
}

const figmaOf = (data: unknown): unknown[] => {
  const v = (data as Record<string, unknown> | null)?.['figma']
  return Array.isArray(v) ? v : []
}
const urlOf = (v: unknown): string => (typeof v === 'object' && v && typeof (v as { url?: unknown }).url === 'string' ? (v as { url: string }).url.trim() : '')

type Found = { doc: ReturnType<typeof parseDocument>; pair: Pair | undefined }

function read(text: string): Found {
  const doc = parseDocument(text)
  if (doc.errors.length > 0) throw new Error(t('main.figmaLinks.unreadable', { error: doc.errors[0].message }))
  if (doc.contents !== null && !isMap(doc.contents)) throw new Error(t('main.figmaLinks.notAMap'))
  const pair = (doc.contents as YAMLMap | null)?.items.find((p) => isScalar(p.key) && p.key.value === 'figma')
  return { doc, pair }
}

/** The new text holds every other key as before, and `figma:` exactly as wanted; else nothing is written. */
function checked(before: string, after: string, figma: unknown[]): string {
  const a = (parse(before) ?? {}) as Record<string, unknown>
  const b = (parse(after) ?? {}) as Record<string, unknown>
  const others = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => k !== 'figma'))
  const same = [...others].every((k) => isDeepStrictEqual(a[k], b[k])) && isDeepStrictEqual(figmaOf(b), figma)
  if (!same) throw new Error(t('main.figmaLinks.wouldTouch'))
  return after
}

/** A block list with at least one entry: the only shape edited by its lines. */
const blockSeq = (pair: Pair | undefined): { items: { range?: [number, number, number] | null }[] } | null =>
  pair && isSeq(pair.value) && !pair.value.flow && pair.value.items.length > 0 && pair.value.items.every((i) => (i as { range?: unknown }).range)
    ? (pair.value as unknown as { items: { range: [number, number, number] }[] })
    : null

/** Add a link at the end of `figma:` (made if absent). A url already there leaves the text as it is. */
export function addFigmaEntry(text: string, entry: FigmaEntry): string {
  const { doc, pair } = read(text)
  const before = figmaOf(doc.toJS())
  if (before.some((f) => urlOf(f) === entry.url.trim())) return text
  const wanted = [...before, plainEntry(entry)]
  const seq = blockSeq(pair)
  let after: string
  if (!pair) {
    const base = text === '' || text.endsWith('\n') ? text : `${text}\n`
    after = `${base}figma:\n${entryLines(entry, '  ').join('\n')}\n`
  } else if (seq) {
    const first = seq.items[0].range![0]
    const indent = ' '.repeat(Math.max(0, text.slice(lineStart(text, first), first).indexOf('-')))
    const at = afterLine(text, seq.items.at(-1)!.range![1] - 1)
    const head = at === text.length && !text.endsWith('\n') ? `${text}\n` : text.slice(0, at)
    after = `${head}${entryLines(entry, indent).join('\n')}\n${text.slice(at)}`
  } else {
    // `figma:` empty, `figma: []` or a flow list: the document rewrites it, the check below still guards the rest.
    doc.set('figma', doc.createNode(wanted))
    after = doc.toString({ lineWidth: 0 })
  }
  return checked(text, after, wanted)
}

/** Take a link out of `figma:` by its url; the key goes with its last entry. An unknown url leaves the text as it is. */
export function removeFigmaEntry(text: string, url: string): string {
  const { doc, pair } = read(text)
  const before = figmaOf(doc.toJS())
  const index = before.findIndex((f) => urlOf(f) === url.trim())
  if (index === -1) return text
  const wanted = before.filter((_, i) => i !== index)
  const seq = blockSeq(pair)
  let after: string
  if (seq && wanted.length === 0) {
    const from = lineStart(text, (pair!.key as { range: [number, number, number] }).range[0])
    after = text.slice(0, from) + text.slice(afterLine(text, seq.items.at(-1)!.range![1] - 1))
  } else if (seq) {
    const items = seq.items.map((i) => i.range!)
    const from = lineStart(text, items[index][0])
    const to = index + 1 < items.length ? lineStart(text, items[index + 1][0]) : afterLine(text, items[index][1] - 1)
    after = text.slice(0, from) + text.slice(to)
  } else {
    doc.set('figma', doc.createNode(wanted))
    after = doc.toString({ lineWidth: 0 })
  }
  return checked(text, after, wanted)
}
