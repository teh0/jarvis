/**
 * The files joined to a message (the composer's « + » or a drop): their paths go to the AI under one heading line, in
 * English as all it reads, and the screen draws them as cards, not as the paths it was given (Theo, 2026-10-30: « pas
 * terrible l'affichage de fichier dans la discussion »).
 */
const HEAD = 'Attached files, read them:'
/** The heading as messages sent before carried it. */
const HEADS = [HEAD, 'Fichiers joints, lis-les :']

/** The message sent: the words, then the files' paths under their heading. */
export const withFiles = (text: string, paths: string[]): string => (paths.length > 0 ? `${text}\n\n${HEAD}\n${paths.map((p) => `- ${p}`).join('\n')}` : text)

/** A message's words and the files it joined, as `withFiles` wrote them — the words alone when it joined none. */
export function attachedFiles(message: string): { text: string; files: string[] } {
  const lines = message.split('\n')
  const at = lines.findIndex((l) => HEADS.includes(l.trim()))
  if (at < 0) return { text: message, files: [] }
  const list = lines.slice(at + 1)
  const files = list.map((l) => /^- (.+)$/.exec(l)?.[1]?.trim() ?? '').filter(Boolean)
  // Only a heading followed by its list, to the end: anything else is the person's own words.
  if (files.length === 0 || files.length !== list.filter((l) => l.trim()).length) return { text: message, files: [] }
  return { text: lines.slice(0, at).join('\n').trim(), files }
}

/** An id a tool put before a file's name when exporting it (`fdad933d-…-a66e0a781caa_Report.pdf`). */
const ID_PREFIX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[_-](?=.)/i

/** A file as its card names it: its name (without an export's id before it), its kind from its extension, its folder. */
export function fileParts(path: string): { name: string; kind: string; folder: string } {
  const parts = path.split('/')
  const name = (parts.pop() ?? path).replace(ID_PREFIX, '')
  const dot = name.lastIndexOf('.')
  return { name, kind: dot > 0 ? name.slice(dot + 1).toUpperCase() : '', folder: parts.pop() ?? '' }
}

/** A reply made of links only (a `link` answer): each link, else none. */
export const linksOf = (reply: string): string[] => {
  const words = reply.trim().split(/\s+/).filter(Boolean)
  return words.length > 0 && words.every((w) => /^https?:\/\/\S+$/.test(w)) ? words : []
}

/** A link as its card names it: a Figma file by its name and the node it points at, else the site and its path. */
export function linkParts(url: string): { figma: boolean; name: string; detail: string } {
  try {
    const u = new URL(url)
    const figma = /(^|\.)figma\.com$/.test(u.hostname)
    const parts = u.pathname.split('/').filter(Boolean)
    if (figma && parts.length >= 3) return { figma, name: decodeURIComponent(parts[2]).replace(/-/g, ' '), detail: (u.searchParams.get('node-id') ?? '').replace('-', ':') }
    return { figma, name: u.hostname.replace(/^www\./, ''), detail: decodeURIComponent(u.pathname.replace(/\/$/, '')) }
  } catch {
    return { figma: false, name: url, detail: '' }
  }
}
