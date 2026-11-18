import { t } from '../../../../shared/i18n'

/** 'Bonjour' from 5 h to 18 h, 'Bonsoir' until 22 h, 'Bonne nuit' through the night. */
export function greetingWord(hour: number): string {
  if (hour >= 5 && hour < 18) return t('shell.recap.greet.morning')
  if (hour >= 18 && hour < 22) return t('shell.recap.greet.evening')
  return t('shell.recap.greet.night')
}

/** The name I greet you by: the first word of your GitHub name, else your login, else nothing. */
export function nameToGreet(name: string | null | undefined, login: string | null | undefined): string {
  return name?.trim().split(/\s+/)[0] || login || ''
}

/** What makes the day: what waits on you, what I work on besides, and whether there is any project at all. */
export type DayFacts = { waiting: number; working: number; projects: number }

/**
 * The day in one short sentence under the greeting, in my first person (Theo, 2026-11-18: « 2 choses t'attendent, 3
 * missions tournent »): what waits on you, then what I work on besides; a calm day says so and asks where to start; with
 * no project yet, the first thing to do. A count at zero is left out rather than said.
 */
export function daySentence(f: DayFacts): string {
  if (f.projects === 0 && f.waiting === 0 && f.working === 0) return t('shell.recap.say.first')
  if (f.waiting > 0) {
    const waiting = t('shell.recap.say.waiting', { count: f.waiting })
    return f.working > 0 ? t('shell.recap.say.waitingWorking', { waiting, others: t('shell.recap.say.others', { count: f.working }) }) : t('shell.recap.say.waitingOnly', { waiting })
  }
  return f.working > 0 ? t('shell.recap.say.working', { count: f.working }) : t('shell.recap.say.calm')
}
