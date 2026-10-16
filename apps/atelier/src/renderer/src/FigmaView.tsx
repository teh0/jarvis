import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Loader2, RotateCw, SquareArrowOutUpRight } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  chromeUserAgent, fileKeyOf, isLoginUrl, partitionOf, targetsFrame, viewUrl, type FigmaAccountRef, type FigmaChoice,
} from '../../shared/figma'
import { t } from '../../shared/i18n'

/**
 * The design, in a ticket tab: the Figma editor itself, in a `<webview>` like
 * a preview (its own process, without our preload). The ticket's screen first,
 * else the project's first file; the bar's menu switches to the others. Each
 * design opens in its account's connection (`persist:figma-<account>`), the
 * shared one while no account exists: no signing back in for every ticket.
 * Where Theo goes in it is written down for the agent (figma_current).
 */
export default function FigmaView({
  choices,
  ticket,
  accounts = [],
}: {
  choices: FigmaChoice[]
  /** the ticket whose tab this is: the screen looked at is kept for it */
  ticket: string
  accounts?: FigmaAccountRef[]
}): React.JSX.Element {
  const [selectedKey, setSelectedKey] = useState(choices[0]?.key ?? '')
  // The ticket's link may arrive after the tab opens: follow the first choice
  // until one has been picked by hand.
  const pickedByHand = useRef(false)
  useEffect(() => {
    if (!pickedByHand.current || !choices.some((c) => c.key === selectedKey)) setSelectedKey(choices[0]?.key ?? '')
  }, [choices, selectedKey])
  const current = choices.find((c) => c.key === selectedKey) ?? choices[0]
  const [loading, setLoading] = useState(true)
  const [signedOut, setSignedOut] = useState(false)
  const webviewRef = useRef<HTMLElement | null>(null)
  const account = accounts.find((a) => a.id === current?.account) ?? null
  const accountId = account?.id ?? null

  useEffect(() => {
    const v = webviewRef.current
    if (!v) return
    setSignedOut(false)
    const onStart = (): void => setLoading(true)
    const onStop = (): void => setLoading(false)
    // The editor writes the screen in its URL (node-id): keep it for the agent.
    // Sent to /login: this account's connection isn't signed in.
    const onNavigate = (e: Event): void => {
      const { url, isMainFrame } = e as Event & { url?: string; isMainFrame?: boolean }
      if (!url || isMainFrame === false) return
      setSignedOut(isLoginUrl(url))
      if (fileKeyOf(url) && typeof window.atelier.figmaLooking === 'function')
        void window.atelier.figmaLooking(ticket, url, accountId).catch(() => {})
    }
    v.addEventListener('did-start-loading', onStart)
    v.addEventListener('did-stop-loading', onStop)
    v.addEventListener('did-navigate', onNavigate)
    v.addEventListener('did-navigate-in-page', onNavigate)
    return () => {
      v.removeEventListener('did-start-loading', onStart)
      v.removeEventListener('did-stop-loading', onStop)
      v.removeEventListener('did-navigate', onNavigate)
      v.removeEventListener('did-navigate-in-page', onNavigate)
    }
  }, [current?.link, accountId, ticket])

  const reload = (): void => {
    const v = webviewRef.current as unknown as { loadURL?: (u: string) => Promise<void> } | null
    if (current) void v?.loadURL?.(viewUrl(current.link)).catch(() => {})
  }

  if (!current)
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="max-w-[60ch] text-center text-ui text-muted-foreground">
          {t('figmaView.none')}
        </p>
      </div>
    )

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b px-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={choices.length < 2}
            className="flex h-7 min-w-0 items-center gap-1.5 rounded-md px-2 text-ui outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 disabled:hover:bg-transparent"
            title={choices.length < 2 ? current.link : t('figmaView.pickOther')}
          >
            <span className="truncate font-medium">{current.name}</span>
            <span className="shrink-0 text-note text-muted-foreground">
              {current.source === 'ticket' ? t('figmaView.ticket') : t('figmaView.project')}
              {targetsFrame(current.link) ? ` · ${t('figmaView.oneScreen')}` : ''}
              {account && accounts.length > 1 ? ` · ${account.name}` : ''}
            </span>
            {choices.length > 1 && <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            {choices.some((c) => c.source === 'ticket') && (
              <>
                <DropdownMenuLabel className="text-note font-normal text-muted-foreground">{t('figmaView.thisTicket')}</DropdownMenuLabel>
                {choices
                  .filter((c) => c.source === 'ticket')
                  .map((c) => (
                    <Item key={c.key} c={c} active={c.key === current.key} onPick={() => ((pickedByHand.current = true), setSelectedKey(c.key))} />
                  ))}
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel className="text-note font-normal text-muted-foreground">{t('figmaView.theProject')}</DropdownMenuLabel>
            {choices
              .filter((c) => c.source === 'project')
              .map((c) => (
                <Item key={c.key} c={c} active={c.key === current.key} onPick={() => ((pickedByHand.current = true), setSelectedKey(c.key))} />
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="flex-1" />
        {loading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label={t('figmaView.loading')} />}
        <button
          onClick={() => window.open(current.link, '_blank')}
          title={t('figmaView.openInFigma')}
          aria-label={t('figmaView.openInFigma')}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <SquareArrowOutUpRight className="size-3.5" />
        </button>
      </div>
      {signedOut && (
        <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
          <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground" title={t('figmaView.signedOut', { account: '' })}>
            {t('figmaView.signedOut', { account: account ? ` (${account.name})` : '' })}
          </span>
          {account && typeof window.atelier.figmaSignIn === 'function' && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-ui"
              onClick={() => void window.atelier.figmaSignIn(account.id).then(reload)}
            >
              {t('figmaView.signIn')}
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-ui" onClick={reload}>
            <RotateCw className="size-3.5" />
            {t('figmaView.reload')}
          </Button>
        </div>
      )}
      <div className="relative min-h-0 flex-1 bg-muted">
        {/* The partition is fixed before the first navigation: the account is
            in the key, so changing account makes a new webview. */}
        <webview
          key={`${account?.slug ?? ''}|${current.link}`}
          ref={webviewRef as unknown as React.Ref<HTMLWebViewElement>}
          src={viewUrl(current.link)}
          {...({ partition: partitionOf(account?.slug ?? null), allowpopups: 'true', useragent: chromeUserAgent(navigator.userAgent) } as Record<string, string>)}
          className="size-full"
        />
      </div>
    </div>
  )
}

function Item({ c, active, onPick }: { c: FigmaChoice; active: boolean; onPick: () => void }): React.JSX.Element {
  return (
    <DropdownMenuItem onSelect={onPick} className="flex items-center gap-2">
      <span className="min-w-0 flex-1 truncate">{c.name}</span>
      {targetsFrame(c.link) && <span className="shrink-0 text-note text-muted-foreground">{t('figmaView.oneScreen')}</span>}
      {active && <Check className="size-3.5 shrink-0" />}
    </DropdownMenuItem>
  )
}
