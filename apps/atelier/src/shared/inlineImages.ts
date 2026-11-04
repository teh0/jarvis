/**
 * Images placed in the words of a message (Theo, 2026-11-04: « phrase A… voici un screen qui le montre : <screen 1> »):
 * each image a tag `[Image N]` where it belongs — N its rank among the message's images, from 1 —, kept in the text
 * the AI reads and the transcript keeps, so its place survives a reload; the image itself goes right after its tag.
 */

/** An image's tag in the words. */
export const imageTag = (n: number): string => `[Image ${n}]`

const TAG = /\[Image (\d+)\]/g

/** A message's words cut at its images' tags: the words (tags kept), and each image after its first tag. */
export type InlinePart = { text: string } | { image: number }

/**
 * The order a message goes in: its words up to a tag, the tag's image (0-based), the words that follow… An image
 * tagged twice goes after its first tag; one never tagged, or a tag naming no image, changes nothing — the untagged
 * images go at the end, in their order.
 */
export function interleave(text: string, count: number): InlinePart[] {
  const parts: InlinePart[] = []
  const placed = new Set<number>()
  let from = 0
  for (const m of text.matchAll(TAG)) {
    const k = Number(m[1]) - 1
    if (k < 0 || k >= count || placed.has(k)) continue
    const end = (m.index ?? 0) + m[0].length
    parts.push({ text: text.slice(from, end) })
    parts.push({ image: k })
    placed.add(k)
    from = end
  }
  if (from < text.length) parts.push({ text: text.slice(from) })
  for (let k = 0; k < count; k++) if (!placed.has(k)) parts.push({ image: k })
  return parts.filter((p) => !('text' in p) || p.text.trim() !== '')
}

/**
 * The words as the thread shows them: cut at each tag naming one of the `count` images, the tag giving way to its
 * image (0-based); `rest`, the images no tag placed, shown as before, above the words.
 */
export function placed(text: string, count: number): { parts: InlinePart[]; rest: number[] } {
  const parts: InlinePart[] = []
  const used = new Set<number>()
  let from = 0
  for (const m of text.matchAll(TAG)) {
    const k = Number(m[1]) - 1
    if (k < 0 || k >= count) continue
    parts.push({ text: text.slice(from, m.index) })
    parts.push({ image: k })
    used.add(k)
    from = (m.index ?? 0) + m[0].length
  }
  parts.push({ text: text.slice(from) })
  return { parts: parts.filter((p) => !('text' in p) || p.text !== ''), rest: Array.from({ length: count }, (_, k) => k).filter((k) => !used.has(k)) }
}

/** The words once image `n` (1-based) is taken out: its tags gone, the tags of the images after it one lower. */
export function withoutImage(text: string, n: number): string {
  return text
    .replace(TAG, (tag, k: string) => (Number(k) === n ? '' : Number(k) > n ? imageTag(Number(k) - 1) : tag))
    .replace(/ {2,}/g, ' ')
}
