import { useEffect, useRef } from 'react'
import { Terminal as XTerm } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { TypeTicket } from '../../partage/modeles'

/** Les couleurs du terminal, prises sur le thème pour qu'il n'ait pas l'air posé là. */
function palette(): Record<string, string> {
  const v = (n: string): string => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
  const sombre = document.documentElement.classList.contains('dark')
  return {
    background: v('--card') || (sombre ? '#0f172a' : '#ffffff'),
    foreground: v('--foreground') || (sombre ? '#f1f5f9' : '#0e172a'),
    cursor: v('--primary') || '#4f46e5',
    selectionBackground: sombre ? '#312e81' : '#e0e7ff',
  }
}

/**
 * Un vrai terminal. Ce qui s'affiche ici est exactement ce que Claude Code
 * dessine : les commandes slash, shift+tab, les dialogues. Rien n'est réécrit.
 */
export default function Terminal({
  id,
  cwd,
  slug,
  type,
  actif,
  session,
  surSession,
}: {
  id: string
  cwd: string
  slug: string
  type: TypeTicket
  actif: boolean
  /** l'identifiant d'une session déjà connue, pour la reprendre à l'identique */
  session?: string
  surSession?: (session: string) => void
}): React.JSX.Element {
  const hote = useRef<HTMLDivElement>(null)
  const terme = useRef<XTerm | null>(null)

  useEffect(() => {
    if (!actif || !hote.current || terme.current) return

    const t = new XTerm({
      fontFamily: '"Google Sans Code", ui-monospace, monospace',
      fontSize: 12,
      lineHeight: 1.35,
      cursorBlink: true,
      allowProposedApi: true,
      scrollback: 10000,
      theme: palette(),
    })
    const ajuste = new FitAddon()
    t.loadAddon(ajuste)
    t.open(hote.current)
    ajuste.fit()
    terme.current = t

    // Tout ce qu'on tape part au pseudo-terminal, sans interprétation.
    t.onData((d) => window.atelier.ecrireAuTerminal(id, d))

    const detache = window.atelier.surTerminal(
      (quel, texte) => quel === id && t.write(texte),
      (quel) => quel === id && t.write('\r\n\x1b[2m— session terminée —\x1b[0m\r\n'),
    )

    // Une session peut avoir continué sans écran : on se rebranche dessus et on
    // réécrit l'état complet de l'affichage, au lieu d'en ouvrir une seconde.
    void window.atelier.rattacherTerminal(id).then((r) => {
      if (r.trouve) {
        if (r.etat) t.write(r.etat)
        if (!r.vivant) t.write('\r\n\x1b[2m— session terminée —\x1b[0m\r\n')
        window.atelier.tailleTerminal(id, t.cols, t.rows)
        return
      }
      void window.atelier
        .ouvrirTerminal(id, { cwd, slug, type, colonnes: t.cols, lignes: t.rows, session })
        .then((s) => surSession?.(s))
    })

    const auRedimensionnement = new ResizeObserver(() => {
      try {
        ajuste.fit()
        window.atelier.tailleTerminal(id, t.cols, t.rows)
      } catch {
        /* le conteneur est caché : rien à ajuster */
      }
    })
    auRedimensionnement.observe(hote.current)

    // Le thème peut basculer pendant que la session tourne.
    const observateur = new MutationObserver(() => {
      t.options.theme = palette()
    })
    observateur.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      auRedimensionnement.disconnect()
      observateur.disconnect()
      detache()
      // On se détache, on ne tue pas : la session continue en arrière-plan.
      window.atelier.detacherTerminal(id)
      t.dispose()
      terme.current = null
    }
  }, [id, cwd, slug, type, actif, session, surSession])

  if (!actif)
    return (
      <div className="flex h-full items-center justify-center bg-card p-6 text-center">
        <p className="max-w-[40ch] text-sm text-muted-foreground">
          Choisis un dépôt, puis démarre la session : c&apos;est le dossier qui lui donne son
          contexte.
        </p>
      </div>
    )

  return <div ref={hote} className="h-full w-full overflow-hidden bg-card p-2" />
}
