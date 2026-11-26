// A deliverable taken out whole: « Tout télécharger » (a zip), and for the logo « Exporter les déclinaisons… ».
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Download } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { downloadAll } from './exportActions'
import { LogoExportDialog } from './logoExportDialog'

/** The deliverable whose variants are exported for the app's code (skills/design-logo). */
export const LOGO = 'logo'

/**
 * The head of a deliverable's canvas: « Tout télécharger » — its files in a zip, folders kept, each page also as a PNG
 * beside it —, and for the logo « Exporter les déclinaisons… » (logoExportDialog.tsx).
 */
export function DeliverableActions({ project, slug, id, name }: { project: string; slug: string; id: string; name: string }): React.JSX.Element {
  const [logo, setLogo] = useState(false)
  return (
    <span className="flex items-center gap-2">
      {id === LOGO && (
        <Button variant="secondary" size="sm" onClick={() => setLogo(true)}>
          {t('canvas.export.logo.open')}
        </Button>
      )}
      <Tooltip label={t('canvas.export.allWhy')}>
        <Button variant="secondary" size="sm" onClick={() => void downloadAll(project, id, name)}>
          <Download />
          {t('canvas.export.all')}
        </Button>
      </Tooltip>
      {logo && <LogoExportDialog project={project} slug={slug} onClose={() => setLogo(false)} />}
    </span>
  )
}

/**
 * The same on a card of the index, over its picture's corner, under the pointer or the focus: a download that zips it
 * at once, or for the logo a menu of the two. Beside the card, never in it: the card is a button.
 */
export function CardExport({ project, slug, id, name, className }: { project: string; slug: string; id: string; name: string; className?: string }): React.JSX.Element {
  const [logo, setLogo] = useState(false)
  const [open, setOpen] = useState(false)
  const icon = (
    <Button variant="secondary" size="icon-md" aria-label={t('canvas.export.all')} onClick={id === LOGO ? undefined : () => void downloadAll(project, id, name)}>
      <Download />
    </Button>
  )
  return (
    <span className={cn('card-export', className)} data-open={open || undefined}>
      {id === LOGO ? (
        <DropdownMenu onOpenChange={setOpen}>
          <Tooltip label={t('canvas.export.download')}>
            <DropdownMenuTrigger asChild>{icon}</DropdownMenuTrigger>
          </Tooltip>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void downloadAll(project, id, name)}>{t('canvas.export.all')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setLogo(true)}>{t('canvas.export.logo.open')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Tooltip label={t('canvas.export.allWhy')}>{icon}</Tooltip>
      )}
      {logo && <LogoExportDialog project={project} slug={slug} onClose={() => setLogo(false)} />}
    </span>
  )
}
