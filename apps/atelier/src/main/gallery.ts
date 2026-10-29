import { open, dbPath } from './db.js'
import { GALLERY_COLUMNS, insertGalleryItem, type GalleryItem } from '../shared/gallery.mjs'

/**
 * A mission's gallery in the base (shared/gallery.mjs): what the person keeps from the conversation, read by its pane.
 * Its brain keeps through the MCP server (gallery_keep), by the same rules.
 */

/** A mission's kept items, the newest first; an image's bytes stay behind (`galleryImage`). */
export function galleryOf(mission: string): GalleryItem[] {
  return open(dbPath()).prepare(`select ${GALLERY_COLUMNS} from gallery_item where mission = ? order by kept_at desc, rowid desc`).all(mission) as unknown as GalleryItem[]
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
  const r = insertGalleryItem(d, { ...k, image: k.image && { bytes: k.image.bytes, address: k.image.src }, by, at })
  return r.error !== undefined ? { error: r.error } : { item: r.item }
}

/** The folders a mission works in, where its conversation's pictures on the Mac live: its project's and its own worktree. */
export function missionFolders(mission: string): string[] {
  const m = open(dbPath()).prepare('select project, folder from mission where id = ?').get(mission) as { project: string; folder: string } | undefined
  return m ? [m.project, m.folder].filter(Boolean) : []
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
