import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Globe, SquareArrowOutUpRight } from '@/components/design/icons'
import { Shortcut } from '@/components/design/misc'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TicketType } from '../../shared/templates'
import { t as tr } from '../../shared/i18n'
import { Button } from '@/components/ui/button'

/** A link to something in Jarvis, written by a session: `jarvis://ticket/<id>`. */
const JARVIS_LINK = /jarvis:\/\/ticket\/[a-z0-9]+/g

/** A web address written as plain text: clickable too. */
const WEB_LINK = /https?:\/\/[^\s"'<>`)\]]+/g

/** The system browser: the main process sends every window.open to it. */
const openOutside = (uri: string): void => void window.open(uri, '_blank')

/** Written in the terminal when its session ends. */
const ENDED = `\r\n\x1b[2m${tr('terminal.ended')}\x1b[0m\r\n`

/** Any CSS color (oklch included) to #rrggbb: xterm only reads hex and rgb. */
function toHex(c: string): string {
  if (!c || c.startsWith('#')) return c
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return c
  ctx.fillStyle = c
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** The terminal's colors, taken from the theme so it doesn't look out of place. */
function palette(): Record<string, string> {
  const v = (n: string): string => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
  const dark = document.documentElement.classList.contains('dark')
  return {
    background: toHex(v('--surface-panneau')) || (dark ? '#18181b' : '#ffffff'),
    foreground: v('--foreground') || (dark ? '#fafafa' : '#0e172a'),
    cursor: v('--primary') || '#4f46e5',
    selectionBackground: dark ? '#3f3f46' : '#e0e7ff',
  }
}

/** A path as a shell reads it: spaces and quotes escaped, the way a terminal drops a file. */
const shellQuote = (p: string): string => (/^[\w@%+=:,./-]+$/.test(p) ? p : `'${p.replace(/'/g, `'\\''`)}'`)

/**
 * A real terminal. What shows here is exactly what Claude Code draws: slash
 * commands, shift+tab, dialogs. Nothing is rewritten.
 */
export default function Terminal({
  id,
  cwd,
  slug,
  type,
  active,
  session,
  onSession,
  onOpenInside,
}: {
  id: string
  cwd: string
  slug: string
  type: TicketType
  active: boolean
  /** the id of an already known session, to resume it as is */
  session?: string
  onSession?: (session: string, worktree: string, branch: string) => void
  /** Jarvis's own browser, where the screen has one: a web link can open there */
  onOpenInside?: (url: string) => void
}): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const term = useRef<XTerm | null>(null)

  // The callback goes through a ref and is NOT in the dependencies. A caller
  // that writes `onSession={(s) => …}` creates a new function on every render:
  // the effect cleaned up and re-ran on every tick, so the terminal detached
  // and reattached every second and a half. It flickered. A terminal should
  // only remount when its IDENTITY changes.
  const onSessionRef = useRef(onSession)
  onSessionRef.current = onSession
  const onOpenInsideRef = useRef(onOpenInside)
  onOpenInsideRef.current = onOpenInside

  // A web link clicked: where to open it, asked in a small card at the pointer (as Orca does).
  // ⌘-click goes straight to the system browser, ⇧⌘-click to Jarvis's.
  const [link, setLink] = useState<{ url: string; x: number; y: number } | null>(null)
  const openLink = (e: MouseEvent, uri: string): void => {
    const ticket = /^jarvis:\/\/ticket\/([a-z0-9]+)/.exec(uri)?.[1]
    if (ticket) return void window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: ticket }))
    if (!/^https?:\/\//.test(uri)) return
    const inside = onOpenInsideRef.current
    if (e.metaKey && e.shiftKey && inside) inside(uri)
    else if (e.metaKey) openOutside(uri)
    else setLink({ url: uri, x: e.clientX, y: e.clientY })
  }
  const openLinkRef = useRef(openLink)
  openLinkRef.current = openLink

  useEffect(() => {
    if (!active || !host.current || term.current) return

    const t = new XTerm({
      fontFamily: '"Google Sans Code", ui-monospace, monospace',
      fontSize: 12,
      lineHeight: 1.35,
      cursorBlink: true,
      allowProposedApi: true,
      scrollback: 10000,
      // When the program captures the mouse, ⌥-drag still selects (then copied, below).
      macOptionClickForcesSelection: true,
      theme: palette(),
      // A link Claude Code writes as a hyperlink (OSC 8): Jarvis's own open
      // in Jarvis, the others in the browser.
      linkHandler: { activate: (e, uri) => openLinkRef.current(e, uri), allowNonHttpProtocols: true },
    })
    const fit = new FitAddon()
    t.loadAddon(fit)
    t.open(host.current)
    // A Jarvis link (`jarvis://ticket/<id>`) or a web address written as plain text: clickable too.
    t.registerLinkProvider({
      provideLinks: (y, callback) => {
        const line = t.buffer.active.getLine(y - 1)?.translateToString(true) ?? ''
        const links = [...line.matchAll(JARVIS_LINK), ...line.matchAll(WEB_LINK)].map((m) => ({
          range: { start: { x: (m.index ?? 0) + 1, y }, end: { x: (m.index ?? 0) + m[0].length, y } },
          text: m[0],
          activate: (e: MouseEvent) => openLinkRef.current(e, m[0].replace(/[.,;:]+$/, '')),
        }))
        callback(links.length ? links : undefined)
      },
    })
    fit.fit()
    term.current = t

    // Everything typed goes to the pseudo-terminal, uninterpreted.
    t.onData((d) => window.atelier.writeTerminal(id, d))

    // A selection is copied as soon as the mouse lets go, as in iTerm: no ⌘C to think of.
    const copySelection = (): void => {
      const text = t.getSelection()
      if (text) void navigator.clipboard.writeText(text)
    }
    const hostEl = host.current
    hostEl.addEventListener('mouseup', copySelection)

    const detach = window.atelier.onTerminal(
      (which, text) => which === id && t.write(text),
      (which) => which === id && t.write(ENDED),
    )

    // A session may have kept running without a screen: we reattach to it and
    // replay the full display state, instead of opening a second one.
    void window.atelier.attachTerminal(id).then((r) => {
      if (r.found) {
        if (r.state) t.write(r.state)
        if (!r.alive) t.write(ENDED)
        window.atelier.resizeTerminal(id, t.cols, t.rows)
        return
      }
      void window.atelier
        .openTerminal(id, { cwd, slug, type, cols: t.cols, rows: t.rows, session })
        .then((r) => {
          // Nothing left to type: the kickoff goes as an argument to the command,
          // and the session starts on it. We used to type it here, but `write`
          // doesn't submit — the text stayed in the input box and you had to
          // press Enter yourself.
          //
          // The worktree may have just been born with this session: opening it
          // is what creates it, on first need.
          onSessionRef.current?.(r.session, r.worktree, r.branch)
        })
    })

    const onResize = new ResizeObserver(() => {
      try {
        fit.fit()
        window.atelier.resizeTerminal(id, t.cols, t.rows)
      } catch {
        /* the container is hidden: nothing to fit */
      }
    })
    onResize.observe(host.current)

    // The theme can switch while the session runs.
    const observer = new MutationObserver(() => {
      t.options.theme = palette()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      hostEl.removeEventListener('mouseup', copySelection)
      onResize.disconnect()
      observer.disconnect()
      detach()
      // Detach, don't kill: the session keeps running in the background.
      window.atelier.detachTerminal(id)
      t.dispose()
      term.current = null
    }
  }, [id, cwd, slug, type, active, session])

  if (!active)
    return (
      <div className="flex h-full items-center justify-center bg-surface-panneau p-6 text-center">
        <p className="text-ui text-muted-foreground">{tr('terminal.pickRepo')}</p>
      </div>
    )

  // A file dropped on the terminal pastes its path, as iTerm does: Claude Code then attaches an
  // image. Pasted, not typed, so it sees a paste (bracketed paste) and recognises the image.
  return (
    <>
    {link && <LinkCard link={link} inside={onOpenInside} onClose={() => setLink(null)} />}
    <div
      ref={host}
      className="h-full w-full overflow-hidden bg-surface-panneau p-2"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files]
        if (files.length === 0) return
        e.preventDefault()
        const paths = files.map((f) => window.atelier.pathForFile(f)).filter(Boolean)
        if (paths.length === 0) return
        term.current?.paste(paths.map(shellQuote).join(' ') + ' ')
        term.current?.focus()
      }}
    />
    </>
  )
}

/**
 * Where to open a web link from a terminal: the address (copiable), then the system browser or
 * Jarvis's own, with their shortcuts — Orca's card. A click outside or Escape closes it.
 */
function LinkCard({
  link,
  inside,
  onClose,
}: {
  link: { url: string; x: number; y: number }
  inside?: (url: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const away = (e: MouseEvent): void => {
      if (!card.current?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', away)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', key)
    }
  }, [onClose])
  const go = (f: () => void): void => {
    f()
    onClose()
  }
  const row = 'flex h-8 w-full items-center gap-2 rounded-none px-2 text-left text-ui hover:bg-accent'
  return (
    <div
      ref={card}
      role="dialog"
      aria-label={tr('terminal.link.title')}
      style={{ left: Math.min(link.x, window.innerWidth - 336), top: Math.min(link.y + 12, window.innerHeight - 140) }}
      className="fixed z-50 w-80 rounded-lg border bg-surface-elevee p-1 shadow-haute"
    >
      <div className="flex items-start gap-1 px-2 py-1.5">
        <span className="line-clamp-2 min-w-0 flex-1 break-all font-mono text-note text-muted-foreground">{link.url}</span>
        <Button
          variant="ghost"
          size="icon-xs"
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(link.url)
            setCopied(true)
          }}
          title={tr('terminal.link.copy')}
          aria-label={tr('terminal.link.copy')}
          className="text-muted-foreground"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </Button>
      </div>
      <button type="button" className={row} onClick={() => go(() => openOutside(link.url))}>
        <SquareArrowOutUpRight className="size-3.5 text-muted-foreground" />
        <span className="flex-1">{tr('terminal.link.system')}</span>
        <Shortcut keys="⌘ Clic" className="text-muted-foreground" />
      </button>
      {inside && (
        <button type="button" className={row} onClick={() => go(() => inside(link.url))}>
          <Globe className="size-3.5 text-muted-foreground" />
          <span className="flex-1">{tr('terminal.link.inside')}</span>
          <Shortcut keys="⇧⌘ Clic" className="text-muted-foreground" />
        </button>
      )}
    </div>
  )
}
