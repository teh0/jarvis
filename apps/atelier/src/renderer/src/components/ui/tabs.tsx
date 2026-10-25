"use client"

import * as React from "react"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

/**
 * shadcn's tabs, in Jarvis's look: a line of words over a hairline, the current one in ink and
 * underlined, the others grey — the arrows move between them (Radix). For a page's sections (a
 * project's page); the tabs of documents and sessions stay the dock's (close, split, right click).
 */
function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col", className)} {...props} />
}

function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("flex h-9 items-stretch gap-0.5 overflow-x-auto border-b", className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "group/tab -mb-px flex items-center border-b-2 border-transparent outline-none data-[state=active]:border-foreground",
        className
      )}
      {...props}
    >
      <span className="flex h-7 items-center gap-1.5 rounded-none px-2 text-ui text-muted-foreground group-hover/tab:bg-accent group-focus-visible/tab:ring-2 group-focus-visible/tab:ring-ring/50 group-data-[state=active]/tab:font-medium group-data-[state=active]/tab:text-foreground">
        {children}
      </span>
    </TabsPrimitive.Trigger>
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
