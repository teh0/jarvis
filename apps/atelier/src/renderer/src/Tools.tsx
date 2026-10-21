import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import { FolderTree, GitCompare, Globe, Loader2, Maximize2, Check, Minus, Plus, Smartphone, X, type LucideIcon } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { glassClass } from '@/components/ui/card'
import { Tab } from '@/components/design/tabs'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import Browser from './Browser'
import { ChangesTool, FilesTool } from './ProjectFiles'
import type { DiffRange } from '../../shared/types'
import { useShadeHidden, useShadeOn } from './Shade'
import { t } from '../../shared/i18n'

/**
 * The tool area (Theo, 2026-10-17, after Claude Code desktop and Linear): ONE place on the right of
 * every screen for what sits beside the work — Jarvis's browser and the simulator, reachable from
 * anywhere, and the screen's own side views (a discussion's Modifs, a ticket's plan or demo). The
 * person opens it from the header buttons, a session by showing a page; either way it's this area.
 * It follows the screen: each screen (a ticket, a discussion, a setup) keeps its own pages, with
 * their own cookies. Closed, it takes no room: there's never a second bar.
 */

/** A side view a screen brings: its content is portalled in with `ToolPortal`. */
export type ToolView = { id: string; name: string; Icon: LucideIcon; count?: number; device?: boolean }
/** What the Modifs tool reads: the front screen's folder (a ticket's worktree, a setup's branch), else the project's. */
export type ChangesSource = { cwd: string; range?: DiffRange; /** the project's own folder: only what isn't committed */ local?: boolean }
/** A page opened in the area itself: a web page, or a device's stream. */
type Page = { id: string; kind: 'browser' | 'device'; url: string; by: 'jarvis' | 'you' }
/** A screen's area: its pages, the browser or device page in front, and the blocks shown, in order. */
type Scope = {
  pages: Page[]
  active: string | null
  shown?: string[]
  /** the screen's step its blocks were last set for (useStageBlocks) */
  stage?: string
  /** its area open: each screen its own — a tab opened in a ticket opened the area on every page (Theo, 2026-10-21) */
  open?: boolean
}
type Saved = { width: number; wide?: boolean; /** a width chosen (a drag, « Agrandir », a screen's own): no more sizing by itself */ manual?: boolean; scopes: Record<string, Scope> }

const KEY = 'jarvis.tools'
const MIN = 320
/** The width it opens at. */
const OPENING = 400
/** Screens remembered (their pages, blocks, step): the latest ones only — every ticket ever opened would pile up. */
const KEPT_SCOPES = 40
/** What a tab needs to be read side by side with another. */
const TAB = 440
/** What the conversation always keeps, whatever the area does (Theo, 2026-10-21: « sans compacter la conversation »). */
const CONVERSATION_MIN = 620
const load = (): Saved => {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (x && typeof x.width === 'number' && x.scopes) return x
  } catch {
    /* private window: the default */
  }
  return { width: OPENING, scopes: {} }
}
/** The screens that add their tabs with a « + » (a discussion, a ticket, a release): no rail on them. */
const withAdd = (scope: string): boolean => /^(discussion|ticket|release):/.test(scope)

const newId = (kind: Page['kind']): string => `${kind}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

type Tools = {
  /** the screen on display: whose pages the area shows */
  scope: string
  open: boolean
  /** the browser's or the device's page in front, in this screen */
  active: string | null
  /** the blocks shown, together (Theo, 2026-10-20: « des blocs que l'on peut afficher ou masquer »): 'browser', 'device', 'files', 'changes', or a view's id */
  shown: string[]
  views: ToolView[]
  pages: Page[]
  setOpen: (v: boolean) => void
  /** open the area on a view or a page; `soft`: only if nothing else is in front (a view born alone) */
  reveal: (id: string, soft?: boolean) => void
  /** the first time this screen is on display: the area opens on these blocks */
  revealFirst: (ids: string | string[]) => void
  /** a block shown or hidden, the others staying */
  toggleBlock: (id: string) => void
  /** exactly these blocks shown, in this order (a ticket's step brings its own), at this width if given */
  showOnly: (ids: string[], width?: number) => void
  /** the step this screen's blocks were last set for */
  stageOf: () => string
  setStage: (stage: string) => void
  /** the width a screen needs: remembered for it, taken now if the area is open, else when it opens there */
  sizeTo: (width: number) => void
  /** a page in Jarvis's browser: the one in front goes there, or a new one */
  openUrl: (url: string, o?: { scope?: string; by?: Page['by']; fresh?: boolean }) => void
  /** a device's stream a session started: in the device page waiting for one, or a new one */
  showDevice: (url: string, o?: { scope?: string; by?: Page['by'] }) => void
  /** the header's buttons: show the browser (or the device), hide the area if it's already in front */
  toggle: (what: 'area' | 'browser' | 'device') => void
  close: (id: string) => void
  /** where a page went by itself (a click in it, an address typed) */
  moved: (scope: string, id: string, url: string) => void
  register: (owner: string, views: ToolView[]) => void
  /** the Modifs tool, the project's: what it reads now (null: no folder) */
  changes: ChangesSource | null
  declareChanges: (owner: string, source: ChangesSource | null) => void
  name: (scope: string | null) => void
  /** each view's place in the area, by its id */
  slots: Record<string, HTMLElement | null>
  attach: (id: string, e: HTMLElement | null) => void
  width: number
  setWidth: (w: number) => void
  /** « Agrandir »: the area takes most of the screen (a release's drawing, a page, a diff) */
  wide: boolean
  /** a width chosen by hand or by a screen: the area doesn't size itself any more until it closes */
  manual: boolean
  /** the width it shows at, sized by itself or not (the frame's figure stands left of it) */
  shownWidth: number
  setShownWidth: (w: number) => void
  setWide: (v: boolean) => void
}

const Ctx = createContext<Tools | null>(null)

export function useTools(): Tools {
  const c = useContext(Ctx)
  if (!c) throw new Error('useTools outside ToolsProvider')
  return c
}

export function ToolsProvider({ scope: base, cwd, children }: { scope: string; /** the project's folder: Modifs reads it when no screen says otherwise */ cwd?: string; children: React.ReactNode }): React.JSX.Element {
  // A screen App doesn't know of (a release, opened inside its page) names itself with `useToolScope`;
  // a screen App does know (a ticket opened over it) still wins.
  const [named, setNamed] = useState<string | null>(null)
  const scope = base === 'global' && named ? named : base
  const [saved, setSaved] = useState<Saved>(load)
  const [owned, setOwned] = useState<Record<string, ToolView[]>>({})
  const [slots, setSlots] = useState<Record<string, HTMLElement | null>>({})
  const [shownWidth, setShownWidth] = useState(OPENING)
  useEffect(() => {
    try {
      const names = Object.keys(saved.scopes)
      const kept = names.length > KEPT_SCOPES ? { ...saved, scopes: Object.fromEntries(names.slice(-KEPT_SCOPES).map((k) => [k, saved.scopes[k]])) } : saved
      localStorage.setItem(KEY, JSON.stringify(kept))
    } catch {
      /* not kept */
    }
  }, [saved])

  const views = useMemo(() => Object.values(owned).flat(), [owned])
  const [sources, setSources] = useState<Record<string, ChangesSource | null>>({})
  // One rule for every screen: the project's own folder (where you, and a discussion, work) counts what
  // isn't committed; a folder of its own (a ticket's worktree, a setup's branch) counts its branch's work.
  const declared = Object.values(sources).filter((x): x is ChangesSource => !!x?.cwd).pop()
  const changes = declared
    ? { ...declared, local: declared.local ?? (!declared.range && declared.cwd.replace(/\/$/, '') === cwd?.replace(/\/$/, '')) }
    : cwd
      ? { cwd, local: true }
      : null
  const here = saved.scopes[scope] ?? { pages: [], active: null }
  // The blocks this screen can show; a block from before blocks (one `active`) is read as the only one shown.
  const blocks = [...(changes ? ['files', 'changes'] : []), ...views.map((v) => v.id), 'browser', 'device']
  const blockOf = (id: string, pages: Page[]): string => pages.find((p) => p.id === id)?.kind ?? id
  const shownOf = (c: Scope): string[] => c.shown ?? (c.active ? [blockOf(c.active, c.pages)] : [])
  const shown = shownOf(here).filter((b) => blocks.includes(b) && (b !== 'browser' || here.pages.some((p) => p.kind === 'browser')) && (b !== 'device' || here.pages.some((p) => p.kind === 'device')))
  const active = here.active
  // Open, but nothing to show on this screen: it steps aside (the home has no side views).
  const open = here.open === true && shown.length > 0

  // It opens narrow, whatever width it was dragged to last time (Theo, 2026-10-21: « pas aussi large à
  // l'ouverture »): the conversation keeps most of the room; a drag widens it for as long as it stays open.
  const wasOpen = useRef(open)
  // A screen that wants a width of its own (a release's drawing, a ticket's demo) is remembered per screen, and
  // the area takes it as it opens there — even when it opens a moment after the screen asked, once its views are in.
  const wanted = useRef<Record<string, number>>({})
  useEffect(() => {
    if (open && !wasOpen.current) {
      const w = wanted.current[scope]
      setSaved((x) => ({ ...x, width: w ?? OPENING, wide: false, manual: w !== undefined }))
    }
    wasOpen.current = open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const edit = useCallback(
    (s: string, f: (x: Scope) => Scope, open?: boolean): void =>
      setSaved((x) => {
        const c = x.scopes[s] ?? { pages: [], active: null }
        return { ...x, scopes: { ...x.scopes, [s]: { ...f(c), open: open ?? c.open } } }
      }),
    [],
  )
  // This screen's area, opened or closed.
  const opened = (x: Saved, v: boolean): Saved => ({ ...x, scopes: { ...x.scopes, [scope]: { ...(x.scopes[scope] ?? { pages: [], active: null }), open: v } } })
  // A block added at the end; four at most, the oldest giving way. Into a closed area, it comes alone: what was
  // there when it was closed went with it (Theo, 2026-10-21: « fermé, puis un onglet Modifs : Démo + Modifs »).
  const withBlock = (c: Scope, b: string, wasOpen: boolean): string[] => {
    if (!wasOpen) return [b]
    const l = shownOf(c)
    return l.includes(b) ? l : [...l, b].slice(-4)
  }
  const without = (c: Scope, b: string): string[] => shownOf(c).filter((x) => x !== b)

  const value: Tools = {
    scope,
    open,
    active,
    shown,
    views,
    pages: here.pages,
    setOpen: (v) => setSaved((x) => opened(x, v)),
    reveal: (id, soft) =>
      setSaved((x) => {
        const s = x.scopes[scope] ?? { pages: [], active: null }
        // Born alone, it waits for its button unless the area is empty.
        if (soft && s.open && shownOf(s).length > 0) return x
        const b = blockOf(id, s.pages)
        return { ...x, scopes: { ...x.scopes, [scope]: { ...s, open: true, active: b === id ? s.active : id, shown: withBlock(s, b, s.open === true) } } }
      }),
    revealFirst: (ids) =>
      // A screen seen before blocks (no `shown` yet) gets them too, its pages kept.
      setSaved((x) => (x.scopes[scope]?.shown ? x : { ...x, scopes: { ...x.scopes, [scope]: { ...(x.scopes[scope] ?? { pages: [], active: null }), open: true, shown: ([] as string[]).concat(ids) } } })),
    showOnly: (ids, width) => {
      if (width) wanted.current[scope] = width
      setSaved((x) => {
        const c = x.scopes[scope] ?? { pages: [], active: null }
        return { ...x, ...(width ? { width, wide: false, manual: true } : {}), scopes: { ...x.scopes, [scope]: { ...c, open: ids.length > 0 ? true : c.open, shown: ids.slice(0, 4) } } }
      })
    },
    stageOf: () => saved.scopes[scope]?.stage ?? '',
    setStage: (stage) => setSaved((x) => ({ ...x, scopes: { ...x.scopes, [scope]: { ...(x.scopes[scope] ?? { pages: [], active: null }), stage } } })),
    sizeTo: (width) => {
      wanted.current[scope] = width
      setSaved((x) => ({ ...x, width, wide: false, manual: true }))
    },
    toggleBlock: (id) =>
      setSaved((x) => {
        const s = x.scopes[scope] ?? { pages: [], active: null }
        if (s.open && shown.includes(id)) return { ...x, scopes: { ...x.scopes, [scope]: { ...s, shown: without(s, id) } } }
        return { ...x, scopes: { ...x.scopes, [scope]: { ...s, open: true, shown: withBlock(s, id, s.open === true) } } }
      }),
    openUrl: (url, o = {}) => {
      const s = o.scope ?? scope
      setSaved((x) => {
        const c = x.scopes[s] ?? { pages: [], active: null }
        const inFront = c.pages.find((p) => p.id === c.active && p.kind === 'browser') ?? (o.fresh ? undefined : c.pages.find((p) => p.kind === 'browser' && p.url === url))
        // A page a session shows comes in front of the browser's pages only if the area was closed; its
        // block joins the others, never hides them.
        const front = o.by !== 'jarvis' || !c.open || s !== scope
        if (inFront && !o.fresh) {
          const pages = c.pages.map((p) => (p.id === inFront.id ? { ...p, url } : p))
          return { ...x, scopes: { ...x.scopes, [s]: { ...c, open: true, pages, active: front ? inFront.id : c.active, shown: withBlock(c, 'browser', c.open === true) } } }
        }
        const page: Page = { id: newId('browser'), kind: 'browser', url, by: o.by ?? 'you' }
        const browserFront = front || !c.pages.some((p) => p.id === c.active && p.kind === 'browser')
        return { ...x, scopes: { ...x.scopes, [s]: { ...c, open: true, pages: [...c.pages, page], active: browserFront ? page.id : c.active, shown: withBlock(c, 'browser', c.open === true) } } }
      })
    },
    showDevice: (url, o = {}) => {
      const s = o.scope ?? scope
      setSaved((x) => {
        const c = x.scopes[s] ?? { pages: [], active: null }
        const same = c.pages.find((p) => p.kind === 'device' && (p.url === url || p.url === ''))
        const page: Page = same ? { ...same, url } : { id: newId('device'), kind: 'device', url, by: o.by ?? 'you' }
        const pages = same ? c.pages.map((p) => (p.id === same.id ? page : p)) : [...c.pages, page]
        return { ...x, scopes: { ...x.scopes, [s]: { ...c, open: true, pages, shown: withBlock(c, 'device', c.open === true) } } }
      })
    },
    toggle: (what) => {
      if (what === 'area') {
        if (open) return setSaved((x) => opened(x, false))
        if (shown.length > 0) return setSaved((x) => opened(x, true))
        what = 'browser'
      }
      if (open && shown.includes(what)) return edit(scope, (c) => ({ ...c, shown: without(c, what) }))
      // The simulator a screen brings (a ticket's demo) is its device block.
      const view = what === 'device' ? views.find((v) => v.device)?.id : undefined
      if (view) return edit(scope, (c) => ({ ...c, shown: withBlock(c, view, open) }), true)
      if (here.pages.some((p) => p.kind === what)) return edit(scope, (c) => ({ ...c, shown: withBlock(c, what, open) }), true)
      const page: Page = { id: newId(what), kind: what, url: '', by: 'you' }
      edit(scope, (c) => ({ pages: [...c.pages, page], active: what === 'browser' ? page.id : c.active, shown: withBlock(c, what, open) }), true)
    },
    close: (id) =>
      edit(scope, (c) => {
        const gone = c.pages.find((p) => p.id === id)
        const pages = c.pages.filter((p) => p.id !== id)
        if (!gone) return { ...c, shown: without(c, id) }
        const rest = pages.filter((p) => p.kind === gone.kind)
        return { pages, active: c.active === id ? (rest[rest.length - 1]?.id ?? null) : c.active, shown: rest.length ? shownOf(c) : without(c, gone.kind) }
      }),
    moved: (s, id, url) => edit(s, (c) => ({ ...c, pages: c.pages.map((p) => (p.id === id && p.url !== url ? { ...p, url } : p)) })),
    register: (owner, l) => setOwned((x) => ({ ...x, [owner]: l })),
    changes,
    declareChanges: (owner, source) => setSources((x) => ({ ...x, [owner]: source })),
    name: setNamed,
    slots,
    attach: (id, e) => setSlots((x) => (x[id] === e ? x : { ...x, [id]: e })),
    width: saved.width,
    setWidth: (w) => setSaved((x) => ({ ...x, width: w, wide: false, manual: true })),
    wide: saved.wide === true,
    setWide: (v) => setSaved((x) => ({ ...x, wide: v, manual: true })),
    manual: saved.manual === true,
    shownWidth,
    setShownWidth,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** A screen App doesn't know of names itself while it's on display: its pages are its own. */
export function useToolScope(scope: string): void {
  const { name } = useTools()
  useEffect(() => {
    name(scope)
    return () => name(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope])
}

/** A screen's side views: shown in the area while the screen is on display. */
export function useToolViews(owner: string, views: ToolView[]): void {
  const { register } = useTools()
  // A screen under another (a discussion under its setup) lends the area nothing: only the screen
  // in front has its views there, or each screen's Modifs would stack up.
  const hidden = useShadeHidden()
  const shown = hidden ? [] : views
  const sig = `${hidden ? 1 : 0}:` + shown.map((v) => `${v.id}|${v.name}|${v.count ?? ''}|${v.device ? 1 : 0}`).join(';')
  useEffect(() => {
    register(owner, shown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, sig])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => register(owner, []), [owner])
}

/** The folder a screen works in: Modifs reads it while the screen is in front. */
export function useToolChanges(source: ChangesSource | null): void {
  const { declareChanges } = useTools()
  const owner = useId()
  const hidden = useShadeHidden()
  const sig = hidden || !source ? '' : `${source.cwd}|${source.range ? JSON.stringify(source.range) : ''}`
  useEffect(() => {
    declareChanges(owner, sig ? source : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => declareChanges(owner, null), [])
}

/** The same, as an element: inside a screen that is its own layer. */
export function ToolChanges(source: ChangesSource): null {
  useToolChanges(source.cwd ? source : null)
  return null
}

/** The same, as an element: for a screen that is its own layer (a setup), declared inside it. */
export function ToolViews({ owner, views }: { owner: string; views: ToolView[] }): null {
  useToolViews(owner, views)
  return null
}

/**
 * A side view's content, rendered by its screen (its state stays there) into the area. Mounted the
 * first time it comes in front, then kept: a page or a scroll keeps its place.
 */
export function ToolPortal({ id, children }: { id: string; children: React.ReactNode }): React.ReactNode {
  const { slots, shown, open } = useTools()
  const shaded = useShadeOn()
  // Its screen under another: its content stays out, the one in front draws alone.
  const hidden = useShadeHidden()
  const on = open && shown.includes(id) && !hidden
  const [seen, setSeen] = useState(on)
  useEffect(() => {
    if (on) setSeen(true)
  }, [on])
  const slot = slots[id]
  if (!slot || hidden || !(seen || on)) return null
  return createPortal(<div className={cn('absolute inset-0 flex min-h-0 flex-col overflow-auto', !shaded && 'bg-surface-travail')}>{children}</div>, slot)
}


/**
 * The rail on the right, the twin of the folded rail on the left (Theo, 2026-10-19, after WebStorm's
 * tool strips): the project's tools on top, always there, then the views of the screen in front.
 * A click opens the tool's panel, a second closes it.
 */
export function ToolRail(): React.JSX.Element | null {
  const tools = useTools()
  // Only for a screen with views of its own (a ticket's plan, a release's progress), which it reopens. A
  // discussion has its « + » in its corner instead, and a page with none needs no rail (Theo, 2026-10-21:
  // « vire le rail de droite », « pourquoi tu affiches toujours le rail de droite ? »).
  const bare = withAdd(tools.scope) || tools.views.length === 0
  const isOn = (id: string): boolean => tools.open && tools.shown.includes(id)
  const item = (key: string, Icon: LucideIcon, name: string, pressed: boolean, onClick: () => void, count?: number): React.JSX.Element => (
    <Tooltip key={key}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={name}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn(
            'relative flex size-8 items-center justify-center rounded-md text-sidebar-foreground/90 outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
            pressed && 'bg-sidebar-accent text-sidebar-accent-foreground',
          )}
        >
          <Icon className="size-4" />
          {!!count && <span className="absolute right-0.5 bottom-0 font-mono text-[10px] leading-none text-muted-foreground">{count}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">{name}</TooltipContent>
    </Tooltip>
  )
  // The screen's own views; one that shows a device is the Simulateur, already on top.
  const views = tools.views.filter((v) => !v.device)
  // Modifs' count: the files it lists, in the folder (or the range) it reads.
  const [count, setCount] = useState(0)
  const cwd = tools.changes?.cwd ?? ''
  const local = tools.changes?.local === true
  const range = tools.changes?.range
  useEffect(() => {
    setCount(0)
    if (!cwd) return
    // The files changed, as the panel lists them: one per path.
    const read = (): void =>
      void window.atelier
        .repoBranchDiff(cwd, range, local)
        .then((r) => setCount(r ? new Set([...r.files, ...r.uncommitted].map((f) => f.path)).size : 0))
        .catch(() => undefined)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cwd, local, range?.from, range?.to])
  if (bare) return null
  return (
    <nav aria-label={t('toolArea.rail')} className="flex w-12 shrink-0 flex-col items-center gap-px border-l bg-sidebar px-2 pb-2">
      {/* The screens' header runs to the window's edge (Theo, 2026-10-20: « pousse le header jusqu'au bout »):
          its band and its line continue over the rail, the tools under it. */}
      <div aria-hidden className="relative -mx-2 mb-1.5 h-11 shrink-0 self-stretch shadow-[inset_0_-1px_0_var(--border)]" />
      {item('browser', Globe, t('toolArea.browser'), isOn('browser'), () => tools.toggle('browser'))}
      {item('device', Smartphone, t('toolArea.simulator'), isOn('device') || tools.views.some((v) => v.device && isOn(v.id)), () => tools.toggle('device'))}
      {tools.changes && item('files', FolderTree, t('toolArea.files'), isOn('files'), () => tools.toggleBlock('files'))}
      {tools.changes && item('changes', GitCompare, t('toolArea.changes'), isOn('changes'), () => tools.toggleBlock('changes'), count)}
      {views.length > 0 && <span aria-hidden className="my-1.5 h-px w-5 bg-sidebar-border" />}
      {views.map((v) => item(v.id, v.Icon, v.name, isOn(v.id), () => tools.toggleBlock(v.id), v.count))}
    </nav>
  )
}

/**
 * « + »: a new tab in the tool area (Theo, 2026-10-20: « un nouvel onglet qui peut être de type navigateur,
 * simulateur, git diff »), in the discussion's own corner (2026-10-21): every block this screen can show,
 * the ones already shown ticked.
 */
export function ToolAdd(): React.JSX.Element {
  const tools = useTools()
  const isOn = (id: string): boolean => tools.open && tools.shown.includes(id)
  const views = tools.views.filter((v) => !v.device)
  return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t('toolArea.new')}
              title={t('toolArea.new')}
              className="flex size-7 shrink-0 items-center justify-center self-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent data-[state=open]:text-foreground"
            >
              <Plus className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[230px]">
            <DropdownMenuItem onSelect={() => tools.openUrl('', { fresh: true })} className="gap-2 text-ui">
              <Globe className="size-3.5" />
              <span className="flex-1">{t('toolArea.newPage')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => !isOn('device') && tools.toggle('device')} className="gap-2 text-ui">
              <Smartphone className="size-3.5" />
              <span className="flex-1">{t('toolArea.simulator')}</span>
              {isOn('device') && <Check className="size-3.5 text-muted-foreground" />}
            </DropdownMenuItem>
            {tools.changes && (
              <>
                <DropdownMenuItem onSelect={() => tools.reveal('changes')} className="gap-2 text-ui">
                  <GitCompare className="size-3.5" />
                  <span className="flex-1">{t('toolArea.changes')}</span>
                  {isOn('changes') && <Check className="size-3.5 text-muted-foreground" />}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => tools.reveal('files')} className="gap-2 text-ui">
                  <FolderTree className="size-3.5" />
                  <span className="flex-1">{t('toolArea.files')}</span>
                  {isOn('files') && <Check className="size-3.5 text-muted-foreground" />}
                </DropdownMenuItem>
              </>
            )}
            {views.length > 0 && <DropdownMenuSeparator />}
            {views.map((v) => (
              <DropdownMenuItem key={v.id} onSelect={() => tools.reveal(v.id)} className="gap-2 text-ui">
                <v.Icon className="size-3.5" />
                <span className="flex-1">{v.name}</span>
                {isOn(v.id) && <Check className="size-3.5 text-muted-foreground" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
  )
}

/**
 * The « + » where it is (Theo, 2026-10-21, after ChatGPT): at the end of the screen's header while the area is
 * closed; in the area's own header once it's open — one « + », always where tabs are added.
 */
export function ToolAddInHeader(): React.JSX.Element | null {
  const tools = useTools()
  return tools.open ? null : <ToolAdd />
}


const hostOf = (url: string): string => {
  try {
    return new URL(url).host || url
  } catch {
    return url
  }
}

/**
 * The area: on the right of the screen, its tabs (the screen's views, then its pages), « + » for a
 * new page, a cross to close. Always mounted, hidden when closed: the pages keep their place.
 */
export function ToolArea(): React.JSX.Element {
  const tools = useTools()
  const { width, setWidth, attach, wide, setWide } = tools
  // While the frame draws Jarvis's terrain (Shade.tsx), the area is glass over it, like the home's
  // cards: the terrain shows faintly through, blurred, under the words.
  const shaded = useShadeOn()
  const [dragging, setDragging] = useState(false)
  const all = useRef<Record<string, Page[]>>({})
  all.current[tools.scope] = tools.pages

  // ⌘\ opens or closes it, on every screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault()
        e.stopImmediatePropagation()
        tools.toggle('area')
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  const drag = (e: React.PointerEvent): void => {
    const x0 = e.clientX
    // Dragged from wide, it starts from where it stands.
    const w0 = wide ? Math.round(window.innerWidth * 0.6) : width
    setDragging(true)
    const move = (m: PointerEvent): void => setWidth(Math.round(Math.min(window.innerWidth * 0.7, Math.max(MIN, w0 + x0 - m.clientX))))
    const up = (): void => {
      setDragging(false)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const partition = (scope: string): string => scope.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)
  const shown = tools.open ? tools.shown : []
  // Its width and its columns, by itself (Theo, 2026-10-21: « un redimensionnement intelligent sans compacter la
  // conversation »): side by side as many tabs as fit at ~440 px each while the conversation keeps its 620; else
  // one under the other. A width chosen by hand keeps it, and the tabs share it the same way.
  const box = useRef<HTMLElement | null>(null)
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const parent = box.current?.parentElement
    if (!parent) return
    const seen = new ResizeObserver(() => setFrame(parent.getBoundingClientRect().width))
    seen.observe(parent)
    return () => seen.disconnect()
  }, [])
  const n = Math.max(1, shown.length)
  const room = Math.max(OPENING, Math.min(frame - CONVERSATION_MIN, Math.round(frame * 0.5)))
  const fit = (w: number): number => Math.max(1, Math.min(n >= 4 ? 2 : n, Math.floor(w / TAB)))
  // The conversation keeps at least half the frame, whatever asks for more (Theo, 2026-10-21: « laisse au chat au
  // moins la moitié ») — a screen's own width (a release's drawing, a demo), a drag; « Agrandir » alone goes past it.
  const chosen = tools.manual ? (wide ? Math.round(frame * 0.6) : Math.min(width, Math.round(frame * 0.5))) : 0
  const cols = tools.manual ? fit(chosen) : fit(room)
  const areaWidth = tools.manual ? chosen : Math.min(room, Math.max(OPENING, cols * TAB))
  useEffect(() => {
    if (frame) tools.setShownWidth(areaWidth)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaWidth, frame])
  // Where each tab sits: its column and row, as the grid places it.
  const place = (k: number): { col: number; row: number } =>
    cols === 1 ? { col: 0, row: k } : n === 3 && cols === 2 ? (k === 0 ? { col: 0, row: 0 } : { col: 1, row: k - 1 }) : { col: k % cols, row: Math.floor(k / cols) }
  const rows = cols === 1 ? n : n === 3 && cols === 2 ? 2 : Math.ceil(n / cols)
  // Every block the screen has stays mounted (a page, a scroll keep their place); the shown ones are laid
  // out by themselves: one fills the area, two share it, three or four make a grid once it's wide.
  const views = tools.views.map((v) => v.id)
  const ids = [...new Set([...shown, 'browser', 'device', ...views])]
  const nameOf = (id: string): string =>
    id === 'files' ? t('toolArea.files') : id === 'changes' ? t('toolArea.changes') : id === 'browser' ? t('toolArea.browser') : id === 'device' ? t('toolArea.simulator') : (tools.views.find((v) => v.id === id)?.name ?? id)
  const controls = (
    <>
      {withAdd(tools.scope) && <ToolAdd />}
      <Button
        variant="ghost"
        size="icon-xs"
        className={cn('ml-1.5 shrink-0 self-center text-muted-foreground', wide && 'bg-accent text-foreground')}
        title={wide ? t('toolArea.narrow') : t('toolArea.widen')}
        aria-label={wide ? t('toolArea.narrow') : t('toolArea.widen')}
        aria-pressed={wide}
        onClick={() => setWide(!wide)}
      >
        <Maximize2 className="size-3.5" />
      </Button>
      <Button variant="ghost" size="icon-xs" className="mx-1.5 shrink-0 self-center text-muted-foreground" title={`${t('toolArea.close')} (⌘\\)`} aria-label={t('toolArea.close')} onClick={() => tools.setOpen(false)}>
        <X className="size-3.5" />
      </Button>
    </>
  )

  return (
    // Its width changes smoothly (a step opening its own blocks), never while dragged.
    <aside ref={box} style={{ width: frame ? areaWidth : OPENING }} className={cn('relative flex min-h-0 shrink-0 flex-col border-l', !dragging && 'transition-[width] duration-300 ease-out', shaded ? glassClass : 'bg-surface-panneau', !tools.open && 'hidden')}>
      <div className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize" onPointerDown={drag} />
      {/* A page under the pointer would swallow the drag. */}
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}
      <div className="@container flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
          {ids.map((id) => {
            const k = shown.indexOf(id)
            const first = k === 0
            const at = k >= 0 ? place(k) : { col: 0, row: 0 }
            return (
              <section
                key={id}
                style={k >= 0 ? { gridColumn: at.col + 1, gridRow: n === 3 && cols === 2 && k === 0 ? '1 / span 2' : at.row + 1 } : undefined}
                className={cn('flex min-h-0 min-w-0 flex-col', at.row > 0 && 'border-t', at.col > 0 && 'border-l', k < 0 && 'hidden')}
              >
                {/* Its name, and a cross to hide it; those on the first row level with the screens' 44 px header, the
                    first carrying the area's own buttons. */}
                <div className={cn('flex shrink-0 items-stretch shadow-[inset_0_-1px_0_var(--border)]', at.row === 0 ? 'h-11' : 'h-9')}>
                  <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
                    {id === 'browser' ? (
                      <>
                        {tools.pages
                          .filter((p) => p.kind === 'browser')
                          .map((p) => (
                            <Tab key={p.id} active={tools.active === p.id} onClick={() => tools.reveal(p.id)} onClose={() => tools.close(p.id)} title={p.by === 'jarvis' ? `${p.url} · ${t('toolArea.byJarvis')}` : p.url || undefined}>
                              <Globe className="size-3.5 shrink-0" />
                              <span className={cn(p.url && 'font-mono text-note')}>{p.url ? hostOf(p.url) : t('toolArea.newPage')}</span>
                            </Tab>
                          ))}
                        <Button variant="ghost" size="icon-xs" className="mx-1 shrink-0 self-center text-muted-foreground" title={t('toolArea.newPage')} aria-label={t('toolArea.newPage')} onClick={() => tools.openUrl('', { fresh: true })}>
                          <Plus className="size-3.5" />
                        </Button>
                      </>
                    ) : (
                      <span className="flex items-center gap-2 px-3 text-ui font-medium">
                        {nameOf(id)}
                        {!!tools.views.find((v) => v.id === id)?.count && <span className="font-mono text-note font-normal text-muted-foreground">{tools.views.find((v) => v.id === id)?.count}</span>}
                      </span>
                    )}
                  </div>
                  {shown.length > 1 && (
                    <Button variant="ghost" size="icon-xs" className="ml-1 shrink-0 self-center text-muted-foreground" title={t('toolArea.hide')} aria-label={t('toolArea.hide')} onClick={() => (id === 'browser' || id === 'device' ? tools.toggle(id) : tools.toggleBlock(id))}>
                      <Minus className="size-3.5" />
                    </Button>
                  )}
                  {first && controls}
                </div>
                <div className={cn('relative flex min-h-0 flex-1', !shaded && 'bg-surface-travail')}>
                  {/* Every screen's pages stay mounted: going to a ticket and back keeps a page where it was. */}
                  {(id === 'browser' || id === 'device') &&
                    Object.entries(all.current).flatMap(([scope, pages]) =>
                      pages
                        .filter((p) => p.kind === id)
                        .map((p) => (
                          <div key={p.id} className={cn('absolute inset-0 flex flex-col', !(scope === tools.scope && (id === 'device' || tools.active === p.id)) && 'hidden')}>
                            {p.kind === 'device' && !p.url ? (
                              <DeviceStart onStarted={(u) => tools.moved(scope, p.id, u)} />
                            ) : (
                              <Browser url={p.url} ticket={partition(scope)} onNavigate={(u) => tools.moved(scope, p.id, u)} />
                            )}
                          </div>
                        )),
                    )}
                  {/* Modifs and Fichiers, the project's tools: drawn here, whatever the screen, on the folder the screen says. */}
                  {id === 'changes' && k >= 0 && tools.changes && (
                    <div className="absolute inset-0 flex min-h-0 flex-col overflow-auto">
                      <ChangesTool key={`${tools.changes.cwd}|${JSON.stringify(tools.changes.range ?? null)}`} cwd={tools.changes.cwd} range={tools.changes.range} local={tools.changes.local} />
                    </div>
                  )}
                  {id === 'files' && k >= 0 && tools.changes && (
                    <div className="absolute inset-0 flex min-h-0 flex-col">
                      <FilesTool key={tools.changes.cwd} cwd={tools.changes.cwd} />
                    </div>
                  )}
                  {views.includes(id) && <Slot id={id} attach={attach} />}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </aside>
  )
}

/** A view's place in the area, its ref steady: a new one each render would detach and attach it forever. */
function Slot({ id, attach }: { id: string; attach: (id: string, e: HTMLElement | null) => void }): React.JSX.Element {
  const keep = useRef(attach)
  keep.current = attach
  const ref = useCallback((e: HTMLElement | null) => keep.current(id, e), [id])
  return <div ref={ref} className="contents" />
}

/**
 * No device on screen yet: Jarvis starts one itself (serve-sim, serve-emu) and stops it when it quits.
 * A session that runs the app starts its own the same way, with its `device` tool.
 */
function DeviceStart({ onStarted }: { onStarted: (url: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState<'ios' | 'android' | null>(null)
  const [failure, setFailure] = useState('')
  const start = (platform: 'ios' | 'android'): void => {
    setBusy(platform)
    setFailure('')
    void window.atelier.startDevice(platform).then((r) => {
      setBusy(null)
      if (r.ok) onStarted(r.url)
      else setFailure(r.reason || t('toolArea.deviceFailed'))
    })
  }
  return (
    <div className="m-auto flex max-w-[44ch] flex-col items-center gap-3 px-6 text-center">
      <p className="text-ui text-muted-foreground">{busy ? t('toolArea.deviceStarting') : t('toolArea.noDevice')}</p>
      {failure && <p className="font-mono text-note text-etat-danger-texte">{failure}</p>}
      <div className="flex gap-2">
        <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={busy !== null} onClick={() => start('ios')}>
          {busy === 'ios' ? <Loader2 className="size-3.5 animate-spin" /> : <Smartphone className="size-3.5" />}
          {t('toolArea.startIos')}
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-ui" disabled={busy !== null} onClick={() => start('android')}>
          {busy === 'android' && <Loader2 className="size-3.5 animate-spin" />}
          {t('toolArea.startAndroid')}
        </Button>
      </div>
    </div>
  )
}

/**
 * The blocks a screen's step needs, open by themselves when it begins (Theo, 2026-10-21: « l'affichage de quelques
 * blocs par défaut »), at the width the screen needs — a ticket's, a release's. `stage` null: not read yet, nothing
 * moves. Closed or added after, your choice holds until the step changes; the step seen is kept with the screen.
 */
export function useStageBlocks(stage: string | null, blocks: string[], width?: number): void {
  const tools = useTools()
  const sig = blocks.join(',')
  useEffect(() => {
    if (stage === null) return
    if (tools.stageOf() !== stage) {
      tools.setStage(stage)
      tools.showOnly(blocks, width)
    } else if (width) tools.sizeTo(width)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, sig, tools.scope])
}
