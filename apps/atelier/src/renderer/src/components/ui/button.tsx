import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[3px] text-[12.5px] font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // The bureau's buttons (langage.md, « Le bureau »): glossy, the gradient cut at mid-height. The main one blue.
        default:
          "border border-[#1d4f99] bg-[linear-gradient(#8cc0f5,#3d84e8_50%,#2a6fd6_51%,#4a8fe8)] text-white [text-shadow:0_1px_0_rgb(0_0_0/0.25)] hover:brightness-105",
        // Red, only for what destroys.
        destructive:
          "border border-[#b5402a] bg-[linear-gradient(#f6b7ae,#e0654b_50%,#d4472d_51%,#e05a40)] text-white [text-shadow:0_1px_0_rgb(0_0_0/0.25)] hover:brightness-105 focus-visible:ring-etat-danger/30",
        outline:
          "border border-[#9fbbd9] bg-[linear-gradient(#ffffff,#e2edf9_50%,#d2e3f5_51%,#e4eefa)] font-normal text-[#234] hover:border-[#6f9fd4]",
        secondary:
          "border border-[#9fbbd9] bg-[linear-gradient(#ffffff,#e2edf9_50%,#d2e3f5_51%,#e4eefa)] font-normal text-[#234] hover:border-[#6f9fd4]",
        // A toolbar's: nothing until hovered.
        ghost:
          "border border-transparent hover:border-[#a9c6e6] hover:bg-[linear-gradient(#ffffff,#e3eefa)]",
        link: "text-primary underline-offset-4 hover:underline",
        // Le bureau (langage.md, 2026-10-23): a glossy « gel » button, its gradient cut at mid-height.
        gel:
          "rounded-[3px] border border-[#9fbbd9] bg-[linear-gradient(#ffffff,#e2edf9_50%,#d2e3f5_51%,#e4eefa)] font-normal text-[#234] hover:border-[#6f9fd4] hover:bg-[linear-gradient(#ffffff,#d9eafc_50%,#c3dcf6_51%,#d8e8fb)]",
        "gel-vert":
          "rounded-[3px] border border-[#4f9a3c] bg-[linear-gradient(#8fd579,#4fae3a_50%,#3d9a2a_51%,#59b544)] font-semibold text-white [text-shadow:0_1px_0_rgb(0_0_0/0.25)] hover:brightness-105",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 px-2 text-[11.5px] has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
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
