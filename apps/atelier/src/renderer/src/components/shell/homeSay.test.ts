import { describe, expect, it } from 'vitest'
import { greetingWord, homeSentence, nameToGreet } from './homeSay'

describe("Home's greeting", () => {
  it('says bonjour in the day, bonsoir in the evening, bonne nuit at night', () => {
    expect(greetingWord(6)).toBe('Bonjour')
    expect(greetingWord(14)).toBe('Bonjour')
    expect(greetingWord(19)).toBe('Bonsoir')
    expect(greetingWord(23)).toBe('Bonne nuit')
    expect(greetingWord(3)).toBe('Bonne nuit')
  })

  it('greets you by your first name, else your login', () => {
    expect(nameToGreet('Tého Champion', 'teh0')).toBe('Tého')
    expect(nameToGreet('', 'teh0')).toBe('teh0')
    expect(nameToGreet(undefined, null)).toBe('')
  })
})

describe("Home's sentence", () => {
  const now = Date.parse('2026-10-28T20:00:00')
  it('says what waits, the week and the plan, in my first person', () => {
    const s = homeSentence({ waiting: [{ verb: 'Tester', title: "Le nombre d'articles" }], working: 0, shipped7: 1, tokens7: 867_000, plan: { percent: 75, resetsAt: '2026-10-29T10:00:00' } }, now)
    expect(s).toBe("Une chose t'attend : tester « Le nombre d'articles ». Cette semaine j'ai livré un ticket avec 867 k tokens. Il te reste 25 % du forfait jusqu'à jeudi.")
  })

  it('says less rather than zero', () => {
    const s = homeSentence({ waiting: [], working: 2, shipped7: 0, tokens7: 0, plan: null }, now)
    expect(s).toBe("Rien ne t'attend. Je travaille sur 2 choses en ce moment.")
    expect(s).not.toMatch(/\b0\b/)
  })
})
