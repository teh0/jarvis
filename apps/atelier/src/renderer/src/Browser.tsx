import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ArrowLeft, ArrowRight, Loader2, RotateCw, TriangleAlert } from '@/components/design/icons'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Og } from '@/components/bureau/og'

/**
 * A web page, inside the atelier, in a tab next to the ticket.
 *
 * It exists for a very concrete reason: a session that starts a dev server has
 * no way to show it to us. It writes "it's on http://localhost:8080" in a
 * terminal, and you have to open a browser on the side, find it again every
 * time, and guess which one goes with which ticket. Here, it calls the
 * `preview` tool and the page is right there.
 *
 * The page runs in a `<webview>`: its own process, without our preload and
 * without node. It has no access to the atelier — it's the web, not an
 * extension of the app.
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
  onNavigate,
  onTitle,
}: {
  url: string
  /** To isolate cookies and storage per ticket. */
  ticket: string
  /** where the page went, for whoever keeps its tab (the tool area) */
  onNavigate?: (url: string) => void
  /** the page's title, for the window that holds it */
  onTitle?: (title: string) => void
}): React.JSX.Element {
  // The address last reported: handed back as `url`, it's where the page already is.
  const reported = useRef('')
  const webviewRef = useRef<WebviewElement | null>(null)
  const titled = useRef(onTitle)
  titled.current = onTitle
  const [address, setAddress] = useState(url)
  const [input, setInput] = useState(url)
  const [loading, setLoading] = useState(url !== '')
  const [loadError, setLoadError] = useState('')
  const [canGoBack, setCanGoBack] = useState(false)
  const [canGoForward, setCanGoForward] = useState(false)
  // Opened from the toolbar, with no page set by a session: no address until
  // one is typed.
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
      reported.current = v.getURL()
      onNavigate?.(v.getURL())
    }
    // A dev server opened too early isn't up yet. We SAY so, with a retry
    // button: a blank page suggests the preview is broken when it's the server
    // still starting.
    const onFail = (e: Event): void => {
      const d = e as Event & { errorDescription?: string; errorCode?: number }
      if (d.errorCode === -3) return // navigation aborted, not an error
      setLoading(false)
      setLoadError(d.errorDescription || t('browser.noResponse'))
    }
    const onPageTitle = (e: Event): void => titled.current?.((e as Event & { title?: string }).title ?? '')
    v.addEventListener('page-title-updated', onPageTitle)
    v.addEventListener('did-start-loading', onStart)
    v.addEventListener('did-stop-loading', onStop)
    v.addEventListener('did-fail-load', onFail)
    return () => {
      v.removeEventListener('page-title-updated', onPageTitle)
      v.removeEventListener('did-start-loading', onStart)
      v.removeEventListener('did-stop-loading', onStop)
      v.removeEventListener('did-fail-load', onFail)
    }
  }, [mounted])

  const navigate = (target: string): void => {
    if (!target) return
    const normalized = /^https?:\/\//i.test(target) ? target : `https://${target}`
    setInput(normalized)
    if (!mounted) setStartUrl(normalized)
    else void webviewRef.current?.loadURL(normalized)
  }

  // An address sent from outside after opening (a link clicked in a terminal): the browser goes
  // there. The first one is already its start page.
  const firstUrl = useRef(url)
  useEffect(() => {
    if (!url || url === firstUrl.current || url === reported.current) return
    firstUrl.current = ''
    navigate(url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* Internet Explorer 7's bar (langage.md, « Le bureau »): round glossy back and forward, the address in a white box
          with its globe, reload at its end; the page in the system's browser on the right. */}
      <div className="border-b bg-surface-panneau flex shrink-0 items-center gap-1.5 px-2 py-1.5">
        <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground disabled:opacity-40 grid size-7 place-items-center" disabled={!canGoBack} onClick={() => webviewRef.current?.goBack()} title={t('browser.back')} aria-label={t('browser.back')}>
          <ArrowLeft className="size-4" />
        </button>
        <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground disabled:opacity-40 grid size-6 place-items-center" disabled={!canGoForward} onClick={() => webviewRef.current?.goForward()} title={t('browser.forward')} aria-label={t('browser.forward')}>
          <ArrowRight className="size-3.5" />
        </button>
        <span className="border bg-surface-travail focus-within:border-ring/60 ml-1 flex h-7 min-w-0 flex-1 items-center gap-1.5 pl-2">
          <Og name="globe" size={14} />
          <input
            autoFocus={!mounted}
            placeholder={t('browser.addressPlaceholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') navigate(input.trim())
            }}
            spellCheck={false}
            aria-label={t('browser.address')}
            className="h-full min-w-0 flex-1 bg-transparent text-note text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button type="button" className="grid h-full w-7 place-items-center border-l border-border text-etat-actif-texte hover:bg-accent/60" onClick={() => webviewRef.current?.reload()} title={t('browser.reload')} aria-label={t('browser.reload')}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCw className="size-3.5" />}
          </button>
        </span>
        <button type="button" className="text-muted-foreground hover:bg-accent/60 hover:text-foreground flex h-7 items-center gap-1.5 px-2 text-note disabled:opacity-40" disabled={!mounted} onClick={() => window.open(address, '_blank')} title={t('browser.openInSystem')} aria-label={t('browser.openInSystem')}>
          <Og name="application-export" size={14} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1 bg-surface-travail dark:bg-neutral-900">
        {!mounted && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-travail">
            <Og name="globe" size={24} className="opacity-60" />
            <p className="text-note text-muted-foreground">{t('browser.noPage')}</p>
          </div>
        )}
        {mounted && <webview
          ref={webviewRef as unknown as React.Ref<HTMLWebViewElement>}
          src={startUrl}
          /* Each ticket has its own storage: two tickets on two projects share
             neither session nor cookie. React doesn't know this Electron-only
             attribute, hence the widened object rather than redeclaring the
             type, which conflicted. */
          {...({ partition: `persist:apercu-${ticket}` } as Record<string, string>)}
          className={cn('size-full', loadError && 'invisible')}
        />}
        {loadError !== '' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background text-center">
            <TriangleAlert className="size-5 text-trait" />
            <p className="max-w-[46ch] text-ui text-muted-foreground">{loadError}</p>
            <p className="max-w-[46ch] text-ui text-muted-foreground">
              {t('browser.serverStarting')}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setLoadError('')
                void webviewRef.current?.loadURL(address)
              }}
            >
              {t('browser.retry')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
