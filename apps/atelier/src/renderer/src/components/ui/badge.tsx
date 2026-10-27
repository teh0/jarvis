import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[var(--radius-xs)] border border-transparent px-2 py-0.5 text-small font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-focus focus-visible:ring-[3px] focus-visible:ring-focus/50 aria-invalid:border-danger aria-invalid:ring-danger/20 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-control-primary text-on-accent [a&]:hover:bg-control-primary/90",
        secondary:
          "bg-surface-highest text-strong [a&]:hover:bg-surface-highest/90",
        destructive:
          "bg-danger text-on-accent focus-visible:ring-danger/20 [a&]:hover:bg-danger/90",
        outline:
          "border-subtle text-default [a&]:hover:bg-hover [a&]:hover:text-default",
        ghost: "[a&]:hover:bg-hover [a&]:hover:text-default",
        link: "text-strong underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
