"use client"

import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

/**
 * shadcn's tabs in Jarvis's look (langage.md, « Jarvis OS »): quiet text tabs on one rule, the active one in the strong
 * ink with a 1 px underline, the others grey and lit in 120 ms under the pointer — the arrows move between them
 * (Radix). For a window's sections; the tabs of documents and sessions stay the dock's (close, split, right click).
 */
function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col", className)} {...props} />
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("bureau-onglets-texte flex h-9 shrink-0 items-stretch gap-1 overflow-x-auto px-2", className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn("bureau-onglet-texte flex shrink-0 items-center px-2.5 text-body outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/50", className)}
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
