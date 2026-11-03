// A preview of a choice: a phone whose screens go by, drawn in grey blocks.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { QUESTION_PREVIEWS } from '../../../../shared/questionPreviews.mjs'

/** How long a screen stays before the next slides in. */
const SCREEN_MS = 1600

/**
 * The preview named (`questionPreviews.mjs`), in a phone: its screens one after the other, sliding in from the right
 * and starting again from the first; the dots under it say which one shows. Under reduced motion they change without
 * sliding. A name not in the catalogue draws nothing.
 */
export function PhonePreview({ name, className }: { name: string; className?: string }): React.JSX.Element | null {
  const entry = QUESTION_PREVIEWS[name]
  const screens = Array.isArray(entry) ? entry : null
  const [at, setAt] = useState(0)
  useEffect(() => {
    setAt(0)
    if (!screens || screens.length < 2) return
    const timer = setInterval(() => setAt((n) => (n + 1) % screens.length), SCREEN_MS)
    return () => clearInterval(timer)
  }, [name, screens])
  if (!screens) return null
  return (
    <div className={cn('flex flex-col items-center gap-2', className)} aria-hidden>
      <div className="relative aspect-[9/19] w-full rounded-card border border-strong bg-base-lower p-1.5">
        {/* The screens slide inside the phone's glass, never over its frame. */}
        <div className="h-full overflow-hidden rounded-control">
          <div className="flex h-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out" style={{ transform: `translateX(-${at * 100}%)` }}>
            {screens.map((blocks, k) => (
              <div key={k} className="flex h-full w-full shrink-0 flex-col gap-1.5 rounded-control bg-input px-2 pt-3 pb-2">
                {blocks.map((b, i) => (
                  <Block key={i} block={b} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex gap-1">
        {screens.map((_, k) => (
          <span key={k} className={cn('size-1 rounded-full', k === at ? 'bg-text-muted' : 'bg-text-faint/45')} />
        ))}
      </div>
    </div>
  )
}

const grey = 'bg-text-faint/18'

/** One block of a screen, by its name and its argument (`progress:2/3`). */
function Block({ block }: { block: string }): React.JSX.Element {
  const [kind, arg = ''] = block.split(':')
  const [n, of] = arg.split('/').map(Number)
  switch (kind) {
    case 'progress':
      return (
        <div className="flex gap-0.5">
          {Array.from({ length: of }, (_, k) => (
            <span key={k} className={cn('h-0.5 flex-1 rounded-full', k < n ? 'bg-accent' : grey)} />
          ))}
        </div>
      )
    case 'dots':
      return (
        <div className="flex justify-center gap-1">
          {Array.from({ length: of }, (_, k) => (
            <span key={k} className={cn('size-1 rounded-full', k === n ? 'bg-accent' : grey)} />
          ))}
        </div>
      )
    case 'search':
      return <span className={cn('h-3 rounded-full', grey)} />
    case 'hero':
      return <span className={cn('aspect-square w-full rounded-control', grey)} />
    case 'title':
      return <span className="mt-1 h-2 w-3/4 rounded-xs bg-text-faint/45" />
    case 'text':
      return (
        <span className="flex flex-col gap-1">
          <span className={cn('h-1 w-full rounded-xs', grey)} />
          <span className={cn('h-1 w-2/3 rounded-xs', grey)} />
        </span>
      )
    case 'choices':
      return (
        <span className="flex flex-col gap-1">
          {[0, 1, 2].map((k) => (
            <span key={k} className={cn('h-3.5 rounded-xs border', k === 1 ? 'border-accent bg-accent/15' : 'border-transparent bg-text-faint/18')} />
          ))}
        </span>
      )
    case 'chips':
      return (
        <span className="flex flex-wrap gap-1">
          {['w-6', 'w-9', 'w-5', 'w-8', 'w-7'].map((w, k) => (
            <span key={k} className={cn('h-2.5 rounded-full', w, k % 2 === 0 ? 'bg-accent/18' : grey)} />
          ))}
        </span>
      )
    case 'cards':
      return (
        <span className="grid grid-cols-2 gap-1">
          {[0, 1].map((k) => (
            <span key={k} className={cn('aspect-[3/4] rounded-control border', k === 0 ? 'border-accent bg-accent/15' : 'border-transparent bg-text-faint/18')} />
          ))}
        </span>
      )
    case 'grid':
      return (
        <span className="grid grid-cols-2 gap-1">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className={cn('aspect-square rounded-xs', grey)} />
          ))}
        </span>
      )
    case 'list':
      return (
        <span className="flex flex-col gap-1">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="flex items-center gap-1">
              <span className={cn('size-3 shrink-0 rounded-xs', grey)} />
              <span className={cn('h-1 flex-1 rounded-xs', grey)} />
            </span>
          ))}
        </span>
      )
    case 'check':
      return <span className="mx-auto size-7 rounded-full border-2 border-success bg-success/12" />
    case 'button':
      return <span className="h-3.5 rounded-xs bg-accent" />
    case 'link':
      return <span className={cn('mx-auto h-1 w-1/3 rounded-xs', grey)} />
    case 'tabs':
      return (
        <span className="flex justify-around border-t border-subtle pt-1.5">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className={cn('size-2 rounded-xs', k === 0 ? 'bg-accent' : grey)} />
          ))}
        </span>
      )
    case 'space':
      return <span className="flex-1" />
    default:
      return <span />
  }
}
