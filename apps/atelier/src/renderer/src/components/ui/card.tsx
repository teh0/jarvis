import * as React from "react"
import { cn } from "cn"
import { Pressable } from "@/components/ui/pressable"
import type { Phase } from "@/components/ui/row"
import "./skin.css"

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

/** The same lift when the card is pressed through its cover (`label`): read from the cover's hover. */
const LIFT_COVER = {
  sunken: "has-[>[data-slot=card-cover]:hover]:bg-surface-higher",
  raised: "has-[>[data-slot=card-cover]:hover]:bg-surface-higher",
  // The brightest ground has no step above it to lift to, through a cover.
  top: "",
} as const

type Tone = keyof typeof TONE
/** A card's skin, as the row's: what waits on you (a faint amber wash, still), or a phase at work (a faint wash of its colour, and its band of light crossing it, skin.css). */
type CardSkin = "attention" | Phase

/** A card's classes, for an element that must stay its own (an article, a link). */
function cardClass(tone: Tone = "raised", interactive = false): string {
  return cn("rounded-card", TONE[tone], interactive && cn("transition-colors duration-120", LIFT[tone]))
}

/**
 * `skin` washes the card in its state's colour (skin.css). `label` with `onClick` makes the whole card pressable while
 * it holds buttons of its own: a cover button named `label` spread under its content (no button inside a button), the
 * content letting the pointer through to it but for its own buttons and links, which stand above it.
 */
function Card({
  tone = "raised",
  skin,
  onClick,
  label,
  href,
  className,
  children,
}: {
  tone?: Tone
  skin?: CardSkin
  onClick?: () => void
  /** the cover's accessible name, for a clickable card that holds buttons */
  label?: string
  href?: string
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  const skinned = skin && cn("skin-tint", skin !== "attention" && "skin-sweep")
  if (href)
    return (
      <a data-slot="card" data-skin={skin} href={href} className={cn(cardClass(tone, true), skinned, "no-underline", className)}>
        {children}
      </a>
    )
  if (onClick && label)
    return (
      <div data-slot="card" data-skin={skin} className={cn(cardClass(tone), "relative transition-colors duration-120", LIFT_COVER[tone], skinned, className)}>
        <Pressable data-slot="card-cover" aria-label={label} onClick={onClick} className="absolute inset-0 rounded-card outline-none focus-visible:ring-2 focus-visible:ring-focus" />
        <div className="pointer-events-none relative [&_a]:pointer-events-auto [&_button]:pointer-events-auto">{children}</div>
      </div>
    )
  if (onClick)
    return (
      <Pressable data-slot="card" data-skin={skin} onClick={onClick} className={cn(cardClass(tone, true), skinned, "text-left", className)}>
        {children}
      </Pressable>
    )
  return (
    <div data-slot="card" data-skin={skin} className={cn(cardClass(tone), skinned, className)}>
      {children}
    </div>
  )
}

export { Card, cardClass }
