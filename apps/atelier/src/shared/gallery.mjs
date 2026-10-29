/**
 * A mission's gallery (Theo, 2026-10-29): what is kept from its conversation to be found again — a diagram, a chart,
 * a picture —, by the person from the conversation or by Jarvis through its `gallery_keep` tool. Each item holds a
 * copy of what it shows (the diagram's source, the chart's spec, the picture's bytes), never a link into the
 * transcript: it outlives a summarized conversation.
 *
 * Plain JavaScript beside its types (gallery.d.mts): the MCP server (mcp/server.mjs, run by node as it is) and Jarvis
 * keep through the same rules.
 */

export const GALLERY_KINDS = ['diagram', 'chart', 'image']
export const MAX_GALLERY_TITLE = 80
/** A picture's bytes at most, as a demo's capture (demo_step). */
export const MAX_GALLERY_BYTES = 15 * 1024 * 1024

/**
 * What a media is known by in the conversation, to find it there again (« Voir dans la conversation »): a short hash
 * of what it shows — a diagram's or a chart's source, a picture's address —, the same whoever kept it.
 */
export function mediaKey(content) {
  let h = 0x811c9dc5
  const text = String(content ?? '').trim()
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/**
 * A picture's address as the conversation knows it, the same however it was written: a `file://` URL is its path, and
 * Jarvis's own addresses (`atelier://demo/<step>`) lose the query that only refreshes them on screen (`?v=…`).
 */
export function mediaAddress(src) {
  const text = String(src ?? '').trim()
  if (text.startsWith('file://')) {
    try {
      return decodeURIComponent(new URL(text).pathname)
    } catch {
      return text
    }
  }
  return text.startsWith('atelier://') ? text.replace(/[?#].*$/, '') : text
}

/** What a media of the kind is known by (`mediaKey`): a picture by its address (`mediaAddress`), the others by their source. */
export function anchorOf(kind, content) {
  return mediaKey(kind === 'image' ? mediaAddress(content) : content)
}

/** A picture's type, read in its first bytes: PNG, JPEG, GIF or WebP; '' for anything else. */
export function imageTypeOf(bytes) {
  const b = bytes ?? []
  const at = (k, ...v) => v.every((x, i) => b[k + i] === x)
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  return ''
}

/** Whether a chart's source reads as one (a ```chart block's JSON: its `x` and at least one series). */
const isChart = (source) => {
  try {
    const v = JSON.parse(source)
    return Array.isArray(v?.x) && Array.isArray(v?.series) && v.series.length > 0
  } catch {
    return false
  }
}

/**
 * An item to keep, checked: its kind, its title cut to its length, its source for a diagram or a chart — or a refusal
 * that says what to change. A picture's bytes are checked where they are read (`imageTypeOf`).
 */
export function checkGalleryItem({ kind, title, source }) {
  if (!GALLERY_KINDS.includes(kind)) return { error: `Unknown kind: ${kind}. One of ${GALLERY_KINDS.join(', ')}.` }
  const clean = String(title ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_GALLERY_TITLE)
  if (!clean) return { error: 'Refused: a kept item needs a short title the user will recognize it by.' }
  const text = String(source ?? '').trim()
  if (kind !== 'image' && !text) return { error: `Refused: a ${kind} needs its source.` }
  if (kind === 'chart' && !isChart(text)) return { error: 'Refused: a chart\'s source is the ```chart block\'s JSON: { "x": [...], "series": [{ "name", "data": [...] }] }.' }
  return { kind, title: clean, source: kind === 'image' ? '' : text }
}

/** A kept item's columns as the screen reads them (`GalleryItem`): an image's bytes stay behind. */
export const GALLERY_COLUMNS = 'id, mission, kind, title, source, anchor, kept_by, kept_at'

/**
 * Keeps an item in its mission's gallery, once, whoever keeps it — the person from the screen (main/gallery.ts) or the
 * brain through gallery_keep (mcp/server.mjs) —: checked (`checkGalleryItem`, a picture by its bytes), known by
 * `anchorOf` — a picture by the address the conversation shows it at (`image.address`) —, and written unless the same
 * media is there already. Two keeps of the same media at once write one row: the base's uniqueness decides
 * (`on conflict do nothing`), not a lookup that both could pass. The item kept, and whether this call wrote it
 * (`fresh`); or a refusal that says what to change (`error`).
 */
export function insertGalleryItem(db, { mission, kind, title, source, image, by, at = new Date().toISOString() }) {
  const checked = checkGalleryItem({ kind, title, source })
  if (checked.error !== undefined) return { error: checked.error }
  let bytes = null
  let mediaType = ''
  if (checked.kind === 'image') {
    bytes = image?.bytes ?? null
    mediaType = imageTypeOf(bytes)
    if (!bytes || !mediaType) return { error: 'Refused: a picture is a PNG, JPEG, GIF or WebP image.' }
    if (bytes.length > MAX_GALLERY_BYTES) return { error: 'Refused: the picture is over 15 MB.' }
  }
  const anchor = anchorOf(checked.kind, checked.kind === 'image' ? image?.address : checked.source)
  const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const written = db
    .prepare('insert into gallery_item (id, mission, kind, title, source, bytes, media_type, anchor, kept_by, kept_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict (mission, anchor) do nothing')
    .run(id, mission, checked.kind, checked.title, checked.source, bytes, mediaType, anchor, by, at)
  const item = db.prepare(`select ${GALLERY_COLUMNS} from gallery_item where mission = ? and anchor = ?`).get(mission, anchor)
  return { item, fresh: Number(written.changes) > 0 }
}
