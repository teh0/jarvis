import { describe, expect, it } from 'vitest'
import { daySentence, greetingWord, nameToGreet } from './homeSay'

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
  it('says what waits on you, then what I work on besides', () => {
    expect(daySentence({ waiting: 2, working: 3, projects: 2 })).toBe("2 choses t'attendent, je travaille sur 3 autres.")
    expect(daySentence({ waiting: 1, working: 1, projects: 2 })).toBe("Une chose t'attend, je travaille sur une autre.")
    expect(daySentence({ waiting: 1, working: 0, projects: 2 })).toBe("Une chose t'attend.")
    expect(daySentence({ waiting: 0, working: 2, projects: 2 })).toBe("Rien ne t'attend, je travaille sur 2 choses.")
  })

  it('says a calm day, or the first thing to do, never a zero', () => {
    expect(daySentence({ waiting: 0, working: 0, projects: 2 })).toBe("Rien ne t'attend. Par quoi on commence ?")
    expect(daySentence({ waiting: 0, working: 0, projects: 0 })).toBe("Ajoute un premier projet, je m'occupe du reste.")
    expect(daySentence({ waiting: 0, working: 0, projects: 2 })).not.toMatch(/\b0\b/)
  })
})
