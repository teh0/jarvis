import { t } from '../../../../shared/i18n'
import { formatTokens } from '../../../../shared/format'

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

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })

export type HomeFacts = {
  /** the first thing waiting on you: its verb and its title */
  waiting: { verb: string; title: string }[]
  working: number
  shipped7: number
  tokens7: number
  /** the plan's week: the share used, and when it resets */
  plan: { percent: number; resetsAt: string | null } | null
}

/**
 * What I have to say under the greeting, in my first person, built from the facts: what waits on you, what I did this
 * week, what I am doing, what is left of the plan. A fact at zero is left out rather than said as '0'.
 */
export function homeSentence(f: HomeFacts, now = Date.now()): string {
  const parts: string[] = []
  if (f.waiting.length === 1) parts.push(t('shell.recap.say.waitingOne', { verb: f.waiting[0].verb.toLocaleLowerCase('fr-FR'), title: f.waiting[0].title }))
  else if (f.waiting.length > 1) parts.push(t('shell.recap.say.waitingMany', { count: f.waiting.length }))
  else parts.push(t('shell.recap.say.nothingWaits'))
  if (f.shipped7 > 0 && f.tokens7 > 0) parts.push(t('shell.recap.say.shippedWith', { count: f.shipped7, tokens: formatTokens(f.tokens7) }))
  else if (f.shipped7 > 0) parts.push(t('shell.recap.say.shipped', { count: f.shipped7 }))
  else if (f.tokens7 > 0) parts.push(t('shell.recap.say.tokens', { tokens: formatTokens(f.tokens7) }))
  if (f.working > 0) parts.push(t('shell.recap.say.working', { count: f.working }))
  if (f.plan) {
    const left = Math.max(0, Math.min(100, Math.round(100 - f.plan.percent)))
    const reset = f.plan.resetsAt ? Date.parse(f.plan.resetsAt) : NaN
    parts.push(
      Number.isFinite(reset) && reset > now && reset - now < 6 * 86_400_000
        ? t('shell.recap.say.planUntil', { percent: left, day: WEEKDAY.format(reset) })
        : t('shell.recap.say.plan', { percent: left }),
    )
  }
  return parts.join(' ')
}
