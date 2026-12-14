import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ArrowLeft, ArrowRight, ExternalLink, Globe, Loader2, RotateCw, TriangleAlert } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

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

/**
 * The width a page is laid out at, at least: the panel beside a conversation is about 420 px, and sites gave it their
 * phone layout — research on the web saw nothing of a desktop page (Theo, 2026-11-08: « il l'affiche presque en mode
 * responsive »). Narrower, the page keeps this width and is zoomed out to fit, as ⌘− would; the session's
 * screenshots are taken at it. A phone is the device panel's. By the page's zoom, not a CSS transform of the webview:
 * Electron sometimes drew the transformed page shrunk twice, in a corner (Theo, 2026-11-11: « ça bug souvent »).
 */
const DESKTOP = 1280

type WebviewElement = HTMLElement & {
  reload: () => void
  goBack: () => void
  goForward: () => void
  canGoBack: () => boolean
  canGoForward: () => boolean
  getURL: () => string
  loadURL: (u: string) => Promise<void>
  setZoomFactor: (factor: number) => void
  getWebContentsId: () => number
}

export default function Browser({
  url,
  ticket,
  onNavigate,
  onTitle,
  bare = false,
  partition,
  width,
  stamp,
  owner = '',
}: {
  url: string
  /** To isolate cookies and storage per ticket. */
  ticket: string
  /** where the page went, for whoever keeps its tab (the tool area) */
  onNavigate?: (url: string) => void
  /** the page's title, for the window that holds it */
  onTitle?: (title: string) => void
  /** a page that is a tool (the iPhone's): its page alone, no address bar */
  bare?: boolean
  /** a web connection other than the ticket's: a Figma account's (`persist:figma-<slug>`), to open a frame signed in */
  partition?: string
  /** the width the page is made for (a design's phone screen, 390): laid out at it, centred, zoomed out when the panel is narrower */
  width?: number
  /** changes when the page's file changes (a file on the Mac): the page is loaded again */
  stamp?: string
  /** the session whose conversation it is beside: the only one that may drive it (main/jarvisBrowser.ts) */
  owner?: string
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
  // The page's box, to scale a desktop width into it (`DESKTOP`); a tool that is a web app keeps the panel's size.
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = boxRef.current
    if (!el || bare) return
    const observer = new ResizeObserver(([e]) => setBox({ width: e.contentRect.width, height: e.contentRect.height }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [bare])
  const page = width ?? DESKTOP
  const scale = !bare && box.width > 0 && box.width < page ? box.width / page : 1
  // Its zoom, set once the page is there and again when the panel's width or the site changes (Chromium keeps it per site).
  const zoomRef = useRef(scale)
  zoomRef.current = scale
  const zoom = (): void => {
    try {
      webviewRef.current?.setZoomFactor(zoomRef.current)
    } catch {
      /* not attached yet: dom-ready sets it */
    }
  }
  useEffect(zoom, [scale])
  // A file rewritten (a session editing a design page): loaded again, not on the first stamp, which is the page as opened.
  const stamped = useRef(stamp)
  useEffect(() => {
    if (!stamp || stamped.current === stamp) return
    if (stamped.current) webviewRef.current?.reload()
    stamped.current = stamp
  }, [stamp])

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
    // The page shown, its look kept for its card in the conversation (main/pageLook.ts): its icon, a small capture once painted.
    let icon = ''
    let look: ReturnType<typeof setTimeout> | undefined
    const onIcon = (e: Event): void => void (icon = (e as Event & { favicons?: string[] }).favicons?.[0] ?? '')
    const onStop = (): void => {
      clearTimeout(look)
      look = setTimeout(() => window.atelier.card?.keepPage(v.getWebContentsId(), v.getURL(), icon), 700)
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
    const onReady = (): void => zoom()
    v.addEventListener('dom-ready', onReady)
    v.addEventListener('page-title-updated', onPageTitle)
    v.addEventListener('did-start-loading', onStart)
    v.addEventListener('did-stop-loading', onStop)
    v.addEventListener('did-fail-load', onFail)
    v.addEventListener('page-favicon-updated', onIcon)
    return () => {
      clearTimeout(look)
      v.removeEventListener('page-favicon-updated', onIcon)
      v.removeEventListener('dom-ready', onReady)
      v.removeEventListener('page-title-updated', onPageTitle)
      v.removeEventListener('did-start-loading', onStart)
      v.removeEventListener('did-stop-loading', onStop)
      v.removeEventListener('did-fail-load', onFail)
    }
  }, [mounted])

  const navigate = (target: string): void => {
    if (!target) return
    // An address with its scheme goes as it is — a page of the project's files too (`file://`, a frame of the Design page); a
    // bare one (`example.com`) is the web's.
    const normalized = /^(https?|file|about|data):/i.test(target) ? target : `https://${target}`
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
      {/* The toolbar (langage.md, 'Jarvis OS'): back and forward as quiet icon buttons, the address on a well with
          its globe, reload at its end; the page in the Mac's browser at the right. */}
      <div className={cn('flex h-11 shrink-0 items-center gap-1 border-b border-subtle bg-base-lowest px-2', bare && 'hidden')}>
        <Button variant="quiet" size="icon-sm" className="disabled:opacity-30" disabled={!canGoBack} onClick={() => webviewRef.current?.goBack()} title={t('browser.back')} aria-label={t('browser.back')}>
          <ArrowLeft />
        </Button>
        <Button variant="quiet" size="icon-sm" className="disabled:opacity-30" disabled={!canGoForward} onClick={() => webviewRef.current?.goForward()} title={t('browser.forward')} aria-label={t('browser.forward')}>
          <ArrowRight />
        </Button>
        <span className="mx-1 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-sm border border-subtle bg-input pl-2.5 transition-colors duration-120 focus-within:border-active">
          <Globe className="size-4 shrink-0 text-faint" aria-hidden />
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
            className="h-full min-w-0 flex-1 bg-transparent font-mono text-xs text-default outline-none placeholder:text-faint"
          />
          <Button variant="quiet" size="icon-sm" type="button" className="h-full w-8 rounded-none rounded-r-sm" onClick={() => webviewRef.current?.reload()} title={t('browser.reload')} aria-label={t('browser.reload')}>
            {loading ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <RotateCw className="size-4" />}
          </Button>
        </span>
        <Button variant="quiet" size="icon-sm" className="disabled:opacity-30" disabled={!mounted} onClick={() => window.open(address, '_blank')} title={t('browser.openInSystem')} aria-label={t('browser.openInSystem')}>
          <ExternalLink />
        </Button>
      </div>

      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden bg-surface-high">
        {!mounted && (
          <div className="absolute inset-0 flex flex-col bg-surface-high">
            <EmptyState art="page">{t('browser.noPage')}</EmptyState>
          </div>
        )}
        {mounted && <webview
          ref={webviewRef as unknown as React.Ref<HTMLWebViewElement>}
          src={startUrl}
          /* Each ticket has its own storage: two tickets on two projects share
             neither session nor cookie. React doesn't know this Electron-only
             attribute, hence the widened object rather than redeclaring the
             type, which conflicted. */
          {...({ partition: partition ?? `persist:apercu-${ticket}` } as Record<string, string>)}
          data-owner={owner}
          className={cn('size-full', width && 'mx-auto', loadError && 'invisible')}
          style={width ? { width: Math.min(width, box.width || width) } : undefined}
        />}
        {loadError !== '' && (
          <div className="absolute inset-0 flex flex-col bg-surface-high">
            <EmptyState
              icon={TriangleAlert}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setLoadError('')
                    void webviewRef.current?.loadURL(address)
                  }}
                >
                  <RotateCw />
                  {t('browser.retry')}
                </Button>
              }
            >
              <span className="block text-default">{loadError}</span>
              {t('browser.serverStarting')}
            </EmptyState>
          </div>
        )}
      </div>
    </div>
  )
}
