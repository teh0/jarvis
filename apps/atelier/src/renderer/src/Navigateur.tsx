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

type WebviewElement = HTMLElement & {
  reload: () => void
  goBack: () => void
  goForward: () => void
  canGoBack: () => boolean
  canGoForward: () => boolean
  getURL: () => string
  loadURL: (u: string) => Promise<void>
}

export default function Browser({
  url,
  ticket,
}: {
  url: string
  /** Pour isoler les cookies et le stockage par ticket. */
  ticket: string
}): React.JSX.Element {
  const webviewRef = useRef<WebviewElement | null>(null)
  const [address, setAddress] = useState(url)
  const [input, setInput] = useState(url)
  const [loading, setLoading] = useState(url !== '')
  const [loadError, setLoadError] = useState('')
  const [canGoBack, setCanGoBack] = useState(false)
  const [canGoForward, setCanGoForward] = useState(false)
  // Ouvert depuis la barre d'outils, sans page posée par une session : pas
  // d'adresse tant qu'on n'en a pas tapé une.
  const [startUrl, setStartUrl] = useState(url)
  const mounted = startUrl !== ''

  useEffect(() => {
    const v = webviewRef.current
    if (!v) return
    const updateNavigation = (): void => {
      setCanGoBack(v.canGoBack())
      setCanGoForward(v.canGoForward())
    }
    const onStart = (): void => {
      setLoading(true)
      setLoadError('')
    }
    const onStop = (): void => {
      setLoading(false)
      setAddress(v.getURL())
      setInput(v.getURL())
      updateNavigation()
    }
    // Un serveur de développement qu'on ouvre trop tôt n'est pas encore là. On
    // le DIT, avec le bouton pour réessayer : une page blanche laisse croire que
    // l'aperçu est cassé alors que c'est le serveur qui démarre encore.
    const onFail = (e: Event): void => {
      const d = e as Event & { errorDescription?: string; errorCode?: number }
      if (d.errorCode === -3) return // navigation abandonnée, pas une erreur
      setLoading(false)
      setLoadError(d.errorDescription || 'La page ne répond pas.')
    }
    v.addEventListener('did-start-loading', onStart)
    v.addEventListener('did-stop-loading', onStop)
    v.addEventListener('did-fail-load', onFail)
    return () => {
      v.removeEventListener('did-start-loading', onStart)
      v.removeEventListener('did-stop-loading', onStop)
      v.removeEventListener('did-fail-load', onFail)
    }
  }, [mounted])

  const navigate = (target: string): void => {
    const normalized = /^https?:\/\//i.test(target) ? target : `https://${target}`
    setInput(normalized)
    if (!mounted) setStartUrl(normalized)
    else void webviewRef.current?.loadURL(normalized)
  }

  const buttonClass =
    'flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:hover:bg-transparent'

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
        <button
          className={buttonClass}
          disabled={!canGoBack}
          onClick={() => webviewRef.current?.goBack()}
          title="Reculer"
          aria-label="Reculer"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          className={buttonClass}
          disabled={!canGoForward}
          onClick={() => webviewRef.current?.goForward()}
          title="Avancer"
          aria-label="Avancer"
        >
          <ArrowRight className="size-4" />
        </button>
        <button className={buttonClass} onClick={() => webviewRef.current?.reload()} title="Recharger" aria-label="Recharger">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
        </button>
        <input
          autoFocus={!mounted}
          placeholder="Adresse de la page, puis Entrée"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') navigate(input.trim())
          }}
          spellCheck={false}
          aria-label="Adresse"
          className="min-w-0 flex-1 rounded-md bg-muted px-3 py-1 font-mono text-ui outline-none focus:bg-background focus:ring-1 focus:ring-ring/40"
        />
        <button
          className={buttonClass}
          disabled={!mounted}
          onClick={() => window.open(address, '_blank')}
          title="Ouvrir dans le navigateur du système"
          aria-label="Ouvrir dans le navigateur du système"
        >
          <ExternalLink className="size-3.5" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1 bg-white dark:bg-neutral-900">
        {!mounted && (
          <div className="absolute inset-0 flex items-center justify-center bg-background">
            <p className="text-ui text-muted-foreground">Aucune page ouverte.</p>
          </div>
        )}
        {mounted && <webview
          ref={webviewRef as unknown as React.Ref<HTMLWebViewElement>}
          src={startUrl}
          /* Chaque ticket a son propre stockage : deux tickets sur deux projets
             ne se partagent ni session ni cookie. React ne connaît pas cet
             attribut propre à Electron, d'où le passage par un objet élargi
             plutôt qu'une redéclaration du type, qui entrait en conflit. */
          {...({ partition: `persist:apercu-${ticket}` } as Record<string, string>)}
          className={cn('size-full', loadError && 'invisible')}
        />}
        {loadError !== '' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background text-center">
            <TriangleAlert className="size-5 text-trait" />
            <p className="max-w-[46ch] text-ui text-muted-foreground">{loadError}</p>
            <p className="max-w-[46ch] text-ui text-muted-foreground">
              Un serveur de développement met parfois quelques secondes à démarrer.
            </p>
            <button
              onClick={() => {
                setLoadError('')
                void webviewRef.current?.loadURL(address)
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
