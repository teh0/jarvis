import { Clipboard, FolderOpen, SquareArrowOutUpRight } from '@/components/design/icons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { useEditors } from '../../lib/editors'
import { t } from '../../../../shared/i18n'

/**
 * « Ouvrir dans » in a menu: the default editor as a direct action, the others
 * one level down. A list of six editors in every menu meant six lines to read
 * to always pick the same one. The default editor is set in Réglages ›
 * Éditeurs; with no choice, it's the first one found.
 */
export function OpenWithItems({ path }: { path: string }): React.JSX.Element | null {
  const { defaultEditor, others } = useEditors()
  if (!defaultEditor) return null
  return (
    <>
      <DropdownMenuItem onSelect={() => window.atelier.openWithEditor(path, defaultEditor.path)}>
        <SquareArrowOutUpRight className="size-3.5" />
        {t('design.openWith.openIn', { editor: defaultEditor.name })}
      </DropdownMenuItem>
      {others.length > 0 && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SquareArrowOutUpRight className="invisible size-3.5" aria-hidden />
            {t('design.openWith.openInOther')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {others.map((e) => (
              <DropdownMenuItem key={e.id} onSelect={() => window.atelier.openWithEditor(path, e.path)}>
                {e.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
    </>
  )
}

/**
 * A file's name you click (Theo, 2026-10-21: « cliquer sur le titre d'un fichier pour l'ouvrir dans le Finder ou
 * dans un IDE, ces petits détails qui font la différence pour un dev »): open it in the editor, show it in the
 * Finder, copy its path.
 */
export function FileMenu({ path, label, children, className }: { path: string; /** how it's named on top of the menu: from the project's root, else its last folders */ label?: string; children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={className} title={path}>
        {children}
      </DropdownMenuTrigger>
      {/* Closed, the focus doesn't come back to the name: no frame left around it. */}
      <DropdownMenuContent align="start" className="w-72" onCloseAutoFocus={(e) => e.preventDefault()}>
        <DropdownMenuLabel title={path} className="truncate font-mono text-small font-normal text-muted-foreground" style={{ direction: 'rtl', textAlign: 'left' }}>
          <bdi>{label ?? path.replace(/^\/Users\/[^/]+/, '~')}</bdi>
        </DropdownMenuLabel>
        <OpenWithItems path={path} />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(path)}>
          <FolderOpen className="size-3.5" />
          {t('ticketCapture.openMenu.reveal')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(path)}>
          <Clipboard className="size-3.5" />
          {t('ticketCapture.openMenu.copyPath')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
