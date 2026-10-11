import { useEffect, useRef } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TicketType } from '../../shared/templates'
import { t as tr } from '../../shared/i18n'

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
    })
    const fit = new FitAddon()
    t.loadAddon(fit)
    t.open(host.current)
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

  return <div ref={host} className="h-full w-full overflow-hidden bg-surface-panneau p-2" />
}
