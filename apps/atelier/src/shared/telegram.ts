/**
 * Jarvis on the phone (Theo, 2026-10-24: « quand je quitte mon Mac, continuer à parler à Jarvis depuis mon
 * téléphone »): a Telegram bot in a private group with Topics, one topic per mission. What goes there is written
 * here — Markdown turned into the HTML Telegram reads, cut under its 4096 characters —, the bridge itself lives in
 * main/telegram.ts.
 */

/** Telegram's limit for one message's text. */
export const TELEGRAM_LIMIT = 4096

/** Telegram's limit for a topic's name. */
const TOPIC_NAME_LIMIT = 128

/** What the settings show of the bridge. Never the token. */
export type TelegramStatus = {
  /** a bot token is stored (encrypted) */
  hasToken: boolean
  /** the bot's @username, as Telegram gave it */
  bot: string
  /** the person switched it on */
  on: boolean
  /** a group is bound: from then on, only it and its owner are heard */
  paired: boolean
  /** that group's name */
  group: string
  /** the group has Topics turned on */
  forum: boolean
  /** while not paired: the one-time code to send as `/start <code>` in the group */
  code: string
  /** what stops it: a refused token, no network, a group without Topics or without the right to manage them */
  error: '' | 'token' | 'network' | 'forum' | 'rights'
}

export const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The text of a message written in Telegram's HTML: its tags gone, its entities read back. */
export const htmlToPlain = (html: string): string =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')

/** Bold, italic, struck: on text already escaped, within one line. */
function emphasis(s: string): string {
  return s
    .replace(/\*\*(?=\S)(.*?\S)\*\*/g, '<b>$1</b>')
    .replace(/__(?=\S)(.*?\S)__/g, '<b>$1</b>')
    .replace(/~~(?=\S)(.*?\S)~~/g, '<s>$1</s>')
    .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, '$1<i>$2</i>')
    .replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<i>$2</i>')
}

/** One line's inline Markdown: code spans and links kept apart first, so nothing inside them is touched. */
function inline(text: string): string {
  const kept: string[] = []
  const keep = (html: string): string => `\u0000${kept.push(html) - 1}\u0000`
  let s = text.replace(/`([^`]+)`/g, (_, code: string) => keep(`<code>${escapeHtml(code)}</code>`))
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) =>
    keep(`<a href="${escapeHtml(url).replace(/"/g, '&quot;')}">${emphasis(escapeHtml(label))}</a>`),
  )
  s = emphasis(escapeHtml(s))
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => kept[Number(i)])
}

/** A piece of a message: a fenced code block, or a paragraph (lines with no blank one between them). */
type Block = { kind: 'code'; lang: string; lines: string[] } | { kind: 'text'; lines: string[] }

function blocksOf(md: string): Block[] {
  const out: Block[] = []
  let para: string[] = []
  let code: Extract<Block, { kind: 'code' }> | null = null
  const endPara = (): void => {
    if (para.length) out.push({ kind: 'text', lines: para })
    para = []
  }
  for (const line of md.replace(/\r\n?/g, '\n').split('\n')) {
    const fence = /^\s*(```|~~~)\s*([\w+-]*)/.exec(line)
    if (code) {
      if (fence && !fence[2]) {
        out.push(code)
        code = null
      } else code.lines.push(line)
      continue
    }
    if (fence) {
      endPara()
      code = { kind: 'code', lang: fence[2], lines: [] }
      continue
    }
    if (!line.trim()) endPara()
    else para.push(line)
  }
  // A block left open runs to the end, as Markdown reads it.
  if (code) out.push(code)
  endPara()
  return out
}

const TABLE_LINE = /^\s*\|.*\|\s*$/
const QUOTE_LINE = /^\s*>\s?/

function blockHtml(b: Block): string {
  if (b.kind === 'code') {
    const body = escapeHtml(b.lines.join('\n'))
    return b.lang ? `<pre><code class="language-${b.lang}">${body}</code></pre>` : `<pre>${body}</pre>`
  }
  const out: string[] = []
  for (let i = 0; i < b.lines.length; ) {
    const line = b.lines[i]
    // A table stays a table: its lines as they are, in monospace.
    if (TABLE_LINE.test(line)) {
      const rows: string[] = []
      while (i < b.lines.length && TABLE_LINE.test(b.lines[i])) rows.push(b.lines[i++].trim())
      out.push(`<pre>${escapeHtml(rows.join('\n'))}</pre>`)
      continue
    }
    if (QUOTE_LINE.test(line)) {
      const quoted: string[] = []
      while (i < b.lines.length && QUOTE_LINE.test(b.lines[i])) quoted.push(inline(b.lines[i++].replace(QUOTE_LINE, '')))
      out.push(`<blockquote>${quoted.join('\n')}</blockquote>`)
      continue
    }
    i += 1
    const heading = /^\s*#{1,6}\s+(.*?)\s*#*\s*$/.exec(line)
    const bullet = /^(\s*)[-*+]\s+(.*)$/.exec(line)
    if (heading) out.push(`<b>${inline(heading[1])}</b>`)
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) out.push('──────────')
    else if (bullet) out.push(`${bullet[1]}• ${inline(bullet[2])}`)
    else out.push(inline(line))
  }
  return out.join('\n')
}

/** Markdown as Telegram's HTML (parse_mode HTML): what it can show, everything else escaped. */
export function markdownToTelegramHtml(md: string): string {
  return blocksOf(md).map(blockHtml).join('\n\n')
}

/** A block too long for one message, in two halves: by its lines, or a lone line by its words. */
function halves(b: Block): [Block, Block] | null {
  if (b.lines.length > 1) {
    const mid = Math.ceil(b.lines.length / 2)
    return [
      { ...b, lines: b.lines.slice(0, mid) },
      { ...b, lines: b.lines.slice(mid) },
    ]
  }
  const line = b.lines[0] ?? ''
  if (line.length < 2) return null
  const middle = Math.floor(line.length / 2)
  const space = line.lastIndexOf(' ', middle)
  const at = space > middle / 2 ? space + 1 : middle
  return [
    { ...b, lines: [line.slice(0, at)] },
    { ...b, lines: [line.slice(at)] },
  ]
}

function fit(b: Block, limit: number): string[] {
  const html = blockHtml(b)
  if (html.length <= limit) return [html]
  const h = halves(b)
  return h ? [...fit(h[0], limit), ...fit(h[1], limit)] : [html.slice(0, limit)]
}

/**
 * A message as Telegram takes it: Markdown turned into HTML, in as few messages as its limit allows — cut between
 * paragraphs, a long one or a long code block cut by its lines, never inside a tag.
 */
export function telegramChunks(md: string, limit = TELEGRAM_LIMIT): string[] {
  const out: string[] = []
  let current = ''
  for (const piece of blocksOf(md).flatMap((b) => fit(b, limit))) {
    if (current && current.length + 2 + piece.length <= limit) current += `\n\n${piece}`
    else {
      if (current) out.push(current)
      current = piece
    }
  }
  if (current) out.push(current)
  return out
}

/** A topic's name: « <project> · <title> », on one line, within Telegram's 128 characters. */
export function topicName(projectName: string, title: string): string {
  const name = [projectName, title].map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ')
  return name.length <= TOPIC_NAME_LIMIT ? name : `${name.slice(0, TOPIC_NAME_LIMIT - 1).trimEnd()}…`
}
