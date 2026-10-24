/**
 * A shipment's links (2026-10-24): what a person would open about it — the PR it merges, the CI run that proves
 * it, the deployment or the build it produced, its release page, a dashboard —, each declared by the release agent
 * with its kind and a short label (release_record `links`). Never inferred: Jarvis keeps what was declared, checked
 * here, and draws it.
 *
 * Plain JavaScript beside its types (shipmentLinks.d.mts): the MCP server (mcp/server.mjs, run by node as it is)
 * and the evals' stand-in for it (scripts/eval-mcp.mjs) import it too — one rule for all of them.
 */

/** The kinds an agent declares. `other` is not one: it is only how an old untyped `link` reads back. */
export const SHIPMENT_LINK_KINDS = ['pr', 'ci', 'deploy', 'build', 'release', 'monitor']
export const MAX_SHIPMENT_LINKS = 6
export const MAX_LINK_LABEL = 40

const isHttps = (url) => {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && !!u.hostname
  } catch {
    return false
  }
}

/**
 * The links an agent passes, checked and merged into those the shipment already holds: a url already there
 * takes the new kind and label in its place, a url given twice counts once. The whole list or a refusal that says
 * what to change, never a part of it.
 */
export function checkShipmentLinks(input, kept = []) {
  if (!Array.isArray(input)) return { error: 'Refused: links is a list of { kind, label, url }.' }
  const links = kept.map((l) => ({ ...l }))
  const seen = new Set()
  for (const raw of input) {
    const url = String(raw?.url ?? '').trim()
    const label = String(raw?.label ?? '').trim()
    const kind = raw?.kind
    if (!SHIPMENT_LINK_KINDS.includes(kind))
      return { error: `Refused: the link ${url || label || '(empty)'} has kind « ${kind} »; a link's kind is one of ${SHIPMENT_LINK_KINDS.join(', ')}.` }
    if (!isHttps(url))
      return { error: `Refused: « ${url} » is not an absolute https address. Give only addresses a tool gave you (gh, the deploy's output), never one you built.` }
    if (!label) return { error: `Refused: the link ${url} has no label: a few words in the person's language (« ArgoCD staging »).` }
    if ([...label].length > MAX_LINK_LABEL) return { error: `Refused: the label « ${label} » is over ${MAX_LINK_LABEL} characters: a few words (« Run CI #482 »).` }
    if (seen.has(url)) continue
    seen.add(url)
    const link = { kind, label, url }
    const i = links.findIndex((l) => l.url === url)
    if (i === -1) links.push(link)
    else links[i] = link
  }
  if (links.length > MAX_SHIPMENT_LINKS)
    return { error: `Refused: a shipment holds at most ${MAX_SHIPMENT_LINKS} links (${links.length} with those already recorded): keep the ones the person would open.` }
  return { links }
}

/**
 * A stored shipment's links: its `links` as declared; an old shipment's single `link`, from before they were
 * typed, as one link of kind `other` named by its host — its kind is never guessed; one that is no web address
 * opens nothing and is left out.
 */
export function shipmentLinksOf(row) {
  let links = []
  try {
    const parsed = JSON.parse(row?.links || '[]')
    if (Array.isArray(parsed)) links = parsed.filter((l) => l && typeof l.url === 'string' && typeof l.label === 'string' && typeof l.kind === 'string')
  } catch {
    /* unreadable: none */
  }
  const old = String(row?.link ?? '').trim()
  if (links.length > 0 || !old) return links
  try {
    const u = new URL(old)
    if ((u.protocol === 'https:' || u.protocol === 'http:') && u.hostname) return [{ kind: 'other', label: u.hostname.replace(/^www\./, ''), url: old }]
  } catch {
    /* not an address: nothing to open */
  }
  return []
}
