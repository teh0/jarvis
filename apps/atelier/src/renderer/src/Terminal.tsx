import { useEffect, useRef } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TicketType } from '../../shared/templates'
import { t as tr } from '../../shared/i18n'

/** A link to something in Jarvis, written by a session: `jarvis://ticket/<id>`. */
const JARVIS_LINK = /jarvis:\/\/ticket\/[a-z0-9]+/g

/** Open a link from a terminal: Jarvis's own in Jarvis (App listens), the others in the browser. */
function openLink(uri: string): void {
  const ticket = /^jarvis:\/\/ticket\/([a-z0-9]+)/.exec(uri)?.[1]
  if (ticket) window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: ticket }))
  else if (/^https?:\/\//.test(uri)) window.open(uri, '_blank')
}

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
}: {
  id: string
  cwd: string
  slug: string
  type: TicketType
  active: boolean
  /** the id of an already known session, to resume it as is */
  session?: string
  onSession?: (session: string, worktree: string, branch: string) => void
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

  useEffect(() => {
    if (!active || !host.current || term.current) return

    const t = new XTerm({
      fontFamily: '"Google Sans Code", ui-monospace, monospace',
      fontSize: 12,
      lineHeight: 1.35,
      cursorBlink: true,
      allowProposedApi: true,
      scrollback: 10000,
      theme: palette(),
      // A link Claude Code writes as a hyperlink (OSC 8): Jarvis's own open
      // in Jarvis, the others in the browser.
      linkHandler: { activate: (_e, uri) => openLink(uri), allowNonHttpProtocols: true },
    })
    const fit = new FitAddon()
    t.loadAddon(fit)
    t.open(host.current)
    // A Jarvis link written as plain text (`jarvis://ticket/<id>`): clickable too.
    t.registerLinkProvider({
      provideLinks: (y, callback) => {
        const line = t.buffer.active.getLine(y - 1)?.translateToString(true) ?? ''
        const links = [...line.matchAll(JARVIS_LINK)].map((m) => ({
          range: { start: { x: (m.index ?? 0) + 1, y }, end: { x: (m.index ?? 0) + m[0].length, y } },
          text: m[0],
          activate: () => openLink(m[0]),
        }))
        callback(links.length ? links : undefined)
      },
    })
    fit.fit()
    term.current = t

    // Everything typed goes to the pseudo-terminal, uninterpreted.
    t.onData((d) => window.atelier.writeTerminal(id, d))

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
  )
}
