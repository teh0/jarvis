import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ArrowLeft, ArrowRight, ExternalLink, Loader2, RotateCw, TriangleAlert } from 'lucide-react'

/**
 * Une page web, dans l'atelier, en onglet à côté du ticket.
 *
 * Elle existe pour une raison très concrète : une session qui lance un serveur
 * de développement n'a aucun moyen de nous le montrer. Elle écrit « c'est sur
 * http://localhost:8080 » dans un terminal, et il faut aller ouvrir un
 * navigateur à côté, le retrouver à chaque fois, et deviner lequel va avec quel
 * ticket. Ici, elle appelle l'outil `apercu` et la page est sous les yeux.
 *
 * La page tourne dans une `<webview>` : son propre processus, sans notre
 * preload et sans node. Elle n'a aucun accès à l'atelier — c'est le web, pas une
 * extension de l'app.
 */

type Vue = HTMLElement & {
  reload: () => void
  goBack: () => void
  goForward: () => void
  canGoBack: () => boolean
  canGoForward: () => boolean
  getURL: () => string
  loadURL: (u: string) => Promise<void>
}

export default function Navigateur({
  url,
  ticket,
}: {
  url: string
  /** Pour isoler les cookies et le stockage par ticket. */
  ticket: string
}): React.JSX.Element {
  const vue = useRef<Vue | null>(null)
  const [adresse, setAdresse] = useState(url)
  const [saisie, setSaisie] = useState(url)
  const [charge, setCharge] = useState(url !== '')
  const [panne, setPanne] = useState('')
  const [peutReculer, setPeutReculer] = useState(false)
  const [peutAvancer, setPeutAvancer] = useState(false)
  // Ouvert depuis la barre d'outils, sans page posée par une session : pas
  // d'adresse tant qu'on n'en a pas tapé une.
  const [depart, setDepart] = useState(url)
  const montee = depart !== ''

  useEffect(() => {
    const v = vue.current
    if (!v) return
    const majNavigation = (): void => {
      setPeutReculer(v.canGoBack())
      setPeutAvancer(v.canGoForward())
    }
    const debut = (): void => {
      setCharge(true)
      setPanne('')
    }
    const fin = (): void => {
      setCharge(false)
      setAdresse(v.getURL())
      setSaisie(v.getURL())
      majNavigation()
    }
    // Un serveur de développement qu'on ouvre trop tôt n'est pas encore là. On
    // le DIT, avec le bouton pour réessayer : une page blanche laisse croire que
    // l'aperçu est cassé alors que c'est le serveur qui démarre encore.
    const rate = (e: Event): void => {
      const d = e as Event & { errorDescription?: string; errorCode?: number }
      if (d.errorCode === -3) return // navigation abandonnée, pas une erreur
      setCharge(false)
      setPanne(d.errorDescription || 'La page ne répond pas.')
    }
    v.addEventListener('did-start-loading', debut)
    v.addEventListener('did-stop-loading', fin)
    v.addEventListener('did-fail-load', rate)
    return () => {
      v.removeEventListener('did-start-loading', debut)
      v.removeEventListener('did-stop-loading', fin)
      v.removeEventListener('did-fail-load', rate)
    }
  }, [montee])

  const aller = (ou: string): void => {
    const propre = /^https?:\/\//i.test(ou) ? ou : `https://${ou}`
    setSaisie(propre)
    if (!montee) setDepart(propre)
    else void vue.current?.loadURL(propre)
  }

  const bouton =
    'flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:hover:bg-transparent'

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
        <button
          className={bouton}
          disabled={!peutReculer}
          onClick={() => vue.current?.goBack()}
          title="Reculer"
          aria-label="Reculer"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          className={bouton}
          disabled={!peutAvancer}
          onClick={() => vue.current?.goForward()}
          title="Avancer"
          aria-label="Avancer"
        >
          <ArrowRight className="size-4" />
        </button>
        <button className={bouton} onClick={() => vue.current?.reload()} title="Recharger" aria-label="Recharger">
          {charge ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
        </button>
        <input
          autoFocus={!montee}
          placeholder="Adresse de la page, puis Entrée"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') aller(saisie.trim())
          }}
          spellCheck={false}
          aria-label="Adresse"
          className="min-w-0 flex-1 rounded-md bg-muted px-3 py-1 font-mono text-ui outline-none focus:bg-background focus:ring-1 focus:ring-ring/40"
        />
        <button
          className={bouton}
          disabled={!montee}
          onClick={() => window.open(adresse, '_blank')}
          title="Ouvrir dans le navigateur du système"
          aria-label="Ouvrir dans le navigateur du système"
        >
          <ExternalLink className="size-3.5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1 bg-white dark:bg-neutral-900">
        {!montee && (
          <div className="absolute inset-0 flex items-center justify-center bg-background">
            <p className="text-ui text-muted-foreground">Aucune page ouverte.</p>
          </div>
        )}
        {montee && <webview
          ref={vue as unknown as React.Ref<HTMLWebViewElement>}
          src={depart}
          /* Chaque ticket a son propre stockage : deux tickets sur deux projets
             ne se partagent ni session ni cookie. React ne connaît pas cet
             attribut propre à Electron, d'où le passage par un objet élargi
             plutôt qu'une redéclaration du type, qui entrait en conflit. */
          {...({ partition: `persist:apercu-${ticket}` } as Record<string, string>)}
          className={cn('size-full', panne && 'invisible')}
        />}
        {panne !== '' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background text-center">
            <TriangleAlert className="size-5 text-trait" />
            <p className="max-w-[46ch] text-ui text-muted-foreground">{panne}</p>
            <p className="max-w-[46ch] text-ui text-muted-foreground">
              Un serveur de développement met parfois quelques secondes à démarrer.
            </p>
            <button
              onClick={() => {
                setPanne('')
                void vue.current?.loadURL(adresse)
              }}
              className="rounded-md border px-3 py-1.5 text-ui transition-colors hover:bg-accent"
            >
              Réessayer
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
