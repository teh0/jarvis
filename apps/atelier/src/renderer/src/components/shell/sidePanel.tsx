// The shell's right-hand panel: the browser, the device, the design tool, a mission's ticket or a subagent's thread.
import { useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { Draw, Loader2, Maximize2, Minimize2, PopOut, X } from '@/components/ui/icons'
import { AgentThread } from '@/components/conversation/agentThread'
import { ChangesPanel } from '@/components/conversation/changes'
import Browser from '@/components/shell/browser'
import { DeviceStart } from '@/components/shell/deviceStart'
import TicketWindow from '@/components/mission/ticketWindow'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import type { Panel } from '@/components/shell/place'

/** The width the person gave the panel, kept for the next one: a share of the window, or pixels dragged. */
const WIDTH = 'jarvis.shell.panelWidth'

/**
 * The design tool in the person's language: its own settings (OpenPencil keeps them in the page's storage) get
 * `fr` once, when no language was ever chosen there; a choice made in the tool afterwards stays.
 */
const DESIGN_SETUP = `(() => {
  const key = 'openpencil-rust-web-settings::anon'
  let s = {}
  try { s = JSON.parse(localStorage.getItem(key) || '{}') } catch {}
  if (s.locale) return false
  localStorage.setItem(key, JSON.stringify({ version: 1, ...s, locale: 'fr' }))
  return true
})()`
type Width = 'half' | number | null
const readWidth = (): Width => {
  try {
    const v = localStorage.getItem(WIDTH)
    return v === 'half' ? 'half' : v && Number(v) > 0 ? Number(v) : null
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
      setWidth(w)
      keepWidth(w)
    },
  }
}

/** Its left edge, dragged: the panel follows the pointer, the page under it (a webview) kept from taking the drag. */
function ResizeEdge({ onWidth }: { onWidth: (px: number) => void }): React.JSX.Element {
  const [dragging, setDragging] = useState(false)
  return (
    <>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('shell.panel.resize')}
        className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize transition-colors duration-120 hover:bg-active/40 data-[on=true]:bg-active/60"
        data-on={dragging}
        onPointerDown={(e) => {
          e.preventDefault()
          const aside = e.currentTarget.parentElement
          const box = aside?.parentElement?.getBoundingClientRect()
          if (!aside || !box) return
          setDragging(true)
          const right = aside.getBoundingClientRect().right
          const move = (ev: PointerEvent): void => onWidth(Math.round(Math.min(box.width * 0.8, Math.max(320, right - ev.clientX))))
          const up = (): void => {
            setDragging(false)
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', up)
          }
          window.addEventListener('pointermove', move)
          window.addEventListener('pointerup', up)
        }}
      />
      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}
    </>
  )
}

/**
 * The right-hand panel (GLOSSARY.md, 'Right-hand panel'): the browser, the device, the design tool or a mission's
 * ticket beside the main area, one at a time; its head says what it holds, widens it to half the window, its × closes
 * it; its left edge drags.
 */
export function SidePanel({ panel, projectName, projects, onChange, onClose }: { panel: Panel; projectName: string; projects: Project[]; onChange: (p: Panel) => void; onClose: () => void }): React.JSX.Element {
  const { width, set } = usePanelWidth()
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
        ? t('shell.panel.device')
        : panel.kind === 'design'
          ? t('shell.panel.design')
          : (panel.kind === 'ticket' && panel.label) || t('shell.panel.ticket')
  const project = panel.kind === 'ticket' ? projects.find((p) => p.path === panel.project) : undefined
  // Each kind's own width until the person sets one: a phone's frame, a thread, a page, a canvas.
  const own = panel.kind === 'device' ? 'w-panel' : panel.kind === 'agent' ? 'w-[min(520px,42%)]' : panel.kind === 'design' ? 'w-1/2' : 'w-[min(560px,45%)]'
  const frame = cn('relative flex shrink-0 flex-col border-l border-region bg-column', width === null && own, width === 'half' && 'w-1/2')
  const style = typeof width === 'number' ? { width } : undefined
  const edge = <ResizeEdge onWidth={set} />
  // A subagent's thread brings its own head: its face, its task, who sent it.
  if (panel.kind === 'changes')
    return (
      <aside className={frame} style={style}>
        {edge}
        <ChangesPanel cwd={panel.cwd} head={panel.head} files={panel.files} file={panel.file} onFile={(file) => onChange({ ...panel, file })} onClose={onClose} />
      </aside>
    )
  if (panel.kind === 'agent')
    return (
      <aside className={frame} style={style}>
        {edge}
        <AgentThread key={panel.callId} chatKey={panel.chatKey} project={panel.project} cwd={panel.cwd} callId={panel.callId} known={{ type: panel.type ?? '', task: panel.task ?? '', at: panel.at ?? '' }} onClose={onClose} />
      </aside>
    )
  // Half the window: asked for, or the design tool's own width until another is set.
  const half = width === 'half' || (width === null && panel.kind === 'design')
  return (
    <aside className={frame} style={style}>
      {edge}
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-region pr-2 pl-4 select-none">
        {panel.kind === 'design' ? <Draw className="size-4 shrink-0 text-muted" aria-hidden /> : <AppIcon app={panel.kind === 'page' ? 'browser' : panel.kind} className="size-4 shrink-0 text-muted" />}
        <span className="min-w-0 flex-1 truncate heading-sm text-default">{title}</span>
        {projectName && <span className="max-w-[40%] shrink-0 truncate text-xs text-muted">{projectName}</span>}
        {/* A page (the browser, the design tool) in a window of its own, outside Jarvis's: the panel closes, the page goes on there. */}
        {(panel.kind === 'page' || panel.kind === 'design') && panel.url && (
          <Button
            variant="quiet"
            size="icon-sm"
            type="button"
            onClick={() => {
              void window.atelier.popOut(panel.url, title, panel.kind === 'design' ? 'design' : panel.project)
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
          onClick={() => set(half ? (panel.kind === 'design' ? 560 : null) : 'half')}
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
        {panel.kind === 'ticket' ? (
          project ? <TicketWindow project={project} session={panel.session} ticket={panel.ticket} /> : null
        ) : panel.kind === 'device' && !panel.url ? (
          <DeviceStart onStarted={(url) => onChange({ kind: 'device', url })} />
        ) : panel.kind === 'design' && !panel.url ? (
          <EmptyState icon={panel.missing || !panel.project ? Draw : Loader2}>{!panel.project ? t('shell.panel.designNoProject') : panel.missing ? t('shell.panel.designMissing') : t('shell.panel.designStarting')}</EmptyState>
        ) : (
          <Browser
            key={panel.kind}
            url={panel.url}
            bare={panel.kind === 'design'}
            setup={panel.kind === 'design' ? DESIGN_SETUP : undefined}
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
