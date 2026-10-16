import { SquareArrowOutUpRight } from '@/components/design/icons'
import {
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
