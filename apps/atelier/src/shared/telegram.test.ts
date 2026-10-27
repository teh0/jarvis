import { describe, expect, it } from 'vitest'
import { htmlToPlain, markdownToTelegramHtml, telegramChunks, topicName } from './telegram'

describe('Markdown for Telegram', () => {
  it('escapes what HTML would read, and keeps what Telegram shows', () => {
    expect(markdownToTelegramHtml('a < b && c > d')).toBe('a &lt; b &amp;&amp; c &gt; d')
    expect(markdownToTelegramHtml('**bold** and *italic* and ~~struck~~')).toBe('<b>bold</b> and <i>italic</i> and <s>struck</s>')
    expect(markdownToTelegramHtml('le fichier `a<b>.ts` et snake_case_name')).toBe('le fichier <code>a&lt;b&gt;.ts</code> et snake_case_name')
    expect(markdownToTelegramHtml('[la PR](https://x.dev/a?b=1&c="2")')).toBe('<a href="https://x.dev/a?b=1&amp;c=&quot;2&quot;">la PR</a>')
    expect(markdownToTelegramHtml('## Fait\n- un\n- deux')).toBe('<b>Fait</b>\n• un\n• deux')
    expect(markdownToTelegramHtml('> cité')).toBe('<blockquote>cité</blockquote>')
  })

  it('puts code blocks in <pre>, untouched inside', () => {
    expect(markdownToTelegramHtml('Voilà :\n\n```ts\nconst a = 1 < 2 && **b**\n```\nFin')).toBe(
      'Voilà :\n\n<pre><code class="language-ts">const a = 1 &lt; 2 &amp;&amp; **b**</code></pre>\n\nFin',
    )
    expect(markdownToTelegramHtml('```\nsans langue\n```')).toBe('<pre>sans langue</pre>')
    expect(markdownToTelegramHtml('| a | b |\n|---|---|\n| 1 | 2 |')).toBe('<pre>| a | b |\n|---|---|\n| 1 | 2 |</pre>')
  })

  it('cuts a long message under the limit, between paragraphs, never inside a tag', () => {
    const para = (n: number): string => `**${n}** ${'mot '.repeat(300)}`
    const md = [1, 2, 3, 4, 5].map(para).join('\n\n')
    const chunks = telegramChunks(md)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(4096)
      expect(c.match(/<b>/g)?.length).toBe(c.match(/<\/b>/g)?.length)
    }
    expect(htmlToPlain(chunks.join('\n\n'))).toBe(htmlToPlain(markdownToTelegramHtml(md)))
  })

  it('cuts a code block too long by its lines, each piece its own <pre>', () => {
    const code = '```\n' + Array.from({ length: 400 }, (_, i) => `ligne ${i} <x>`).join('\n') + '\n```'
    const chunks = telegramChunks(code)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(4096)
      expect(c.startsWith('<pre>') && c.endsWith('</pre>')).toBe(true)
    }
    // A single endless line is cut too.
    for (const c of telegramChunks('x'.repeat(10_000))) expect(c.length).toBeLessThanOrEqual(4096)
  })

  it('names a topic on one line, within 128 characters', () => {
    expect(topicName('Basta', '  Le paiement\nen deux fois ')).toBe('Basta · Le paiement en deux fois')
    const long = topicName('Basta', 'x'.repeat(300))
    expect(long.length).toBe(128)
    expect(long.endsWith('…')).toBe(true)
  })
})
