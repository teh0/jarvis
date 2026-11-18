// A card of the Design page's index — a deliverable, a Figma file, the notes —, as the scenes' living card, and the
// arrows that walk from one to the next.
import { useRef, useState } from 'react'
import { cn } from 'cn'
import { ArrowRight } from '@/components/ui/icons'
import { LiveCard } from '@/components/ui/scene'
import { DeliverableArt } from './deliverableArt'
import './designIndex.css'

/** The index's rows of cards: as many as fit, 240 px at least. */
export const INDEX_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4'

/** How long a picture's story lasts: the pointer coming back after it plays it again. */
const STORY_MS = 2600

/**
 * What a card's frame shows: its picture (`dashed`: what it stands for is gone), its files' names, or the picture of
 * what it will be — still and faded when it was left out (`skipped`).
 */
export type Frame = { picture: React.ReactNode; dashed?: boolean } | { files: string[] } | { art: string | undefined; skipped?: boolean }

/**
 * A card of the index (Theo, 2026-11-18, the scenes' pass): its frame a step under the card — its picture, its files'
 * names, or, while it is to do, the small picture of what it will be, told as the card comes and again under the
 * pointer —; under it its name, its arrow coming under the pointer, and a line or two (its state's dot and word, a
 * note). The scene's living card: one click opens it; its light, rim and tilt under the pointer or the focus.
 */
export function IndexCard({ frame, name, quiet = false, lines, title, onOpen }: { frame: Frame; name: string; quiet?: boolean; lines: React.ReactNode; title?: string; onOpen: () => void }): React.JSX.Element {
  const [round, setRound] = useState(0)
  const played = useRef(Date.now())
  // Under the pointer once its story is over, the picture tells it again, at once.
  const again = (): void => {
    if (!('art' in frame) || frame.skipped || Date.now() - played.current < STORY_MS) return
    played.current = Date.now()
    setRound((r) => r + 1)
  }
  return (
    <LiveCard data-index-card onClick={onOpen} onPointerEnter={again} title={title} className="flex min-w-0 flex-col">
      <span
        className={cn('index-frame', 'picture' in frame && frame.dashed && 'border border-dashed border-normal')}
        data-todo={'art' in frame || undefined}
        data-skipped={('art' in frame && frame.skipped) || undefined}
      >
        {'picture' in frame && frame.picture}
        {'art' in frame && <DeliverableArt key={round} art={frame.art} again={round > 0} />}
        {'files' in frame && (
          <span className="flex flex-col gap-1 p-3">
            {frame.files.slice(0, 6).map((f) => (
              <span key={f} className="truncate font-mono text-xs text-faint">
                {f}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1 px-3 pt-2.5 pb-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn('min-w-0 flex-1 truncate text-sm font-medium', quiet ? 'text-muted' : 'text-strong')}>{name}</span>
          <ArrowRight className="scene-go size-3.5 shrink-0 text-default" aria-hidden />
        </span>
        {lines}
      </span>
    </LiveCard>
  )
}

/**
 * The arrows between the cards (`data-index-card`) inside the element listening, Enter opening the one focused as any button: ← → the one
 * before or after in reading order, ↑ ↓ the nearest in the row above or below.
 */
export function walkCards(e: React.KeyboardEvent<HTMLElement>): void {
  const from = (e.target as HTMLElement).closest<HTMLElement>('[data-index-card]')
  if (!from || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  const cards = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-index-card]')]
  const k = cards.indexOf(from)
  let to: HTMLElement | undefined
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') to = cards[k + (e.key === 'ArrowRight' ? 1 : -1)]
  else {
    const r = from.getBoundingClientRect()
    const down = e.key === 'ArrowDown'
    const rows = cards.map((c) => ({ c, b: c.getBoundingClientRect() })).filter(({ b }) => (down ? b.top > r.bottom - 4 : b.bottom < r.top + 4))
    const row = down ? Math.min(...rows.map(({ b }) => b.top)) : Math.max(...rows.map(({ b }) => b.top))
    const mid = r.left + r.width / 2
    to = rows
      .filter(({ b }) => Math.abs(b.top - row) < 4)
      .sort((a, b) => Math.abs(a.b.left + a.b.width / 2 - mid) - Math.abs(b.b.left + b.b.width / 2 - mid))[0]?.c
  }
  if (!to) return
  e.preventDefault()
  to.focus()
}
