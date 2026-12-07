// Keeping a media of a mission's conversation in its gallery: the action under the pointer, and what it reads.
import { createContext, useContext, useMemo } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { anchorOf, type GalleryKind } from '../../../../shared/gallery.mjs'
import { Bookmark, BookmarkFilled, Download } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'
import { HeadButton } from '@/components/content/figure'
import { tell } from '@/components/canvas/exportActions'

/** A media of the conversation as it would be kept: a diagram or a chart by its source, a picture by where it was shown. */
export type KeptMedia = { kind: GalleryKind; title: string; source?: string; src?: string }

/**
 * A mission's gallery as its conversation reaches it (mission/gallery.tsx provides it): what is kept, by the media's key
 * (`keyOf`) to its item, keeping one, and taking one back. None outside a mission: nothing to keep there.
 */
export type GalleryReach = { kept: Map<string, string>; keep: (m: KeptMedia) => void; unkeep: (id: string) => void }
export const GalleryContext = createContext<GalleryReach | null>(null)

/**
 * The keys already worked out, by what the media shows: a picture by its address, a drawing by its source. A pasted
 * picture is a data URL of several megabytes and hashing it walks all of it, while the thread draws again on every
 * frame Jarvis writes and a mission's page every second: each media is hashed once, then found here. Emptied when full
 * rather than ordered by use, as a conversation shows far fewer media than this.
 */
const KNOWN_KEYS = { image: new Map<string, string>(), source: new Map<string, string>() }
const MAX_KNOWN_KEYS = 256

/** What the conversation knows a media by, the same key the gallery keeps (shared/gallery.mjs, `anchorOf`). */
export function keyOf(m: Pick<KeptMedia, 'kind' | 'source' | 'src'>): string {
  const image = m.kind === 'image'
  const content = (image ? m.src : m.source) ?? ''
  const known = image ? KNOWN_KEYS.image : KNOWN_KEYS.source
  let key = known.get(content)
  if (key === undefined) {
    if (known.size >= MAX_KNOWN_KEYS) known.clear()
    key = anchorOf(m.kind, content)
    known.set(content, key)
  }
  return key
}

/** A diagram's title when its source gives one (`title: …` in its front matter, or a `title …` line), else its kind's word. */
export function diagramTitle(code: string): string {
  return /^\s*title:?\s+(.+)$/m.exec(code)?.[1]?.trim() || t('gallery.kind.diagram')
}

/**
 * « Garder dans la galerie », beside a media's other actions under the pointer: in a drawing's head (`head`) as its
 * other buttons, on a picture's corner as a small plate; pressed once kept, a click then takes it back.
 */
export function KeepButton({ media, anchor, head = false, className }: { media: KeptMedia; anchor: string; head?: boolean; className?: string }): React.JSX.Element | null {
  const gallery = useContext(GalleryContext)
  if (!gallery) return null
  const id = gallery.kept.get(anchor)
  const toggle = (): void => (id ? gallery.unkeep(id) : gallery.keep(media))
  const label = t(id ? 'gallery.kept' : 'gallery.keep')
  if (head) return <HeadButton on={!!id} onClick={toggle} icon={id ? BookmarkFilled : Bookmark} label={t(id ? 'gallery.keptShort' : 'gallery.keepShort')} />
  return (
    <Tooltip label={label}>
      <Button variant="secondary" size="icon-md" type="button" aria-label={label} aria-pressed={!!id} onClick={toggle} className={cn('rich-keep', className)}>
        {id ? <BookmarkFilled className="size-3.5" /> : <Bookmark className="size-3.5" />}
      </Button>
    </Tooltip>
  )
}

/**
 * « Télécharger », on a picture's corner under the pointer: its bytes read where it was shown and saved where the Mac's
 * save dialog says (main/index.ts, `picture:save`); saved, a toast whose click shows it in the Finder.
 */
export function DownloadButton({ src, title }: { src: string; title: string }): React.JSX.Element {
  const label = t('chatView.download')
  const save = async (): Promise<void> => {
    const r = await window.atelier.savePicture(src, title).catch((e: unknown) => ({ error: String(e) }))
    if ('saved' in r) tell(t('chatView.downloaded'), r.saved.split('/').pop() ?? r.saved, 'success', () => window.atelier.revealInFinder(r.saved))
    else if ('error' in r) tell(t('chatView.downloadFailed'), r.error, 'attention')
  }
  return (
    <Tooltip label={label}>
      <Button variant="secondary" size="icon-md" type="button" aria-label={label} onClick={() => void save()}>
        <Download className="size-3.5" />
      </Button>
    </Tooltip>
  )
}

/**
 * A picture in the thread: a click opens it in large (`onOpen`, the caller's viewer); on its corner under the pointer,
 * « Télécharger » and « Garder dans la galerie »; known by its address, for the gallery to find it again (`data-media`).
 */
export function ThreadImage({ src, alt, title, onOpen, className }: { src: string; alt: string; title: string; onOpen: () => void; className?: string }): React.JSX.Element {
  const media: KeptMedia = { kind: 'image', title, src }
  const anchor = useMemo(() => keyOf({ kind: 'image', src }), [src])
  return (
    <span data-media={anchor} className="group/media relative inline-block max-w-full align-top">
      <Pressable onClick={onOpen} title={t('chatView.enlarge')} className="block max-w-full cursor-zoom-in rounded-card">
        <img src={src} alt={alt} className={className} />
      </Pressable>
      <span className="absolute top-2 right-2 flex gap-1.5 opacity-0 group-hover/media:opacity-100 focus-within:opacity-100 has-[[aria-pressed=true]]:opacity-100">
        <DownloadButton src={src} title={title} />
        <KeepButton media={media} anchor={anchor} />
      </span>
    </span>
  )
}
