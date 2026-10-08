import { useEffect, useRef } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TicketType } from '../../shared/templates'
import type { TicketPhase } from '../../shared/entities'

/** Les couleurs du terminal, prises sur le thème pour qu'il n'ait pas l'air posé là. */
function palette(): Record<string, string> {
  const v = (n: string): string => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
  const dark = document.documentElement.classList.contains('dark')
  return {
    background: v('--card') || (dark ? '#18181b' : '#ffffff'),
    foreground: v('--foreground') || (dark ? '#fafafa' : '#0e172a'),
    cursor: v('--primary') || '#4f46e5',
    selectionBackground: dark ? '#3f3f46' : '#e0e7ff',
  }
}

/**
 * Un vrai terminal. Ce qui s'shown ici est exactement ce que Claude Code
 * dessine : les commandes slash, shift+tab, les dialogues. Rien n'est réécrit.
 */
export default function Terminal({
  id,
  cwd,
  slug,
  type,
  phase,
  active,
  session,
  onSession,
}: {
  id: string
  cwd: string
  slug: string
  type: TicketType
  phase?: TicketPhase
  active: boolean
  /** l'identifiant d'une session déjà connue, pour la onResume à l'identique */
  session?: string
  onSession?: (session: string) => void
}): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const term = useRef<XTerm | null>(null)

  // Le rappel passe par une référence et NE FIGURE PAS dans les dépendances.
  // Un appelant qui écrit `onSession={(s) => …}` crée une fonction neuve à
  // chaque rendu : l'effet se nettoyait et se rejouait à chaque battement, donc
  // le terminal se détachait et se rebranchait toutes les secondes et demie. Il
  // clignotait. Un terminal ne doit se remonter que si son IDENTITÉ change.
  const rappel = useRef(onSession)
  rappel.current = onSession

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

    // Tout ce qu'on tape part au pseudo-terminal, sans interprétation.
    t.onData((d) => window.atelier.writeTerminal(id, d))

    const detach = window.atelier.onTerminal(
      (quel, text) => quel === id && t.write(text),
      (quel) => quel === id && t.write('\r\n\x1b[2m— session terminée —\x1b[0m\r\n'),
    )

    // Une session peut avoir continué sans écran : on se rebranche topLevel et on
    // réécrit l'état complet de l'affichage, au lieu d'en openPanel une seconde.
    void window.atelier.attachTerminal(id).then((r) => {
      if (r.trouve) {
        if (r.state) t.write(r.state)
        if (!r.vivant) t.write('\r\n\x1b[2m— session terminée —\x1b[0m\r\n')
        window.atelier.resizeTerminal(id, t.cols, t.rows)
        return
      }
      void window.atelier
        .openTerminal(id, { cwd, slug, type, phase, cols: t.cols, rows: t.rows, session })
        .then((r) => {
          rappel.current?.(r.session)
          if (!r.consigne) return
          // La consigne est TAPÉE, par le même canal que les frappes. Écrite
          // depuis le processus principal, elle partait avant que la TUI ait fini
          // de négocier avec le terminal : elle atterrissait sous la boîte de
          // saisie au lieu d'y entrer. Ici, xterm est attaché et répond aux
          // requêtes de la TUI — on attend qu'elle se soit dessinée, et on tape.
          setTimeout(() => window.atelier.writeTerminal(id, r.consigne), 1500)
        })
    })

    const onResize = new ResizeObserver(() => {
      try {
        fit.fit()
        window.atelier.resizeTerminal(id, t.cols, t.rows)
      } catch {
        /* le conteneur est caché : rien à ajuster */
      }
    })
    onResize.observe(host.current)

    // Le thème peut basculer pendant que la session isRunning.
    const observer = new MutationObserver(() => {
      t.options.theme = palette()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      onResize.disconnect()
      observer.disconnect()
      detach()
      // On se détache, on ne tue pas : la session continue en arrière-plan.
      window.atelier.detachTerminal(id)
      t.dispose()
      term.current = null
    }
  }, [id, cwd, slug, type, phase, active, session])

  if (!active)
    return (
      <div className="flex h-full items-center justify-center bg-card p-6 text-center">
        <p className="max-w-[40ch] text-sm text-muted-foreground">
          Choisis un dépôt, puis démarre la session : c&apos;est le dossier qui lui donne son
          contexte.
        </p>
      </div>
    )

  return <div ref={host} className="h-full w-full overflow-hidden bg-card p-2" />
}
