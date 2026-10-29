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

export declare function mediaKey(content: string): string
export declare function imageTypeOf(bytes: ArrayLike<number> | null | undefined): '' | 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
export declare function checkGalleryItem(input: { kind: string; title?: string; source?: string }): { kind: GalleryKind; title: string; source: string; error?: undefined } | { error: string; kind?: undefined }
