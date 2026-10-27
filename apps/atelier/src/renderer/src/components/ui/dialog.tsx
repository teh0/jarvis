import * as React from "react"
import { cn } from "cn"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { X } from "@/components/design/icons"
import { t } from "../../../../shared/i18n"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-scrim/83 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

/** The × that closes a dialog, a quiet icon button: its meaning in its label and tooltip (Échap closes it too). */
function DialogCloseButton({ className }: { className?: string }) {
  return (
    <DialogPrimitive.Close asChild>
      <Button variant="ghost" size="icon-sm" aria-label={t("common.close")} title={`${t("common.close")}  (Esc)`} className={cn("text-muted hover:text-strong", className)}>
        <X className="size-4" />
      </Button>
    </DialogPrimitive.Close>
  )
}

const FRAME =
  "bureau-dialogue fixed top-[50%] left-[50%] z-50 w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] text-default duration-150 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg"

/**
 * A dialog, framed as Discord's: one surface, its radius and shadow, no title bar. `heading`: its title at the top
 * left and the × at the top right on one row, the content under them in a body whose classes are `bodyClassName`;
 * without it, the × alone at the top right over the content.
 */
function DialogContent({
  className,
  children,
  showCloseButton = true,
  heading,
  bodyClassName,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  heading?: React.ReactNode
  bodyClassName?: string
}) {
  if (heading)
    return (
      <DialogPortal data-slot="dialog-portal">
        <DialogOverlay />
        <DialogPrimitive.Content data-slot="dialog-content" className={cn(FRAME, "flex flex-col", className)} {...props}>
          <div className="flex shrink-0 items-center gap-3 pt-4 pr-3 pl-5">
            <span className="min-w-0 flex-1 truncate text-heading font-semibold text-default">{heading}</span>
            {showCloseButton && <DialogCloseButton className="-my-1" />}
          </div>
          <div className={cn("grid gap-4 px-5 pt-3 pb-5", bodyClassName)}>{children}</div>
        </DialogPrimitive.Content>
      </DialogPortal>
    )
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content data-slot="dialog-content" className={cn(FRAME, "grid gap-4 p-5", className)} {...props}>
        {children}
        {showCloseButton && <DialogCloseButton className="absolute top-3 right-3" />}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

/** Where a modal is drawn: inside the shell (`.bureau`), so its tokens hold; anywhere else, over the page. */
function shellRoot(): HTMLElement | undefined {
  return typeof document === "undefined" ? undefined : (document.querySelector<HTMLElement>(".bureau") ?? undefined)
}

const SHEET =
  "fixed top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-card border border-muted bg-base-low shadow-low outline-none duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"

/**
 * A large modal over the window, as Discord's settings (GLOSSARY.md): the veil and one surface on the window's
 * ground, its size given by the screen (`className`). Échap, a click on the veil or the screen's × closes it.
 * `title`: what a screen reader names it, when the screen draws no title of its own (`DialogTitle` then). `above`:
 * over another modal (a question asked while the settings are open).
 */
function DialogSheet({
  className,
  children,
  container,
  title,
  above = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  container?: HTMLElement | null
  title?: React.ReactNode
  above?: boolean
}) {
  return (
    <DialogPortal container={container ?? shellRoot()}>
      <DialogOverlay className={cn("bg-scrim", above ? "z-50" : "z-40")} />
      <DialogPrimitive.Content aria-describedby={undefined} className={cn(SHEET, above ? "z-50" : "z-40", className)} {...props}>
        {title !== undefined && <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>}
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

/**
 * A picture in full over everything, as Discord's: the page dimmed under it, a click anywhere or Échap closes it.
 * `label`: what a screen reader names it.
 */
function Lightbox({ label, onClose, children, className }: { label: string; onClose: () => void; children: React.ReactNode; className?: string }) {
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPortal container={shellRoot()}>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-frame/80 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onClick={onClose}
          className={cn("fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center p-10 outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0", className)}
        >
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 pr-10 text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-row items-center justify-end gap-2 pt-1",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="ghost" size="sm">{t("common.cancel")}</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-heading font-semibold text-default", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-body text-muted", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogSheet,
  Lightbox,
}
