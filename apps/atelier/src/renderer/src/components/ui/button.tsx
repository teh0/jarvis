import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-md)] text-body font-medium whitespace-nowrap transition-[background-color,border-color,color,filter] duration-120 outline-none focus-visible:border-active focus-visible:ring-2 focus-visible:ring-focus/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // The bureau's buttons (langage.md, « Jarvis OS »): flat, a rule; the main one filled with the ink, the only filled one.
        default:
          "border border-control-primary bg-control-primary text-control-primary hover:brightness-90",
        // Red, only for what destroys.
        destructive:
          "border border-danger/40 bg-danger/10 text-danger-text hover:brightness-105 focus-visible:ring-danger/30",
        outline:
          "border border-strong bg-control-secondary font-normal text-strong hover:border-active",
        secondary:
          "border border-strong bg-control-secondary font-normal text-strong hover:border-active",
        // A toolbar's: nothing until hovered, then the quiet hover ground.
        ghost:
          "border border-transparent text-default hover:bg-hover",
        link: "text-strong underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-7 gap-1.5 px-2.5 text-small has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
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
