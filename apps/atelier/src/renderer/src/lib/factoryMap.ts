/**
 * The site manager's map (`.jarvis/factory.md`, written by the factory skill), read for the Usine
 * page: its journeys table, one row per journey. The skill writes it in the person's language, so
 * headers and states are matched in English or French. Anything it can't read stays raw Markdown.
 */

/** A journey's state, from a closed vocabulary: what the Usine page draws as a cell. */
export type JourneyState = 'done' | 'running' | 'next' | 'waiting' | 'blocked'

export type Journey = {
  /** « 1 », « 2b » */
  number: string
  name: string
  screens: string
  state: JourneyState
  /** « not yet precise »: still next, but said as such */
  vague: boolean
  /** where it stands, after the state's keyword (« merged `1a7d86a` … »); '' when nothing follows */
  note: string
  /** the tickets it names (« RIT-5 ») */
  tickets: string[]
}

/** The state keywords, longest first so « not yet precise » isn't read as something shorter. */
const STATES: [RegExp, JourneyState, boolean][] = [
  [/^(not yet precise|pas encore précis[e]?)/, 'next', true],
  [/^(in progress|en cours)/, 'running', false],
  [/^(done|fait[e]?|terminé[e]?)/, 'done', false],
  [/^(next|à venir|a venir)/, 'next', false],
  [/^(waits|waiting|attend)/, 'waiting', false],
  [/^(blocked|bloqué[e]?|bloque)/, 'blocked', false],
]

/** A state cell: its keyword (anything else is « next ») and the phrase after it. */
export function journeyStateOf(cell: string): { state: JourneyState; vague: boolean; note: string } {
  const text = cell.trim()
  const low = text.toLowerCase()
  for (const [re, state, vague] of STATES) {
    const m = low.match(re)
    // A keyword is a whole word: « next » is not the start of « nextjs ».
    if (m && !/[\p{L}\p{N}]/u.test(low.charAt(m[0].length))) {
      const note = text.slice(m[0].length).replace(/^[\s:—–-]+/, '').trim()
      return { state, vague, note }
    }
  }
  return { state: 'next', vague: false, note: text }
}

/** A Markdown table row's cells, `\|` kept as a pipe. */
const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, '|').trim())

const COLUMNS: Record<'number' | 'name' | 'screens' | 'state' | 'tickets', RegExp> = {
  number: /^(#|n°|no\.?|num(ber|éro)?)$/,
  name: /^(journeys?|parcours)$/,
  screens: /^(screens?|écrans?|ecrans?)$/,
  state: /^(state|status|état|etat|statut)$/,
  tickets: /^tickets?$/,
}

/**
 * The journeys of the « ## Journeys » / « ## Parcours » section's table; null when there is no such
 * table (or none with at least a journey and a state column): the page then shows the map as it is.
 */
export function journeysOf(map: string): Journey[] | null {
  const lines = map.split('\n')
  const start = lines.findIndex((l) => /^#{1,3}\s+(journeys|parcours)\s*$/i.test(l.trim()))
  if (start === -1) return null
  const level = lines[start].trim().match(/^#+/)![0].length
  let i = start + 1
  // The table: the first run of lines starting with « | » in the section.
  while (i < lines.length && !lines[i].trim().startsWith('|')) {
    const h = lines[i].trim().match(/^#+/)
    if (h && h[0].length <= level) return null
    i++
  }
  const rows: string[] = []
  while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++])
  if (rows.length < 2 || !/^[\s|:-]+$/.test(rows[1])) return null

  const header = cellsOf(rows[0]).map((h) => h.toLowerCase())
  const col = (k: keyof typeof COLUMNS): number => header.findIndex((h) => COLUMNS[k].test(h))
  const at = { number: col('number'), name: col('name'), screens: col('screens'), state: col('state'), tickets: col('tickets') }
  if (at.name === -1 || at.state === -1) return null

  return rows.slice(2).map((row, k) => {
    const c = cellsOf(row)
    const get = (n: number): string => (n === -1 ? '' : (c[n] ?? ''))
    return {
      number: get(at.number) || String(k + 1),
      name: get(at.name),
      screens: get(at.screens),
      ...journeyStateOf(get(at.state)),
      tickets: get(at.tickets).match(/\b[A-Z]{2,}-\d+\b/g) ?? [],
    }
  })
}

/**
 * The one line under the site manager's conversation, by the factory's state: at work, none; the
 * factory on, asleep between two wakes — Jarvis wakes it when a ticket moves; paused, nothing wakes it
 * but your message; stopped, said as such. Whenever it isn't at work, a message wakes it.
 */
export type ManagerLine = 'none' | 'asleep' | 'paused' | 'stopped'

export function managerLine(factory: string, alive: boolean): ManagerLine {
  if (alive) return 'none'
  return factory === 'on' ? 'asleep' : factory === 'paused' ? 'paused' : 'stopped'
}
