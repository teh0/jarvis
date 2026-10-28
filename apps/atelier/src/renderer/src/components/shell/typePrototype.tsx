import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { ChevronRight } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'

/*
 * PROTOTYPE (development only): the message text in five variants, side by side in the real app (Theo, 2026-10-28: "our
 * text is less pleasant to read than Discord's, but I couldn't say why"). A pill at the bottom, clearly not part of the
 * design, picks one; ← and → step through them when no field has the focus. The choice is a class on <html>
 * (`proto-type-a…e`), remembered by this machine; its styles are in typePrototype.css.
 */

const VARIANTS = ['a', 'b', 'c', 'd', 'e'] as const
type Variant = (typeof VARIANTS)[number]
const KEY = 'atelier.prototype.typeVariant'

function stored(): Variant {
  try {
    const v = localStorage.getItem(KEY)
    return (VARIANTS as readonly string[]).includes(v ?? '') ? (v as Variant) : 'a'
  } catch {
    return 'a'
  }
}

const show = (v: Variant): void => {
  for (const x of VARIANTS) document.documentElement.classList.toggle(`proto-type-${x}`, x === v)
}

/** Focus in something one types into: the arrows are its own. */
const typing = (el: EventTarget | null): boolean => el instanceof HTMLElement && (el.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

export function TypePrototypePill(): React.JSX.Element {
  const [variant, setVariant] = useState<Variant>(stored)
  const step = (by: number): void => setVariant((v) => VARIANTS[(VARIANTS.indexOf(v) + by + VARIANTS.length) % VARIANTS.length])

  useEffect(() => {
    show(variant)
    try {
      localStorage.setItem(KEY, variant)
    } catch {
      // private storage: the choice lasts the window
    }
  }, [variant])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (typing(e.target) || typing(document.activeElement) || document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      role="toolbar"
      aria-label={t('typePrototype.label')}
      className="fixed bottom-1.5 left-1/2 z-50 flex h-8 -translate-x-1/2 items-center gap-0.5 rounded-full border-2 border-warning bg-text-strong pr-1 pl-3 text-xs text-bg-base-lowest shadow-float select-none"
    >
      <span className="mr-1.5 font-medium">{t('typePrototype.label')}</span>
      <Button variant="link" size="icon-xs" type="button" aria-label={t('typePrototype.previous')} onClick={() => step(-1)} className="rounded-full text-bg-base-lowest hover:bg-bg-base-lowest/10 hover:text-bg-base-lowest">
        <ChevronRight className="rotate-180" />
      </Button>
      {VARIANTS.map((v) => (
        <Tooltip key={v} side="top" label={t(`typePrototype.variant.${v}`)}>
          <Button
            variant="link"
            size="icon-xs"
            type="button"
            aria-pressed={v === variant}
            onClick={() => setVariant(v)}
            className={cn('rounded-full font-mono text-xs font-medium', v === variant ? 'bg-bg-base-lowest text-strong hover:text-strong' : 'text-bg-base-lowest hover:bg-bg-base-lowest/10 hover:text-bg-base-lowest')}
          >
            {v.toUpperCase()}
          </Button>
        </Tooltip>
      ))}
      <Button variant="link" size="icon-xs" type="button" aria-label={t('typePrototype.next')} onClick={() => step(1)} className="rounded-full text-bg-base-lowest hover:bg-bg-base-lowest/10 hover:text-bg-base-lowest">
        <ChevronRight />
      </Button>
    </div>
  )
}
