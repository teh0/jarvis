/**
 * Browsing the catalogue as a store (the Catalogue page's shelves and galleries): which capture stands for a grid,
 * which tags are worth a chip, which apps a filter keeps, and the one or two facts a card says.
 */
import { t } from './i18n/index.js'
import { codeWord, fieldName, screensByFlow, type CatalogueAnalysis, type CatalogueGrid, type CatalogueScreen } from './catalogue.js'

/**
 * The capture that stands for a grid: one of its own flow its fields point to, or else its flow's first; null when the
 * analysis has none. An onboarding's is its first screen. A paywall's is its fullest: the walk times its close — a
 * capture at once, after 5 s, after 10 s (skills/app-analysis/walk.md) —, and the one at once is often caught as the
 * page fades in, half drawn; the heaviest of the captures its fields point to (the exit offer's aside) is the page
 * complete. Without weights, its first.
 */
export function leadScreen(grid: CatalogueGrid, screens: CatalogueScreen[]): CatalogueScreen | null {
  const own = screensByFlow(screens).find((f) => f.flow === grid.kind)?.screens ?? []
  const named = new Set(Object.entries(grid.fields).flatMap(([k, f]) => (k === 'exit_offer' ? [] : (f.screens ?? []))))
  const pointed = own.filter((s) => named.has(s.file))
  if (grid.kind === 'paywall' && pointed.some((s) => s.bytes)) return pointed.reduce((a, b) => ((b.bytes ?? 0) > (a.bytes ?? 0) ? b : a))
  return pointed[0] ?? own[0] ?? null
}

/** A tag (`trial:none`) as a chip says it: « Essai : aucun ». */
export function tagLabel(tag: string): string {
  const at = tag.indexOf(':')
  return at < 0 ? codeWord(tag) : `${fieldName(tag.slice(0, at))} : ${codeWord(tag.slice(at + 1))}`
}

/** Fields whose tags never make a chip: the currency says where the phone was, not how the app sells. */
const NO_CHIP = new Set(['currency'])

/**
 * The tags worth a chip, of one kind or of both: the most shared first, but none every grid carries — it would keep them
 * all — and two per field at most, so the chips span the grids rather than spell one field out; `max` in all.
 */
export function topTags(analyses: CatalogueAnalysis[], kind: CatalogueGrid['kind'] | null, max = 8): string[] {
  const grids = analyses.flatMap((a) => a.grids).filter((g) => !kind || g.kind === kind)
  const count = new Map<string, number>()
  for (const g of grids) for (const tag of g.tags) if (!NO_CHIP.has(tag.split(':')[0])) count.set(tag, (count.get(tag) ?? 0) + 1)
  const perField = new Map<string, number>()
  return [...count]
    .filter(([tag, n]) => n < grids.filter((g) => g.kind === grids.find((x) => x.tags.includes(tag))?.kind).length)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .filter(([tag]) => {
      const field = tag.split(':')[0]
      perField.set(field, (perField.get(field) ?? 0) + 1)
      return (perField.get(field) ?? 0) <= 2
    })
    .slice(0, max)
    .map(([tag]) => tag)
}

/** What the page filters on: words of the name, a store category, tags every one of which a grid of the app carries. */
export type CatalogueFilter = { words: string; category: string | null; tags: string[] }

export function keeps(a: CatalogueAnalysis, f: CatalogueFilter): boolean {
  if (f.words.trim() && !a.name.toLowerCase().includes(f.words.trim().toLowerCase())) return false
  if (f.category && a.category !== f.category) return false
  return f.tags.every((tag) => a.grids.some((g) => g.tags.includes(tag)))
}

const valueOf = (g: CatalogueGrid, field: string): unknown => g.fields[field]?.value

/** A paywall's card in a line: how it closes, its trial (`refermable · sans essai`). */
export function paywallFacts(g: CatalogueGrid): string {
  const trial = valueOf(g, 'trial')
  const days = trial && typeof trial === 'object' ? (trial as { days?: number }).days : undefined
  return [
    typeof valueOf(g, 'hardness') === 'string' && codeWord(valueOf(g, 'hardness') as string),
    trial === 'none' ? t('catalogue.noTrial') : days ? t('catalogue.trialDays', { days }) : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** An onboarding's card in a line: how many screens, when the account is asked (`30 écrans · compte avant la valeur`). */
export function onboardingFacts(g: CatalogueGrid): string {
  const length = valueOf(g, 'length')
  const account = valueOf(g, 'account')
  return [
    typeof length === 'number' && t('catalogue.screensCount', { count: length }),
    account === 'none' ? t('catalogue.noAccount') : typeof account === 'string' && account !== 'unknown' && t('catalogue.accountWhen', { when: codeWord(account) }),
  ]
    .filter(Boolean)
    .join(' · ')
}
