import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"

/**
 * The kit's card, as Discord's: its height said by its lightness, and by the relief's soft shadow. Three grounds: `sunken`, a step under the page with a soft rule (a thing to do from here);
 * `raised`, the page's lifted surface with a hairline (a document, a panel's frame); `top`, the brightest surface
 * without a rule (an embed in the conversation). A clickable card lifts one step under the pointer. The raised and the
 * top ones take the logo's relief, lifted (a rim of light, a soft shadow); the sunken one stays flat, as a list's ground.
 */
const TONE = {
  sunken: "border border-muted bg-input",
  raised: "relief-lifted border border-subtle bg-surface-high text-default",
  top: "relief-lifted bg-surface-highest",
} as const
const LIFT = {
  sunken: "hover:bg-surface-higher",
  raised: "hover:bg-surface-higher",
  top: "hover:bg-[color-mix(in_oklab,var(--bg-surface-highest),var(--text-strong)_4%)]",
} as const

type Tone = keyof typeof TONE

/** A card's classes, for an element that must stay its own (an article, a link). */
function cardClass(tone: Tone = "raised", interactive = false): string {
  return cn("rounded-card", TONE[tone], interactive && cn("transition-colors duration-120", LIFT[tone]))
}

function Card({
  tone = "raised",
  onClick,
  href,
  className,
  children,
}: {
  tone?: Tone
  onClick?: () => void
  href?: string
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  if (href)
    return (
      <a data-slot="card" href={href} className={cn(cardClass(tone, true), "no-underline", className)}>
        {children}
      </a>
    )
  if (onClick)
    return (
      <Pressable data-slot="card" onClick={onClick} className={cn(cardClass(tone, true), "text-left", className)}>
        {children}
      </Pressable>
    )
  return (
    <div data-slot="card" className={cn(cardClass(tone), className)}>
      {children}
    </div>
  )
}

export { Card, cardClass }
