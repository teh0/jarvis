import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * The kit's button (Discord's codes): one filled `primary` per area, `secondary` on a rule, `danger` only for what
 * destroys, `ghost` for a toolbar's word in the default ink, `quiet` for a toolbar's icon or word in the muted ink that
 * lights up under the pointer, `glyph` for a channel head's icon as Discord's (24 px, muted grey, the default ink under the
 * pointer, the strong one when its view is open — `aria-selected`, `aria-pressed` or an open popover —, no fill), `link` for a word inside a line. Radius 8, fixed heights, the focus ring of
 * `--border-focus`. A key cap inside the filled one takes a lighter well of its ink. All flat, as Linear's (2026-11-03):
 * a fill and a hairline, a step lighter under the pointer, a step darker held down; 32 px by default, the text at 13.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control whitespace-nowrap transition-[background-color,border-color,color,filter] duration-120 outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "border border-control-primary bg-control-primary font-medium text-control-primary hover:border-accent-hover hover:bg-accent-hover active:border-accent-pressed active:bg-accent-pressed [&_kbd]:border-transparent [&_kbd]:bg-current/12 [&_kbd]:text-current",
        secondary:
          "border border-subtle bg-control-secondary font-medium text-strong hover:border-normal hover:bg-hover active:bg-active",
        danger:
          "border border-danger/30 bg-danger/10 font-medium text-danger-text hover:bg-danger/15 active:bg-danger/20 focus-visible:ring-danger/30",
        ghost:
          "border border-transparent font-medium text-default hover:bg-hover active:bg-active",
        quiet:
          "border border-transparent font-medium text-muted hover:bg-hover hover:text-default active:bg-active",
        glyph:
          "rounded-xs border-0 font-medium text-muted hover:text-default aria-pressed:text-strong aria-selected:text-strong data-[state=open]:text-strong",
        link: "font-normal text-muted hover:text-default",
      },
      size: {
        md: "h-8 gap-1.5 px-3 text-sm has-[>svg]:px-2.5",
        xs: "h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-7 gap-1.5 px-2.5 text-sm has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 px-4 text-sm has-[>svg]:px-3",
        // Inside a line: no box of its own, the line's size and flow.
        inline: "inline-block gap-1 rounded-xs border-0 text-left whitespace-normal",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-md": "size-7",
        "icon-sm": "size-8",
        icon: "size-9",
        "icon-lg": "size-10",
        // A channel head's glyph: 24 px, as wide as what it holds (a count may follow it).
        glyph: "h-6 gap-1.5 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
