// The browser and the device, in a conversation's head: they open beside it, its own (shell/panels.ts).
import { createContext, useContext } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Globe, Plus, Smartphone } from '@/components/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { pageName, type RecentPage } from '@/lib/recentPages'

/** What the shell knows of the panel, for the buttons in a head: the pages to open again, what is open now. */
export type PanelTools = {
  pages: RecentPage[]
  browsing: boolean
  onPage: (p: RecentPage) => void
  onNewPage: () => void
  device: boolean
  onDevice: () => void
}
export const PanelToolsOf = createContext<PanelTools | null>(null)

/**
 * The browser and the device at the right of a discussion's or a mission's head (Theo, 2026-12-11: « maintenant ils sont
 * contextuels à une discussion ou une mission, il faudrait les rendre plus accessibles »), no longer at the sidebar's
 * foot: what they open goes beside this conversation. The browser's menu offers the pages seen lately and a new one.
 */
export function PanelToolButtons(): React.JSX.Element | null {
  const p = useContext(PanelToolsOf)
  if (!p) return null
  const lit = (on: boolean): string | undefined => (on ? 'bg-selected text-default' : 'text-muted')
  return (
    <>
      <DropdownMenu>
        <Tooltip label={t('shell.browser')}>
          <DropdownMenuTrigger asChild>
            <Button variant="quiet" size="icon-md" type="button" aria-label={t('shell.browser')} aria-pressed={p.browsing} className={lit(p.browsing)}>
              <Globe className="size-4" />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="end" sideOffset={6} className="w-menu">
          {p.pages.length > 0 && <DropdownMenuLabel>{t('shell.recentPages')}</DropdownMenuLabel>}
          {p.pages.map((pg) => {
            const n = pageName(pg)
            return (
              <DropdownMenuItem key={pg.url} onSelect={() => p.onPage(pg)} title={pg.url} className="h-auto py-1.5">
                <Globe />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{n.title}</span>
                  <span className="truncate text-xs font-normal text-muted">{n.site}</span>
                </span>
              </DropdownMenuItem>
            )
          })}
          {p.pages.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={p.onNewPage}>
            <Plus />
            {t('shell.newPage')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip label={t('shell.device')}>
        <Button variant="quiet" size="icon-md" type="button" aria-label={t('shell.device')} aria-pressed={p.device} onClick={p.onDevice} className={cn(lit(p.device))}>
          <Smartphone className="size-4" />
        </Button>
      </Tooltip>
    </>
  )
}
