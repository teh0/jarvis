import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import { FolderTree, GitCompare, Globe, Loader2, Maximize2, Plus, Smartphone, X, type LucideIcon } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { glassClass } from '@/components/ui/card'
import { Tab } from '@/components/design/tabs'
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
type Scope = { pages: Page[]; active: string | null }
type Saved = { open: boolean; width: number; wide?: boolean; scopes: Record<string, Scope> }

const KEY = 'jarvis.tools'
const MIN = 320
const load = (): Saved => {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (x && typeof x.width === 'number' && x.scopes) return x
  } catch {
    /* private window: the default */
  }
  return { open: false, width: 440, scopes: {} }
}
const newId = (kind: Page['kind']): string => `${kind}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

type Tools = {
  /** the screen on display: whose pages the area shows */
  scope: string
  open: boolean
  /** the view or page in front, in this screen */
  active: string | null
  views: ToolView[]
  pages: Page[]
  setOpen: (v: boolean) => void
  /** open the area on a view or a page; `soft`: only if nothing else is in front (a view born alone) */
  reveal: (id: string, soft?: boolean) => void
  /** the first time this screen is on display: the area opens on this view */
  revealFirst: (id: string) => void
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
  slot: HTMLElement | null
  attach: (e: HTMLElement | null) => void
  width: number
  setWidth: (w: number) => void
  /** « Agrandir »: the area takes most of the screen (a release's drawing, a page, a diff) */
  wide: boolean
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
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved))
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
  const ids = [...(changes ? ['files', 'changes'] : []), ...views.map((v) => v.id), ...here.pages.map((p) => p.id)]
  const active = here.active && ids.includes(here.active) ? here.active : (ids[0] ?? null)
  // Open, but nothing to show on this screen: it steps aside (the home has no side views).
  const open = saved.open && ids.length > 0

  const edit = useCallback(
    (s: string, f: (x: Scope) => Scope, open?: boolean): void =>
      setSaved((x) => ({ ...x, open: open ?? x.open, scopes: { ...x.scopes, [s]: f(x.scopes[s] ?? { pages: [], active: null }) } })),
    [],
  )

  const value: Tools = {
    scope,
    open,
    active,
    views,
    pages: here.pages,
    setOpen: (v) => setSaved((x) => ({ ...x, open: v })),
    reveal: (id, soft) =>
      setSaved((x) => {
        const s = x.scopes[scope] ?? { pages: [], active: null }
        if (soft && x.open && s.active) return x
        return { ...x, open: true, scopes: { ...x.scopes, [scope]: { ...s, active: id } } }
      }),
    revealFirst: (id) =>
      setSaved((x) => (x.scopes[scope] ? x : { ...x, open: true, scopes: { ...x.scopes, [scope]: { pages: [], active: id } } })),
    openUrl: (url, o = {}) => {
      const s = o.scope ?? scope
      setSaved((x) => {
        const c = x.scopes[s] ?? { pages: [], active: null }
        const inFront = c.pages.find((p) => p.id === c.active && p.kind === 'browser') ?? (o.fresh ? undefined : c.pages.find((p) => p.kind === 'browser' && p.url === url))
        // A page a session shows comes in front only if the area was closed: it never takes the place
        // of what you're looking at (« une vue qui naît seule… sans passer devant »).
        const front = o.by !== 'jarvis' || !x.open || s !== scope
        if (inFront && !o.fresh) {
          const pages = c.pages.map((p) => (p.id === inFront.id ? { ...p, url } : p))
          return { ...x, open: true, scopes: { ...x.scopes, [s]: { pages, active: front ? inFront.id : c.active } } }
        }
        const page: Page = { id: newId('browser'), kind: 'browser', url, by: o.by ?? 'you' }
        return { ...x, open: true, scopes: { ...x.scopes, [s]: { pages: [...c.pages, page], active: front ? page.id : c.active } } }
      })
    },
    showDevice: (url, o = {}) => {
      const s = o.scope ?? scope
      setSaved((x) => {
        const c = x.scopes[s] ?? { pages: [], active: null }
        const front = o.by !== 'jarvis' || !x.open || s !== scope
        const same = c.pages.find((p) => p.kind === 'device' && (p.url === url || p.url === ''))
        const page: Page = same ? { ...same, url } : { id: newId('device'), kind: 'device', url, by: o.by ?? 'you' }
        const pages = same ? c.pages.map((p) => (p.id === same.id ? page : p)) : [...c.pages, page]
        return { ...x, open: true, scopes: { ...x.scopes, [s]: { pages, active: front ? page.id : c.active } } }
      })
    },
    toggle: (what) => {
      const kindOf = (id: string | null): string =>
        id === null ? '' : here.pages.find((p) => p.id === id)?.kind ?? (views.find((v) => v.id === id)?.device ? 'device' : 'view')
      if (open && (what === 'area' || kindOf(active) === what)) return setSaved((x) => ({ ...x, open: false }))
      if (what === 'area' && ids.length > 0) return setSaved((x) => ({ ...x, open: true }))
      if (what === 'area') what = 'browser'
      const found = what === 'device' ? (views.find((v) => v.device)?.id ?? here.pages.find((p) => p.kind === 'device')?.id) : here.pages.find((p) => p.kind === 'browser')?.id
      if (found) return edit(scope, (c) => ({ ...c, active: found }), true)
      const page: Page = { id: newId(what), kind: what, url: '', by: 'you' }
      edit(scope, (c) => ({ pages: [...c.pages, page], active: page.id }), true)
    },
    close: (id) =>
      edit(scope, (c) => {
        const k = ids.indexOf(id)
        const pages = c.pages.filter((p) => p.id !== id)
        const rest = ids.filter((x) => x !== id)
        return { pages, active: c.active === id || active === id ? (rest[k - 1] ?? rest[k] ?? null) : c.active }
      }),
    moved: (s, id, url) => edit(s, (c) => ({ ...c, pages: c.pages.map((p) => (p.id === id && p.url !== url ? { ...p, url } : p)) })),
    register: (owner, l) => setOwned((x) => ({ ...x, [owner]: l })),
    changes,
    declareChanges: (owner, source) => setSources((x) => ({ ...x, [owner]: source })),
    name: setNamed,
    slot,
    attach: setSlot,
    width: saved.width,
    setWidth: (w) => setSaved((x) => ({ ...x, width: w, wide: false })),
    wide: saved.wide === true,
    setWide: (v) => setSaved((x) => ({ ...x, wide: v })),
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
  const { slot, active, open } = useTools()
  const shaded = useShadeOn()
  // Its screen under another: its content stays out, the one in front draws alone.
  const hidden = useShadeHidden()
  const shown = open && active === id && !hidden
  const [seen, setSeen] = useState(shown)
  useEffect(() => {
    if (shown) setSeen(true)
  }, [shown])
  if (!slot || hidden || !(seen || shown)) return null
  return createPortal(<div className={cn('absolute inset-0 flex min-h-0 flex-col overflow-auto', !shaded && 'bg-surface-travail', !shown && 'hidden')}>{children}</div>, slot)
}

/** The header's buttons used to open the area; the rail on the right (`ToolRail`) carries them now. */
export function ToolButtons(_: { className?: string }): null {
  return null
}

/**
 * The rail on the right, the twin of the folded rail on the left (Theo, 2026-10-19, after WebStorm's
 * tool strips): the project's tools on top, always there, then the views of the screen in front.
 * A click opens the tool's panel, a second closes it.
 */
export function ToolRail(): React.JSX.Element {
  const tools = useTools()
  const kind = (): string => {
    if (!tools.open || !tools.active) return ''
    const p = tools.pages.find((x) => x.id === tools.active)
    return p?.kind ?? (tools.views.find((v) => v.id === tools.active)?.device ? 'device' : 'view')
  }
  const on = kind()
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
  const changesOn = tools.open && tools.active === 'changes'
  const filesOn = tools.open && tools.active === 'files'
  return (
    <nav aria-label={t('toolArea.rail')} className="flex w-12 shrink-0 flex-col items-center gap-px border-l bg-sidebar px-2 pt-1.5 pb-2">
      {item('browser', Globe, t('toolArea.browser'), on === 'browser', () => tools.toggle('browser'))}
      {item('device', Smartphone, t('toolArea.simulator'), on === 'device', () => tools.toggle('device'))}
      {tools.changes && item('files', FolderTree, t('toolArea.files'), filesOn, () => (filesOn ? tools.setOpen(false) : tools.reveal('files')))}
      {tools.changes && item('changes', GitCompare, t('toolArea.changes'), changesOn, () => (changesOn ? tools.setOpen(false) : tools.reveal('changes')), count)}
      {views.length > 0 && <span aria-hidden className="my-1.5 h-px w-5 bg-sidebar-border" />}
      {views.map((v) =>
        item(v.id, v.Icon, v.name, tools.open && tools.active === v.id, () => (tools.open && tools.active === v.id ? tools.setOpen(false) : tools.reveal(v.id)), v.count),
      )}
    </nav>
  )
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
  // The tab in front is always in sight, even when the row overflows.
  const bar = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    bar.current?.querySelector('[data-front="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [tools.active, tools.open, tools.scope])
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

  const front = tools.active === 'files' ? { name: t('toolArea.files'), count: 0 } : tools.active === 'changes' ? { name: t('toolArea.changes'), count: 0 } : (tools.views.find((v) => v.id === tools.active) ?? null)
  const partition = (scope: string): string => scope.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)

  return (
    <aside style={{ width: wide ? '60%' : `min(${width}px, 55%)` }} className={cn('relative flex min-h-0 shrink-0 flex-col border-l', shaded ? glassClass : 'bg-surface-panneau', !tools.open && 'hidden')}>
      <div className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize" onPointerDown={drag} />
      {/* A page under the pointer would swallow the drag. */}
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}
      {/* Level with the screens' 44 px header, its line continuing theirs. */}
      <div className="flex h-11 shrink-0 items-stretch shadow-[inset_0_-1px_0_var(--border)]">
        <div ref={bar} className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
          {/* A view: its name, as WebStorm titles a tool window. The rail switches between them. */}
          {front && (
            <span className="flex items-center gap-2 px-3 text-ui font-medium">
              {front.name}
              {!!front.count && <span className="font-mono text-note font-normal text-muted-foreground">{front.count}</span>}
            </span>
          )}
          {/* The browser and the device: their pages, as tabs — several can be open. */}
          {!front && tools.pages.map((p) => (
            <Tab key={p.id} active={tools.active === p.id} onClick={() => tools.reveal(p.id)} onClose={() => tools.close(p.id)} title={p.by === 'jarvis' ? `${p.url} · ${t('toolArea.byJarvis')}` : p.url || undefined}>
              {p.kind === 'device' ? <Smartphone className="size-3.5 shrink-0" /> : <Globe className="size-3.5 shrink-0" />}
              <span className={cn(p.url && p.kind === 'browser' && 'font-mono text-note')}>
                {p.kind === 'device' ? t('toolArea.simulator') : p.url ? hostOf(p.url) : t('toolArea.newPage')}
              </span>
            </Tab>
          ))}
          {!front && <Button variant="ghost" size="icon-xs" className="mx-1 shrink-0 self-center text-muted-foreground" title={t('toolArea.newPage')} aria-label={t('toolArea.newPage')} onClick={() => tools.openUrl('', { fresh: true })}>
            <Plus className="size-3.5" />
          </Button>}
        </div>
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
      </div>
      <div className={cn('relative flex min-h-0 flex-1', !shaded && 'bg-surface-travail')}>
        {/* Every screen's pages stay mounted: going to a ticket and back keeps a page where it was. */}
        {Object.entries(all.current).flatMap(([scope, pages]) =>
          pages.map((p) => (
            <div key={p.id} className={cn('absolute inset-0 flex flex-col', !(scope === tools.scope && tools.active === p.id) && 'hidden')}>
              {p.kind === 'device' && !p.url ? (
                <DeviceStart onStarted={(u) => tools.moved(scope, p.id, u)} />
              ) : (
                <Browser url={p.url} ticket={partition(scope)} onNavigate={(u) => tools.moved(scope, p.id, u)} />
              )}
            </div>
          )),
        )}
        {/* Modifs, the project's tool: drawn here, whatever the screen, on the folder the screen says. */}
        {tools.open && tools.active === 'changes' && tools.changes && (
          <div className={cn('absolute inset-0 flex min-h-0 flex-col overflow-auto', !shaded && 'bg-surface-travail')}>
            <ChangesTool key={`${tools.changes.cwd}|${JSON.stringify(tools.changes.range ?? null)}`} cwd={tools.changes.cwd} range={tools.changes.range} local={tools.changes.local} />
          </div>
        )}
        {tools.open && tools.active === 'files' && tools.changes && (
          <div className={cn('absolute inset-0 flex min-h-0 flex-col', !shaded && 'bg-surface-travail')}>
            <FilesTool key={tools.changes.cwd} cwd={tools.changes.cwd} />
          </div>
        )}
        <div ref={attach} className="contents" />
      </div>
    </aside>
  )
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
