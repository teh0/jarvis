/**
 * The App Store links of the apps one remakes (`@copycat`): an app's page on apps.apple.com names it by its id, the
 * digits after `id` at the end of its path — the one thing the store's lookup needs.
 */
export type StoreLink = { id: string; url: string }

const LINK = /(?:https?:\/\/)?(?:apps|itunes)\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[^\s?#/]+\/)?id(\d{6,})(?!\w)/gi

/** Every App Store link in a text, once per app, as written up to its id; anything else is left out. */
export function storeLinks(text: string): StoreLink[] {
  const seen = new Set<string>()
  const links: StoreLink[] = []
  for (const m of text.matchAll(LINK)) {
    const id = m[1]
    if (seen.has(id)) continue
    seen.add(id)
    const url = m[0]
    links.push({ id, url: /^https?:\/\//i.test(url) ? url : `https://${url}` })
  }
  return links
}

/** The first message of a remake's discussion: the workflow's command, then the links. */
export const copycatMessage = (links: StoreLink[]): string => `@copycat ${links.map((l) => l.url).join(' ')}`
