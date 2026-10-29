import { describe, expect, it } from 'vitest'
import { advance, fadeWords, pace, safeCut, FADE_MS, MIN_CPS } from './smooth'

describe('how fast the words I write come out', () => {
  it('goes at a calm pace when little is waiting', () => {
    const p = advance(0, 10, 16)
    expect(p).toBeGreaterThan(0)
    expect(p).toBeLessThanOrEqual(10)
    expect(p).toBeCloseTo((MIN_CPS * 16) / 1000, 1)
  })
  it('catches up faster when a burst piles up', () => {
    const slow = advance(0, 20, 16)
    const fast = advance(0, 2000, 16)
    expect(fast).toBeGreaterThan(slow * 10)
  })
  it('eases its pace towards what waits, never jumping', () => {
    const calm = pace(MIN_CPS, 10, 16)
    const burst = pace(MIN_CPS, 4000, 16)
    expect(burst).toBeGreaterThan(calm)
    // One frame moves the pace only part of the way to what a burst calls for.
    expect(burst).toBeLessThan(4000 / 0.7 / 4)
  })
  it('never goes past what has arrived', () => {
    expect(advance(95, 100, 1000)).toBe(100)
  })
  // A burst is spread over a couple of seconds (the writing flows between two of them, rather than jumping on each), and
  // never lingers: a long one is out within about four.
  it('lets a burst out over a couple of seconds, a long one within about four', () => {
    const frames = (n: number): number => {
      let p = 0
      let k = 0
      while (p < n && k < 1000) (p = advance(p, n, 16)), k++
      return k
    }
    expect(frames(400)).toBeLessThan(160)
    expect(frames(4000)).toBeLessThan(260)
  })
})

describe('where the words shown may stop', () => {
  it('stops between words, never in one', () => {
    expect(safeCut('Bonjour tout le monde', 10)).toBe('Bonjour '.length)
  })
  it('shows everything once it is all there', () => {
    expect(safeCut('Bonjour.', 8, true)).toBe(8)
  })
  it('never shows half a bold, a code or a link, which would flash as raw marks', () => {
    const text = 'Le fichier **très important** est `src/a b.ts` dans [la doc](https://x.y/z) ici'
    for (let n = 0; n <= text.length; n++) {
      const shown = text.slice(0, safeCut(text, n))
      const line = shown
      expect((line.match(/\*\*/g) ?? []).length % 2, shown).toBe(0)
      expect((line.match(/`/g) ?? []).length % 2, shown).toBe(0)
      expect((line.match(/\[/g) ?? []).length, shown).toBe((line.match(/\)/g) ?? []).length)
    }
  })
  it('lets a code block grow line by line, whatever its marks', () => {
    const text = 'Voici :\n\n```ts\nconst a = `x\nconst b = 2\n'
    expect(safeCut(text, text.length)).toBe(text.length)
  })
  it('holds a table back until its header and its rule are there', () => {
    const text = 'Les chiffres :\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'
    expect(text.slice(0, safeCut(text, text.indexOf('|---')))).toBe('Les chiffres :\n\n')
    expect(text.slice(0, safeCut(text, text.length))).toBe(text)
  })
  it('never goes back on what it showed', () => {
    expect(safeCut('aaaa `bbb', 9, false, 5)).toBe(5)
  })
})

describe('the words just let out', () => {
  it('fade in by their age, the rest at full ink, code untouched', () => {
    const text = (value: string, start: number) => ({ type: 'text', value, position: { start: { offset: start }, end: { offset: start + value.length } } })
    const tree = { type: 'root', children: [{ type: 'element', tagName: 'p', children: [text('Bonjour tout le monde', 0)] }, { type: 'element', tagName: 'code', children: [text('abc', 22)] }] }
    fadeWords({ chunks: [{ start: 8, end: 13, at: 1000 }], now: 1000 + FADE_MS / 2 })(tree as never)
    const p = tree.children[0].children as { type: string; value?: string; properties?: { style: string }; children?: { value: string }[] }[]
    expect(p.map((n) => n.value ?? `[${n.children?.[0].value}|${n.properties?.style}]`)).toEqual(['Bonjour ', '[tout |opacity:0.50]', 'le monde'])
    expect(tree.children[1].children).toHaveLength(1)
  })
})
