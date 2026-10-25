import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--bureau-r-controle)] text-ui font-medium whitespace-nowrap transition-[background-color,border-color,color,filter] duration-120 outline-none focus-visible:border-[var(--bureau-filet-focus)] focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // The bureau's buttons (langage.md, « Jarvis OS »): flat, a rule; the main one solid blue, the only filled one.
        default:
          "border border-[var(--bureau-bouton-principal-bord)] bg-[image:var(--bureau-bouton-principal)] text-[var(--bureau-sur-couleur)] [text-shadow:var(--bureau-ombre-texte-bouton)] hover:brightness-105",
        // Red, only for what destroys.
        destructive:
          "border border-[var(--bureau-bouton-danger-bord)] bg-[image:var(--bureau-bouton-danger)] text-[var(--bureau-sur-couleur)] [text-shadow:var(--bureau-ombre-texte-bouton)] hover:brightness-105 focus-visible:ring-etat-danger/30",
        outline:
          "border border-[var(--bureau-filet-fort)] bg-[image:var(--bureau-bouton)] font-normal text-[var(--bureau-encre-bouton)] hover:border-[var(--bureau-bord-survol)]",
        secondary:
          "border border-[var(--bureau-filet-fort)] bg-[image:var(--bureau-bouton)] font-normal text-[var(--bureau-encre-bouton)] hover:border-[var(--bureau-bord-survol)]",
        // A toolbar's: nothing until hovered, then the quiet hover ground.
        ghost:
          "border border-transparent text-[var(--bureau-encre)] hover:bg-[var(--bureau-survol)]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 px-2 text-note has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        // 28 px: a toolbar's icon (the browser's, the tabs' bar)
        "icon-md": "size-7 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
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
