import { useEffect, useState } from 'react'
import { ExternalLink, Globe } from '@/components/design/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { t } from '../../shared/i18n'
import { desktopSurface } from '@/components/bureau/windows'

/**
 * A web link clicked anywhere in Jarvis (Theo, 2026-10-19: « ça aurait dû me proposer de l'ouvrir dans le
 * nav interne ou à l'extérieur, comme Orca »): a small menu where it was clicked — Jarvis's browser (a window of the
 * desktop), or the Mac's. ⌘-click goes straight outside. One place for every link; a link the screen missed and that
 * would take the window away comes here too, sent by the main process (`link:navigate`).
 */
export default function LinkChooser(): React.JSX.Element {
  const [link, setLink] = useState<{ url: string; x: number; y: number } | null>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent): void => {
      if (e.defaultPrevented || e.button !== 0) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      const url = a?.getAttribute('href') ?? ''
      if (!/^https?:\/\//.test(url)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.metaKey) return void window.open(url)
      setLink({ url, x: e.clientX, y: e.clientY })
    }
    // In the capture phase: before a screen's own handler opens it one way without asking.
    document.addEventListener('click', onClick, true)
    const off = window.atelier.onLinkNavigate?.((url) => setLink({ url, x: window.innerWidth / 2, y: 80 }))
    return () => {
      document.removeEventListener('click', onClick, true)
      off?.()
    }
  }, [])

  return (
    <DropdownMenu open={link !== null} onOpenChange={(o) => !o && setLink(null)}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none fixed size-0" style={{ left: link?.x ?? 0, top: link?.y ?? 0 }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="truncate font-mono text-small font-normal text-muted-foreground" title={link?.url}>
          {link?.url}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => link && desktopSurface.current?.openUrl(link.url)}>
          <Globe />
          {t('links.inJarvis')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => link && void window.open(link.url)}>
          <ExternalLink />
          {t('links.outside')}
          <span className="ml-auto font-mono text-caption text-muted-foreground">⌘ clic</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
