/**
 * The web pages opened in Jarvis's browser, the latest first, to open again once their panel is closed (Theo,
 * 2026-11-02: « quand je la ferme, je ne peux plus la rouvrir »): the rail's globe lists them. A page followed from link to
 * link in its panel stays one entry, at its last address and title. This viewer's own, kept in the browser's storage.
 */
export type RecentPage = { url: string; title: string; project: string }

const KEY = 'jarvis.shell.pages'
const KEEP = 8

/** The list once `page` is shown; `was`: the address the same panel showed just before (a link followed), replaced. */
export function remember(list: RecentPage[], page: RecentPage, was = ''): RecentPage[] {
  if (!/^https?:\/\//.test(page.url)) return list
  const kept = list.find((p) => p.url === page.url)
  const next = { ...page, title: page.title || (kept?.url === page.url ? kept.title : '') }
  return [next, ...list.filter((p) => p.url !== page.url && (!was || p.url !== was))].slice(0, KEEP)
}

/** A page as its row names it: its title, else its address without its scheme; its site in grey. */
export const pageName = (p: RecentPage): { title: string; site: string } => {
  const site = p.url.replace(/^https?:\/\//, '').split('/')[0]
  return { title: p.title || p.url.replace(/^https?:\/\//, ''), site }
}

export function readPages(): RecentPage[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(v) ? (v as RecentPage[]).filter((p) => typeof p?.url === 'string') : []
  } catch {
    return []
  }
}

export function keepPages(list: RecentPage[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* a private window: kept for this run only */
  }
}
