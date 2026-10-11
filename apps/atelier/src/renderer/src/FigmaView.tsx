import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Loader2, SquareArrowOutUpRight } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { embedUrl, targetsFrame, type FigmaChoice } from '../../shared/figma'
import { t } from '../../shared/i18n'

/**
 * The design, in a ticket tab: Figma's embeddable viewer, in a `<webview>` like
 * a preview (its own process, without our preload). The ticket's screen first,
 * else the project's first file; the bar's menu switches to the others. Storage
 * is shared across tickets: no signing back in to Figma for every ticket.
 */
export default function FigmaView({ choices }: { choices: FigmaChoice[] }): React.JSX.Element {
  const [selectedKey, setSelectedKey] = useState(choices[0]?.key ?? '')
  // The ticket's link may arrive after the tab opens: follow the first choice
  // until one has been picked by hand.
  const pickedByHand = useRef(false)
  useEffect(() => {
    if (!pickedByHand.current || !choices.some((c) => c.key === selectedKey)) setSelectedKey(choices[0]?.key ?? '')
  }, [choices, selectedKey])
  const current = choices.find((c) => c.key === selectedKey) ?? choices[0]
  const [loading, setLoading] = useState(true)
  const webviewRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const v = webviewRef.current
    if (!v) return
    const onStart = (): void => setLoading(true)
    const onStop = (): void => setLoading(false)
    v.addEventListener('did-start-loading', onStart)
    v.addEventListener('did-stop-loading', onStop)
    return () => {
      v.removeEventListener('did-start-loading', onStart)
      v.removeEventListener('did-stop-loading', onStop)
    }
  }, [current?.link])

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
      <div className="relative min-h-0 flex-1 bg-muted">
        <webview
          key={current.link}
          ref={webviewRef as unknown as React.Ref<HTMLWebViewElement>}
          src={embedUrl(current.link)}
          {...({ partition: 'persist:figma' } as Record<string, string>)}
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
