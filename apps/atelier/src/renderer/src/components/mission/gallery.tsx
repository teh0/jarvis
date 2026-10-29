import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { GalleryItem } from '../../../../shared/gallery.mjs'
import { Chart } from '@/components/content/chart'
import { Drawing, useMermaid } from '@/components/content/diagram'
import type { GalleryReach } from '@/components/content/keep'
import { headTime } from '@/components/conversation/blocks'
import { relativeTime } from '../../../../shared/format'
import { landOn } from '@/lib/landOn'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { ImagesFill, Trash2 } from '@/components/ui/icons'
import { MediaViewer, type Media } from '@/components/ui/media-viewer'
import { Pressable } from '@/components/ui/pressable'
import { Tooltip } from '@/components/ui/tooltip'
import { DesktopToast } from '@/components/ui/toast'

/** Keeping failed — a picture too big or out of reach, the base busy —: said in the kit's toast, the keep left undone. */
function keepFailed(): void {
  toast.custom((id) => <DesktopToast tone="attention" title={t('gallery.failed')} line={t('gallery.failedLine')} onOpen={() => toast.dismiss(id)} onClose={() => toast.dismiss(id)} />)
}

/** What makes a gallery another: its items, by id, in order (an item is never edited, only kept or removed). */
const signatureOf = (items: GalleryItem[]): string => items.map((x) => x.id).join(' ')

/**
 * A mission's gallery as its page holds it (Theo, 2026-10-29): what the person or its brain kept from the conversation,
 * read every few seconds — its brain keeps through the MCP server, in another process —, and the reach its
 * conversation gets to keep one more or take one back (content/keep.tsx). A reading that finds the same items leaves
 * the state as it was, so the page doesn't draw again every few seconds for nothing; a hidden window doesn't read, and
 * reads at once when it shows again.
 */
export function useGallery(mission: string): { items: GalleryItem[]; reach: GalleryReach } {
  const [items, setItems] = useState<GalleryItem[]>([])
  // What was last put in the state: compared outside React, a same reading never even asks it to draw again.
  const shown = useRef('')
  const read = useCallback(
    () =>
      window.atelier.mission.gallery(mission).then((next) => {
        const signature = signatureOf(next)
        if (signature === shown.current) return
        shown.current = signature
        setItems(next)
      }),
    [mission],
  )
  useEffect(() => {
    const tick = (): void => void (document.visibilityState !== 'hidden' && read())
    tick()
    const timer = setInterval(tick, 3000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [read])
  const reach = useMemo<GalleryReach>(
    () => ({
      kept: new Map(items.map((x) => [x.anchor, x.id])),
      keep: (m) =>
        void window.atelier.mission
          .keep({ mission, ...m })
          .then((r) => {
            if ('error' in r) keepFailed()
            return read()
          })
          .catch(keepFailed),
      unkeep: (id) => void window.atelier.mission.unkeep(id).then(read),
    }),
    [items, mission, read],
  )
  return { items, reach }
}

/** Where a kept picture is read from: the base, through Jarvis's protocol (main/index.ts). */
const imageOf = (x: GalleryItem): string => `atelier://gallery/${x.id}`

/** Who kept it and when, in a line: how long ago under its thumbnail (`short`), the day and the hour in the viewer. */
const momentOf = (x: GalleryItem, short = false): string =>
  t(x.kept_by === 'jarvis' ? 'gallery.byJarvis' : 'gallery.byYou', { when: short ? relativeTime(x.kept_at) : headTime(x.kept_at) })

/** Where the conversation shows it, when it still does: a media keeps its key there (`data-media`). */
const shownAt = (x: GalleryItem): HTMLElement | null => document.querySelector<HTMLElement>(`[data-media="${CSS.escape(x.anchor)}"]`)

/**
 * Which items the conversation still shows (`shownAt`): read when the items change, and again once the page changes
 * — a message drawn, a section scrolled into view, a summary that rewrote the thread —, at most every half second, so
 * a stream that writes every frame costs two readings a second. A reading that finds the same ones keeps the state as it was.
 */
function usePresent(items: GalleryItem[]): ReadonlySet<string> {
  const [present, setPresent] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    const check = (): void => {
      const next = new Set(items.filter((x) => shownAt(x)).map((x) => x.id))
      setPresent((now) => (now.size === next.size && [...next].every((id) => now.has(id)) ? now : next))
    }
    check()
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new MutationObserver(() => {
      timer ??= setTimeout(() => {
        timer = undefined
        check()
      }, 500)
    })
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [items])
  return present
}

/**
 * The gallery's pane: its items in a grid of thumbnails, the newest first — each its title, who kept it and when,
 * « Voir dans la conversation » while the conversation still shows it, and its removal —; a click opens it in large
 * in the app's one viewer, from where one goes through the others.
 */
export function MissionGallery({ items, reach }: { items: GalleryItem[]; reach: GalleryReach }): React.JSX.Element {
  const [shown, setShown] = useState<number | null>(null)
  const present = usePresent(items)
  if (items.length === 0) return <EmptyState icon={ImagesFill}>{t('gallery.empty')}</EmptyState>
  const media: Media[] = items.map((x) =>
    x.kind === 'image' ?
      { kind: 'image', src: imageOf(x), alt: x.title, title: x.title, caption: momentOf(x) }
    : { kind: 'drawing', alt: x.title, title: x.title, caption: momentOf(x), node: x.kind === 'diagram' ? <BigDiagram source={x.source} /> : <div className="w-reading"><Chart source={x.source} bare height={360} /></div> },
  )
  return (
    <div className="h-full overflow-y-auto">
      <ul className="grid grid-cols-2 gap-3 p-3">
        {items.map((x, k) => (
          <li key={x.id}>
            <Card tone="raised" className="group/tile flex flex-col overflow-hidden">
              <Pressable onClick={() => setShown(k)} aria-label={t('gallery.open', { title: x.title })} className="h-thumb w-full cursor-zoom-in border-b border-muted bg-input outline-none focus-visible:ring-2 focus-visible:ring-focus">
                <Thumb item={x} />
              </Pressable>
              <div className="flex min-w-0 items-start gap-2 py-2 pr-1.5 pl-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="line-clamp-2 text-sm font-medium text-default" title={x.title}>{x.title}</span>
                  <span className="truncate text-xs text-subtle" title={momentOf(x)}>{momentOf(x, true)}</span>
                  {present.has(x.id) && (
                    <Button variant="link" size="inline" type="button" onClick={() => {
                        const at = shownAt(x)
                        if (at) landOn(at, 'center')
                      }} className="mt-1 self-start text-xs">
                      {t('gallery.seeInConversation')}
                    </Button>
                  )}
                </div>
                <Tooltip label={t('gallery.remove')}>
                  <Button variant="quiet" size="icon-md" type="button" aria-label={t('gallery.remove')} onClick={() => reach.unkeep(x.id)} className="opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100">
                    <Trash2 className="size-3.5" />
                  </Button>
                </Tooltip>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <MediaViewer items={media} index={shown} onIndex={setShown} />
    </div>
  )
}

/** A kept item small, whole in its tile: a picture fitted, a diagram drawn again from its source, a chart's plot. */
function Thumb({ item: x }: { item: GalleryItem }): React.JSX.Element {
  return (
    <div className={cn('pointer-events-none flex size-full items-center justify-center', x.kind !== 'image' && 'p-3')}>
      {x.kind === 'image' ?
        <img src={imageOf(x)} alt={x.title} className="size-full object-contain" />
      : x.kind === 'diagram' ?
        <ThumbDiagram source={x.source} />
      : <div className="w-full"><Chart source={x.source} bare height={104} /></div>}
    </div>
  )
}

function ThumbDiagram({ source }: { source: string }): React.JSX.Element | null {
  const { svg } = useMermaid(source)
  return svg ? <div className="rich-thumb w-full"><Drawing svg={svg} /></div> : null
}

/** A kept diagram in the viewer, at the size the conversation's « Agrandir » gives it. */
function BigDiagram({ source }: { source: string }): React.JSX.Element | null {
  const { svg } = useMermaid(source)
  return svg ? <div className="rich-enlarged"><Drawing svg={svg} /></div> : null
}
