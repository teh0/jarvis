import { open, dbPath } from './db.js'
import { checkGalleryItem, imageTypeOf, MAX_GALLERY_BYTES, mediaKey, type GalleryItem } from '../shared/gallery.mjs'

/**
 * A mission's gallery in the base (shared/gallery.mjs): what the person keeps from the conversation, read by its pane.
 * Its brain keeps through the MCP server (gallery_keep), by the same rules.
 */

const COLUMNS = 'id, mission, kind, title, source, anchor, kept_by, kept_at'

/** A mission's kept items, the newest first; an image's bytes stay behind (`galleryImage`). */
export function galleryOf(mission: string): GalleryItem[] {
  return open(dbPath()).prepare(`select ${COLUMNS} from gallery_item where mission = ? order by kept_at desc, rowid desc`).all(mission) as unknown as GalleryItem[]
}

/** What the person keeps: a diagram or a chart by its source, a picture by its bytes, read where the conversation showed it (`src`). */
export type Keep = { mission: string; kind: string; title: string; source?: string; image?: { bytes: Uint8Array; src: string } }

/**
 * Keeps an item in its mission's gallery, once: the same media kept again is the one already there. A refusal says why
 * (`error`): an unknown mission or kind, no title, a picture that isn't one or is too big.
 */
export function keepInGallery(k: Keep, by: GalleryItem['kept_by'] = 'person', at = new Date().toISOString()): { item: GalleryItem } | { error: string } {
  const d = open(dbPath())
  if (!d.prepare('select 1 from mission where id = ?').get(k.mission)) return { error: `Unknown mission: ${k.mission}.` }
  const checked = checkGalleryItem(k)
  if (checked.error !== undefined) return { error: checked.error }
  let mediaType = ''
  if (checked.kind === 'image') {
    const bytes = k.image?.bytes
    mediaType = imageTypeOf(bytes)
    if (!bytes || !mediaType) return { error: 'Refused: a picture is a PNG, JPEG, GIF or WebP image.' }
    if (bytes.length > MAX_GALLERY_BYTES) return { error: 'Refused: the picture is over 15 MB.' }
  }
  const anchor = mediaKey(checked.kind === 'image' ? (k.image?.src ?? '') : checked.source)
  const kept = d.prepare(`select ${COLUMNS} from gallery_item where mission = ? and anchor = ?`).get(k.mission, anchor) as unknown as GalleryItem | undefined
  if (kept) return { item: kept }
  const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  d.prepare('insert into gallery_item (id, mission, kind, title, source, bytes, media_type, anchor, kept_by, kept_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, k.mission, checked.kind, checked.title, checked.source, checked.kind === 'image' ? (k.image?.bytes ?? null) : null, mediaType, anchor, by, at,
  )
  return { item: d.prepare(`select ${COLUMNS} from gallery_item where id = ?`).get(id) as unknown as GalleryItem }
}

/** Removes an item from its gallery. */
export function dropFromGallery(id: string): void {
  open(dbPath()).prepare('delete from gallery_item where id = ?').run(id)
}

/** A kept picture's bytes and type, for `atelier://gallery/<id>`; null for anything else. */
export function galleryImage(id: string): { bytes: Uint8Array; type: string } | null {
  const r = open(dbPath()).prepare("select bytes, media_type from gallery_item where id = ? and kind = 'image'").get(id) as { bytes: Uint8Array | null; media_type: string } | undefined
  return r?.bytes ? { bytes: r.bytes, type: r.media_type } : null
}
