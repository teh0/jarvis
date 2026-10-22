import { useState } from 'react'
import { Check, Columns2, Plus, RotateCcw, Square, X, type LucideIcon } from '@/components/design/icons'
import { cn } from 'cn'
import type { StateName } from '@/components/design/state'
import { TabNotice } from '@/components/design/tabNotice'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { Shortcut } from '@/components/design/misc'
import { t } from '../../shared/i18n'

/** A view of a pane: its id, as the screen that shows it names it. */
export type View = string
/** A pane: its tabs, in order, and the one in front. */
export type Pane = { tabs: View[]; active: View }

/**
 * Tabs and their dock, WebStorm / VS Code style: these components show a pane and report the
 * gestures; the screen that holds them decides.
 * See docs/design/langage.md, « Onglets et dock ».
 */

/** The data type of a dragged view: a tab, or a dock icon. */
export const DRAG_TYPE = 'application/x-atelier-vue'

/** One entry of a view's right-click menu. */
export type MenuEntry = {
  key: string
  name: string
  Icon: LucideIcon
  shortcut?: string
  /** greyed out: it would close everything, or there is nothing to do */
  disabled?: boolean
  run: () => void
}

/**
 * The right-click menu of a tab or a view icon, WebStorm style:
 * groups separated by a rule, the shortcut on the right when there is one.
 * That is where you find « Scinder à droite » without knowing ⌘\.
 */
export function ViewMenu({
  sections,
  children,
}: {
  sections: MenuEntry[][]
  children: React.ReactElement
}): React.JSX.Element {
  const l = sections.filter((x) => x.length > 0)
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        {l.map((section, i) => (
          <div key={i}>
            {i > 0 && <ContextMenuSeparator />}
            {section.map((e) => (
              <ContextMenuItem key={e.key} disabled={e.disabled} onSelect={e.run}>
                <e.Icon className="size-3.5" />
                <span className="min-w-0 flex-1 truncate">{e.name}</span>
                {e.shortcut && <Shortcut keys={e.shortcut} className="text-muted-foreground" />}
              </ContextMenuItem>
            ))}
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** What it takes to show a view in a tab or in the « + » menu. */
export type ViewDef = {
  id: View
  name: string
  Icon: LucideIcon
  /** ⌥2 for the plan… */
  shortcut?: string
  /** no content yet: the tab is dimmed, not hidden */
  dimmed?: boolean
  /** the state of what the view shows (the demo), as an icon only */
  badge?: React.ReactNode
  /** something to do in it: a dot under its name (components/design/tabNotice) */
  notice?: StateName
  /** the view stays mounted while it is open: a web page keeps its history */
  keepMounted?: boolean
  /** « documents » or « outils », to sort the « + » menu */
  category: 'document' | 'tool' | 'preview'
}

// ── The dock ────────────────────────────────────────────────────────────────

export type Tool = {
  key: string
  name: string
  Icon: LucideIcon
  shortcut?: string
  /** a view of this tool is open: a discreet dot */
  isOpen: boolean
  /** it is in front, in the pane that has focus */
  inFront: boolean
  open: () => void
  /** the view placed by dragging the icon onto an edge */
  view: View
  /** the right-click menu */
  menu: MenuEntry[][]
}

/**
 * The dock: the ticket's views in a floating pill, centred at the bottom of
 * the work area. The sidebar is the reference navigation and never changes;
 * whatever depends on the open ticket lives INSIDE the ticket's screen.
 * It hides nothing: the screen reserves it its own strip, below the content.
 * When split, one dock for both, opening in the pane that has focus.
 * Compact when the area is too short (session enlarged): smaller buttons.
 */
export function Dock({
  documents,
  tools,
  setDragging,
  compact,
}: {
  documents: Tool[]
  tools: Tool[]
  setDragging: (dragging: boolean) => void
  compact?: boolean
}): React.JSX.Element {
  const toolButton = (o: Tool): React.JSX.Element => (
    // The right-click menu wraps the tooltip's trigger, not the tooltip:
    // an `asChild` must land on a DOM element.
    <Tooltip key={o.key}>
      <ViewMenu sections={o.menu}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={o.open}
            aria-label={o.name}
            aria-pressed={o.inFront}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, o.view)
              e.dataTransfer.effectAllowed = 'move'
              setDragging(true)
            }}
            onDragEnd={() => setDragging(false)}
            className={cn(
              'relative flex shrink-0 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
              compact ? 'size-6' : 'size-8',
              o.inFront
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground data-[state=open]:bg-accent/50',
            )}
          >
            <o.Icon strokeWidth={1.5} className={compact ? 'size-3.5' : 'size-4'} />
            {o.isOpen && (
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute left-1/2 size-[3px] -translate-x-1/2',
                  compact ? 'bottom-px' : 'bottom-[3px]',
                  o.inFront ? 'bg-foreground' : 'bg-muted-foreground',
                )}
              />
            )}
          </button>
        </TooltipTrigger>
      </ViewMenu>
      <TooltipContent side="top" sideOffset={8} className="flex items-center gap-2 px-2 py-1">
        {o.name}
        {o.shortcut && <Shortcut keys={o.shortcut} />}
      </TooltipContent>
    </Tooltip>
  )
  return (
    <nav
      aria-label={t('dock.ticketViews')}
      className={cn(
        'flex items-center rounded-lg border bg-surface-elevee shadow-haute',
        compact ? 'gap-px p-0.5' : 'gap-0.5 p-1',
      )}
    >
      {documents.map(toolButton)}
      {tools.length > 0 && (
        <span aria-hidden className={cn('w-px shrink-0 bg-border', compact ? 'mx-0.5 h-3.5' : 'mx-1 h-4')} />
      )}
      {tools.map(toolButton)}
    </nav>
  )
}

// ── A pane: its tab bar and its content ─────────────────────────────────────

type DropZone = 'left' | 'right' | 'top' | 'bottom' | 'here'

export function TabPane({
  pane,
  focus,
  isSplit,
  defs,
  allViews,
  openViews,
  closable,
  dragging,
  setDragging,
  activate,
  open,
  close,
  place,
  split,
  toggleSplit,
  reset,
  menu,
  content,
  contentClassName,
  splitsVertically = false,
}: {
  /** a tab dropped on the top or bottom edge splits above or below (the mission's centre) */
  splitsVertically?: boolean
  pane: Pane
  /** this pane receives the shortcuts */
  focus: boolean
  isSplit: boolean
  defs: (v: View) => ViewDef
  /** every view that can be opened, for the « + » menu */
  allViews: ViewDef[]
  openViews: Set<View>
  closable: (v: View) => boolean
  /** a tab or an icon is being dragged */
  dragging: boolean
  setDragging: (dragging: boolean) => void
  activate: (v?: View) => void
  /** open in this pane, or show it where it already is */
  open: (v: View) => void
  close: (v: View) => void
  place: (v: View, index: number) => void
  split: (v: View, side: 'left' | 'right' | 'top' | 'bottom') => void
  toggleSplit: () => void
  reset: () => void
  /** a tab's right-click menu */
  menu: (v: View) => MenuEntry[][]
  content: (v: View, inFront: boolean) => React.ReactNode
  contentClassName?: string
}): React.JSX.Element {
  // Where the dragged tab would land in the bar, and on which zone of the content.
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [dropZone, setDropZone] = useState<DropZone | null>(null)

  const takeDrop = (e: React.DragEvent): View | null => {
    const v = e.dataTransfer.getData(DRAG_TYPE)
    setDragging(false)
    setDropIndex(null)
    setDropZone(null)
    return v || null
  }

  const onTabBarDragOver = (e: React.DragEvent): void => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
    e.preventDefault()
    // The tab under the pointer, and its left or right half.
    const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-onglet]')]
    let i = tabs.length
    for (let k = 0; k < tabs.length; k++) {
      const r = tabs[k].getBoundingClientRect()
      if (e.clientX < r.left + r.width / 2) {
        i = k
        break
      }
    }
    setDropIndex(i)
  }

  const zoneUnder = (e: React.DragEvent): DropZone => {
    if (isSplit) return 'here'
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    // The nearest edge splits that way (left, right, and above or below where the pane allows it); the middle drops here.
    const edges: [DropZone, number][] = [['left', x], ['right', 1 - x], ...(splitsVertically ? ([['top', y], ['bottom', 1 - y]] as [DropZone, number][]) : [])]
    const [zone, distance] = edges.reduce((a, b) => (b[1] < a[1] ? b : a))
    return distance < 0.25 ? zone : 'here'
  }

  const categories: { name: string; f: ViewDef['category'] }[] = [
    { name: t('dock.category.documents'), f: 'document' },
    { name: t('dock.category.tools'), f: 'tool' },
    { name: t('dock.category.previews'), f: 'preview' },
  ]

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col" onMouseDownCapture={() => !focus && activate()}>
      {/* The bar sits at panel level, one step back from the content; its
          bottom rule is an inset shadow, so the active tab, painted with the
          content's background, covers it and « comes out » of the bar.
          Same height and same rule in both panes; the first tab starts at
          the edge (of the sidebar, or of the split divider) with no inset,
          and centring is measured above the rule (pb-px on the tab, whose
          background covers the rule when active). */}
      <nav
        className="relative flex h-9 shrink-0 items-stretch bg-surface-panneau pr-1 shadow-[inset_0_-1px_0_var(--border)]"
        onDragOver={onTabBarDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropIndex(null)
        }}
        onDrop={(e) => {
          const k = dropIndex ?? pane.tabs.length
          const v = takeDrop(e)
          if (!v) return
          e.preventDefault()
          // The index is read without the moved tab, if it was before the target.
          const indexBefore = pane.tabs.indexOf(v)
          place(v, indexBefore >= 0 && indexBefore < k ? k - 1 : k)
        }}
      >
        {/* When split, the pane that has focus carries a neutral rule on top. */}
        {isSplit && focus && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] bg-foreground/35" />
        )}
        <div className="flex min-w-0 items-stretch gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {pane.tabs.map((v, k) => {
            const d = defs(v)
            const isActive = pane.active === v
            const canClose = closable(v)
            return (
              <ViewMenu key={v} sections={menu(v)}>
              <div
                data-onglet
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, v)
                  e.dataTransfer.effectAllowed = 'move'
                  setDragging(true)
                }}
                onDragEnd={() => {
                  setDragging(false)
                  setDropIndex(null)
                }}
                // Middle click closes, like in a browser.
                onAuxClick={(e) => e.button === 1 && canClose && close(v)}
                className={cn(
                  // The hover lights the whole tab, not a part of it.
                  'group/onglet relative flex shrink-0 items-center px-0.5 pb-px transition-colors hover:bg-accent',
                  // The first tab has no left rule: the edge (or the divider)
                  // stands in for it, with no double line.
                  isActive &&
                    (k === 0
                      ? 'bg-surface-travail shadow-[inset_-1px_0_0_var(--border)]'
                      : 'bg-surface-travail shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)]'),
                )}
              >
                {dropIndex === k && (
                  <span aria-hidden className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-none bg-foreground/60" />
                )}
                {/* The active tab is underlined, as in an editor (Theo, 2026-10-14): read at a glance. */}
                {isActive && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />}
                {d.notice && !isActive && <TabNotice state={d.notice} />}
                <button
                  type="button"
                  onClick={() => activate(v)}
                  aria-current={isActive}
                  title={d.shortcut ? `${d.name}  ${d.shortcut}` : d.name}
                  className={cn(
                    'flex h-7 max-w-[220px] items-center gap-1.5 px-2 text-ui leading-none',
                    isActive
                      ? 'font-medium text-foreground'
                      : d.dimmed
                        ? 'text-muted-foreground/60'
                        : 'text-muted-foreground',
                    canClose && 'pr-1',
                  )}
                >
                  {d.category !== 'document' && <d.Icon className="size-3.5 shrink-0 text-trait" />}
                  {d.badge}
                  <span className="truncate">{d.name}</span>
                  {canClose && (
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={t('dock.closeView', { name: d.name })}
                      title={`${t('dock.close')}  ⌘W`}
                      onClick={(e) => {
                        e.stopPropagation()
                        close(v)
                      }}
                      className={cn(
                        'rounded-none p-0.5 text-muted-foreground hover:bg-background hover:text-foreground group-hover/onglet:opacity-100',
                        'opacity-0',
                      )}
                    >
                      <X className="size-3" />
                    </span>
                  )}
                </button>
              </div>
              </ViewMenu>
            )
          })}
          {dropIndex === pane.tabs.length && (
            <span aria-hidden className="my-1.5 w-[2px] shrink-0 rounded-none bg-foreground/60" />
          )}
        </div>

        {/* Every view: open ones checked (a click shows them), closed ones
            to reopen; then split and reset. */}
        <DropdownMenu>
          <DropdownMenuTrigger
            title={t('dock.openView')}
            aria-label={t('dock.openView')}
            className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded-none text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
          >
            <Plus className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {categories.map(({ name, f }, i) => {
              const l = allViews.filter((d) => d.category === f)
              if (l.length === 0) return null
              return (
                <div key={f}>
                  {i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-note font-normal text-muted-foreground">{name}</DropdownMenuLabel>
                  {l.map((d) => (
                    <DropdownMenuItem key={d.id} onSelect={() => open(d.id)}>
                      <d.Icon />
                      <span className="min-w-0 flex-1 truncate">{d.name}</span>
                      {openViews.has(d.id) && <Check className="size-3.5 shrink-0" aria-label={t('dock.open')} />}
                      {d.shortcut && <Shortcut keys={d.shortcut} className="text-muted-foreground" />}
                    </DropdownMenuItem>
                  ))}
                </div>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={toggleSplit} disabled={!isSplit && openViews.size < 2}>
              <Columns2 />
              {isSplit ? t('dock.mergeTabs') : t('dock.splitRight')}
              <Shortcut keys="⌘\" className="ml-auto text-muted-foreground" />
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={reset}>
              <RotateCcw />
              {t('dock.resetLayout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Splitting is visible: one click, without knowing ⌘\ or dragging onto an edge. */}
        <button
          type="button"
          onClick={toggleSplit}
          disabled={!isSplit && openViews.size < 2}
          title={`${isSplit ? t('dock.mergeTabs') : t('dock.splitRight')}  ⌘\\`}
          aria-label={isSplit ? t('dock.mergeTabs') : t('dock.splitRight')}
          className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded-none text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
        >
          {isSplit ? <Square className="size-3.5" /> : <Columns2 className="size-3.5" />}
        </button>
        <span className="flex-1" />
      </nav>

      <div className={cn('relative flex min-h-0 min-w-0 flex-1 flex-col', contentClassName)}>
        {pane.tabs.map((v) => {
          const d = defs(v)
          const inFront = pane.active === v
          // A web page stays mounted, hidden, to keep its history;
          // everything else renders only in front.
          if (!d.keepMounted && !inFront) return null
          return (
            <div key={v} className={cn('min-h-0 min-w-0 flex-1 flex-col', inFront ? 'flex' : 'hidden')}>
              {content(v, inFront)}
            </div>
          )
        })}

        {/* During a drag, the content becomes a target: an edge splits, the
            middle drops here. It goes ABOVE web pages, which would otherwise
            swallow the drag. */}
        {dragging && (
          <div
            className="absolute inset-0 z-20"
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
              e.preventDefault()
              setDropZone(zoneUnder(e))
            }}
            onDragLeave={() => setDropZone(null)}
            onDrop={(e) => {
              const z = zoneUnder(e)
              const v = takeDrop(e)
              if (!v) return
              e.preventDefault()
              if (z === 'here') pane.tabs.includes(v) ? activate(v) : place(v, pane.tabs.length)
              else split(v, z)
            }}
          >
            {dropZone && (
              <div
                aria-hidden
                className={cn(
                  'pointer-events-none absolute inset-y-1 rounded-md border-2 border-dashed border-foreground/25 bg-foreground/[0.05]',
                  dropZone === 'left'
                    ? 'left-1 w-[calc(50%-0.5rem)]'
                    : dropZone === 'right'
                      ? 'right-1 w-[calc(50%-0.5rem)]'
                      : dropZone === 'top'
                        ? 'inset-x-1 top-1 bottom-auto h-[calc(50%-0.5rem)]'
                        : dropZone === 'bottom'
                          ? 'inset-x-1 top-auto bottom-1 h-[calc(50%-0.5rem)]'
                          : 'inset-x-1',
                )}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
