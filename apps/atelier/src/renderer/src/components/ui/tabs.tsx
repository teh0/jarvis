"use client"

import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

/**
 * shadcn's tabs in the bureau's look (langage.md, « Le bureau »): raised tabs of the time, the selected one joined to
 * its page — the arrows move between them (Radix). For a page's sections (a project's page); the tabs of documents
 * and sessions stay the dock's (close, split, right click).
 */
function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col", className)} {...props} />
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("bureau-onglets flex h-8 items-end gap-0.5 overflow-x-auto px-2", className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn("bureau-onglet flex h-7 shrink-0 items-center px-3 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/50", className)}
      {...props}
    >
      <span className="flex items-center gap-1.5">{children}</span>
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
