// The shell's right-hand panel: the browser, the device, a mission's ticket or a subagent's thread.
import { useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { Maximize2, Minimize2, PopOut, X } from '@/components/ui/icons'
import { AgentThread } from '@/components/conversation/agentThread'
import { AtWorkPanel } from '@/components/conversation/atWork'
import { ChangesPanel } from '@/components/conversation/changes'
import Browser from '@/components/shell/browser'
import { DeviceStart } from '@/components/shell/deviceStart'
import TicketWindow from '@/components/mission/ticketWindow'
import { DocView } from '@/components/shell/docView'
import { FolderView } from '@/components/shell/folderView'
import { FlowPanel } from '@/components/flow/flowPanel'
import { Button } from '@/components/ui/button'
import type { Panel } from '@/components/shell/place'
import { useFileStamp } from '@/lib/fileStamp'

/** The width the person gave the panel, kept for the next one: a share of the window, or pixels dragged. */
const WIDTH = 'jarvis.shell.panelWidth'
/** Never narrower: a panel dragged thinner than this would vanish and its edge with it. */
const MIN = 320
type Width = 'half' | number | null
const readWidth = (): Width => {
  try {
    const v = localStorage.getItem(WIDTH)
    return v === 'half' ? 'half' : v && Number(v) >= MIN ? Number(v) : null
  } catch {
    return null
  }
}
const keepWidth = (w: Width): void => {
  try {
    if (w === null) localStorage.removeItem(WIDTH)
    else localStorage.setItem(WIDTH, String(w))
  } catch {
    /* a private window: the width lasts this session */
  }
}

/**
 * Its width (Theo, 2026-11-05: « un bouton pour étendre l'affichage de ce panel à 50 % de l'outil Jarvis et la
 * possibilité de drag and drop la zone »): each kind's own by default, half the window from the head's button, or
 * what its left edge was dragged to — kept from one panel to the next.
 */
function usePanelWidth(): { width: Width; set: (w: Width) => void } {
  const [width, setWidth] = useState<Width>(readWidth)
  return {
    width,
    set: (w) => {
      const kept = typeof w === 'number' && !(w >= MIN) ? null : w
      setWidth(kept)
      keepWidth(kept)
    },
  }
}

/** The first ancestor that has a box: a `display: contents` wrapper (the shell's, around a shown panel) measures 0. */
function boxOf(el: HTMLElement | null): DOMRect | null {
  for (let e = el; e; e = e.parentElement) {
    const r = e.getBoundingClientRect()
    if (r.width > 0) return r
  }
  return null
}

/**
 * Its left edge, dragged: the panel follows the pointer, held by the edge even over the page (a webview) beside it.
 * Double-clicked, it goes back to its own width (Theo, 2026-12-16: a double click on the edge made the panel vanish).
 */
export function ResizeEdge({ onWidth, onReset }: { onWidth: (px: number) => void; onReset?: () => void }): React.JSX.Element {
  const [from, setFrom] = useState<{ right: number; max: number } | null>(null)
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('shell.panel.resize')}
      className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize transition-colors duration-120 hover:bg-active/40 data-[on=true]:bg-active/60"
      data-on={from !== null}
      onPointerDown={(e) => {
        const aside = e.currentTarget.parentElement
        const box = boxOf(aside?.parentElement ?? null)
        if (!aside || !box) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        setFrom({ right: aside.getBoundingClientRect().right, max: box.width * 0.8 })
      }}
      onPointerMove={(e) => from && onWidth(Math.round(Math.max(MIN, Math.min(from.max, from.right - e.clientX))))}
      onDoubleClick={onReset}
      onPointerUp={() => setFrom(null)}
      onPointerCancel={() => setFrom(null)}
    />
  )
}

/**
 * The right-hand panel (GLOSSARY.md, 'Right-hand panel'): the browser, the device or a mission's
 * ticket beside the main area, one at a time; its head says what it holds, widens it to half the window, its × closes
 * it; its left edge drags.
 */
export function SidePanel({ panel, owner = '', projectName, projects, onChange, onClose }: { panel: Panel; /** the conversation it is beside (shell/panels.ts) */ owner?: string; projectName: string; projects: Project[]; onChange: (p: Panel) => void; onClose: () => void }): React.JSX.Element {
  const { width, set } = usePanelWidth()
  const stamp = useFileStamp(panel.kind === 'page' ? panel.project : '', panel.kind === 'page' ? panel.url : '')
  const host = (u: string): string => {
    try {
      return new URL(u).host
    } catch {
      return u
    }
  }
  const title =
    panel.kind === 'page'
      ? panel.title || (panel.url ? host(panel.url) : t('shell.panel.browser'))
      : panel.kind === 'device'
        ? t(panel.phone ? 'shell.panel.phone' : 'shell.panel.device')
        : panel.kind === 'doc'
          ? panel.title
          : panel.kind === 'folder'
            ? panel.cwd.split('/').pop() || panel.cwd
          : panel.kind === 'flow'
            ? panel.title
          : (panel.kind === 'ticket' && panel.label) || t('shell.panel.ticket')
  const project = panel.kind === 'ticket' ? projects.find((p) => p.path === panel.project) : undefined
  // Each kind's own width until the person sets one: a phone's frame, a thread, a page, a canvas.
  const own = panel.kind === 'device' ? 'w-panel' : panel.kind === 'agent' ? 'w-[min(520px,42%)]' : 'w-[min(560px,45%)]'
  // Whatever width it was given (a wider window then, a drag), the view beside it keeps room enough to read and act in
  // (Theo, 2026-11-06: the decisions opened over the whole Design page, its pieces out of reach).
  const frame = cn('relative flex shrink-0 flex-col border-l border-region bg-column max-w-[calc(100%-22rem)]', width === null && own, width === 'half' && 'w-1/2')
  const style = typeof width === 'number' ? { width } : undefined
  const edge = <ResizeEdge onWidth={set} onReset={() => set(null)} />
  // A subagent's thread brings its own head: its face, its task, who sent it.
  if (panel.kind === 'changes')
    return (
      <aside className={frame} style={style}>
        {edge}
        <ChangesPanel cwd={panel.cwd} head={panel.head} files={panel.files} file={panel.file} onFile={(file) => onChange({ ...panel, file })} onClose={onClose} />
      </aside>
    )
  if (panel.kind === 'tasks')
    return (
      <aside className={frame} style={style}>
        {edge}
        <AtWorkPanel chatKey={panel.chatKey} project={panel.project} cwd={panel.cwd} onClose={onClose} />
      </aside>
    )
  if (panel.kind === 'agent')
    return (
      <aside className={frame} style={style}>
        {edge}
        <AgentThread key={panel.callId} chatKey={panel.chatKey} project={panel.project} cwd={panel.cwd} callId={panel.callId} known={{ type: panel.type ?? '', task: panel.task ?? '', at: panel.at ?? '' }} onClose={onClose} />
      </aside>
    )
  const half = width === 'half'
  return (
    <aside className={frame} style={style}>
      {edge}
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-region pr-2 pl-4 select-none">
        <AppIcon app={panel.kind === 'page' ? 'browser' : panel.kind === 'doc' ? 'foundation' : panel.kind === 'folder' ? 'git' : panel.kind === 'flow' ? 'source' : panel.kind} className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate heading-sm text-default">{title}</span>
        {projectName && projectName !== title && <span className="max-w-[40%] shrink-0 truncate text-xs text-muted">{projectName}</span>}
        {/* A page of the browser in a window of its own, outside Jarvis's: the panel closes, the page goes on there. */}
        {panel.kind === 'page' && panel.url && (
          <Button
            variant="quiet"
            size="icon-sm"
            type="button"
            onClick={() => {
              void window.atelier.popOut(panel.url, title, panel.project)
              onClose()
            }}
            title={t('shell.panel.popOut')}
            aria-label={t('shell.panel.popOut')}
          >
            <PopOut className="size-4" />
          </Button>
        )}
        <Button
          variant="quiet"
          size="icon-sm"
          type="button"
          onClick={() => set(half ? null : 'half')}
          title={half ? t('shell.panel.narrow') : t('shell.panel.widen')}
          aria-label={half ? t('shell.panel.narrow') : t('shell.panel.widen')}
        >
          {half ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </Button>
        <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={t('shell.panel.close')} aria-label={t('shell.panel.close')}>
          <X className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {panel.kind === 'doc' ? (
          <DocView project={panel.project} file={panel.file} />
        ) : panel.kind === 'flow' ? (
          <FlowPanel key={`${panel.project}:${panel.file}`} project={panel.project} slug={panel.slug} file={panel.file} />
        ) : panel.kind === 'folder' ? (
          <FolderView key={`${panel.cwd}:${panel.tab ?? ''}`} cwd={panel.cwd} tab={panel.tab} />
        ) : panel.kind === 'ticket' ? (
          project ? <TicketWindow project={project} session={panel.session} ticket={panel.ticket} /> : null
        ) : panel.kind === 'device' && !panel.url ? (
          <DeviceStart onStarted={(url) => onChange({ kind: 'device', url })} />
        ) : (
          <Browser
            // A webview keeps the connection it started with: another one (a Figma account's) is another webview.
            key={`${panel.kind}:${(panel.kind === 'page' && panel.partition) || ''}`}
            url={panel.url}
            // The iPhone is Jarvis's own page of the phone, not a site: no address bar, at the panel's size.
            bare={panel.kind === 'device' && panel.phone}
            width={panel.kind === 'page' ? panel.width : undefined}
            partition={panel.kind === 'page' ? panel.partition : undefined}
            stamp={stamp}
            owner={owner}
            ticket={`discussion:${panel.kind === 'page' ? panel.project : panel.kind}`.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)}
            // A new address drops the last one's title: the page's own comes with it (a jump inside the page keeps it).
            onNavigate={(url) => onChange({ ...panel, url, ...(panel.kind === 'page' && url.split('#')[0] !== panel.url.split('#')[0] && { title: '' }) })}
            onTitle={panel.kind === 'page' ? (title) => onChange({ ...panel, title }) : undefined}
          />
        )}
      </div>
    </aside>
  )
}
