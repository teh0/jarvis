import { plainText } from '../../../../shared/format'

/** An image a quote holds: where it is and what it shows. */
export type QuotedImage = { src: string; alt: string }

/** Addresses the window can draw as they are (a capture of a demo, a pasted picture, the web). */
const DRAWN = /^(?:atelier:|data:image\/|https?:)/

/**
 * A passage quoted, as its preview shows it (Theo, 2026-10-29: a quoted image read as its raw Markdown): the images
 * it holds, drawable ones only, and its words as plain text — an image's own words when it has nothing else.
 */
export function quoteParts(md: string): { images: QuotedImage[]; text: string } {
  const images: QuotedImage[] = []
  const words = md.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (_whole, alt: string, src: string) => {
    if (DRAWN.test(src)) images.push({ src, alt })
    return ''
  })
  const text = plainText(words)
  return { images, text: text || images.map((i) => i.alt).filter(Boolean).join(' · ') }
}
