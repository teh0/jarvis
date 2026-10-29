/** The types of gallery.mjs, read there. */

export type GalleryKind = 'diagram' | 'chart' | 'image'

/** One item of a mission's gallery as the screen reads it: an image's bytes stay in the base (`atelier://gallery/<id>`). */
export type GalleryItem = {
  id: string
  mission: string
  kind: GalleryKind
  title: string
  /** a diagram's Mermaid, a chart's JSON; '' for an image */
  source: string
  /** what the conversation knows it by (`mediaKey`) */
  anchor: string
  kept_by: 'person' | 'jarvis'
  kept_at: string
}

export declare const GALLERY_KINDS: readonly GalleryKind[]
export declare const MAX_GALLERY_TITLE: number
export declare const MAX_GALLERY_BYTES: number

export declare const GALLERY_COLUMNS: string

export declare function mediaKey(content: string): string
export declare function mediaAddress(src: string | null | undefined): string
export declare function anchorOf(kind: string, content: string | null | undefined): string
export declare function imageTypeOf(bytes: ArrayLike<number> | null | undefined): '' | 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
export declare function checkGalleryItem(input: { kind: string; title?: string; source?: string }): { kind: GalleryKind; title: string; source: string; error?: undefined } | { error: string; kind?: undefined }

/** The base's few calls gallery.mjs makes, as node:sqlite's `DatabaseSync` answers them. */
type GalleryDb = {
  prepare(sql: string): { run(...params: unknown[]): { changes: number | bigint }; get(...params: unknown[]): unknown }
}
export declare function insertGalleryItem(
  db: GalleryDb,
  input: { mission: string; kind: string; title?: string; source?: string; image?: { bytes: Uint8Array; address: string }; by: GalleryItem['kept_by']; at?: string },
): { item: GalleryItem; fresh: boolean; error?: undefined } | { error: string; item?: undefined }
