import { useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { stillMotion } from '@/components/ui/scene'
import './selection-plate.css'

/** How long the plate takes to slide from one row to the next (the glide tabs' own). */
const SLIDE_MS = 320

/**
 * The selection's one ground in a list that is always on screen (the sidebar, the ⌘K's results, the taskbar's tabs), as
 * the glide tabs' plate (tabs.tsx): it lies under the first element of its parent that `selector` finds, and slides to
 * the next one chosen, the rows themselves dropping their own ground (`data-plated`). When the list only moves under
 * it — a project unfolding above, an item arriving, the window resized —, it follows at once. Its parent must be
 * `relative isolate`. Watched, not polled: nothing runs at rest; still under reduced motion. `ground`: the selection's
 * (a list's chosen row) or the pressed one (a menu's lit row, the ⌘K's). `children`: what the plate carries (the
 * taskbar's underline).
 */
export function SelectionPlate({
  selector = '[aria-current="page"]',
  ground = 'selected',
  className,
  children,
}: {
  selector?: string
  ground?: 'selected' | 'active'
  className?: string
  children?: React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const plate = ref.current
    const box = plate?.parentElement
    if (!plate || !box) return
    let on: HTMLElement | null = null
    let until = 0
    let frame = 0
    const place = (): void => {
      frame = 0
      const found = box.querySelector<HTMLElement>(selector)
      const target = found && found.getClientRects().length > 0 ? found : null
      if (target !== on) {
        on?.removeAttribute('data-plated')
        target?.setAttribute('data-plated', '')
        // A move from one row to another slides; the first placing, and a list that only moves under it, do not.
        if (on && target && !stillMotion()) until = performance.now() + SLIDE_MS
        on = target
      }
      if (performance.now() < until) plate.setAttribute('data-slide', '')
      else plate.removeAttribute('data-slide')
      if (!target) return void (plate.style.opacity = '0')
      const [x, y] = offsetIn(target, box)
      plate.style.width = `${target.offsetWidth}px`
      plate.style.height = `${target.offsetHeight}px`
      plate.style.transform = `translate(${x}px, ${y}px)`
      plate.style.opacity = '1'
    }
    const soon = (): void => void (frame ||= requestAnimationFrame(place))
    place()
    // What changes it: the chosen row (its attribute), rows coming and going, and anything that resizes in the list.
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(soon)
    const watchSizes = (): void => {
      if (!sizes) return
      sizes.disconnect()
      sizes.observe(box)
      for (const child of box.children) if (child !== plate) sizes.observe(child)
    }
    watchSizes()
    const changes = new MutationObserver((records) => {
      if (records.some((x) => x.type === 'childList' && x.target === box)) watchSizes()
      soon()
    })
    changes.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'data-selected'] })
    return () => {
      cancelAnimationFrame(frame)
      changes.disconnect()
      sizes?.disconnect()
      on?.removeAttribute('data-plated')
    }
  }, [selector])
  return (
    <span ref={ref} aria-hidden data-slot="selection-plate" data-ground={ground} className={cn('selection-plate', className)}>
      {children}
    </span>
  )
}

/**
 * Where `el` stands in `box`, in the layout's own pixels: by the offsets, so a list being scaled (the ⌘K coming in) or
 * scrolled does not throw the plate off; by the boxes on screen when `box` is not on its way up.
 */
function offsetIn(el: HTMLElement, box: HTMLElement): [number, number] {
  let x = 0
  let y = 0
  for (let at: HTMLElement | null = el; at && at !== box; at = at.offsetParent as HTMLElement | null) {
    if (!at.offsetParent) {
      const b = box.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return [r.left - b.left - box.clientLeft + box.scrollLeft, r.top - b.top - box.clientTop + box.scrollTop]
    }
    x += at.offsetLeft
    y += at.offsetTop
    if (at.offsetParent !== box) {
      x += (at.offsetParent as HTMLElement).clientLeft
      y += (at.offsetParent as HTMLElement).clientTop
    }
  }
  return [x, y]
}
