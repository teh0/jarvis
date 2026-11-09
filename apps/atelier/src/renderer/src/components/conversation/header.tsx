// A conversation's head in the main area.
import { t } from '../../../../shared/i18n'
import { Facts, type Fact } from '@/components/ui/misc'
import { IdentityBand } from '@/components/shell/identityRow'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { FolderFill } from '@/components/ui/icons'

// ── The facts in the chrome, and the sample ────────────────────────────────

/**
 * A discussion's head under the window's title bar (langage.md, 'The conversation'): the identity row every window
 * shares — the project's square, its name, '› Discussion' — and on the same line its folder's git chip, the branch
 * it works on and what moved there; at the right, its glyphs (the team view's) and « Fichiers », its folder's whole tree
 * beside it in one click, as a mission's head (Theo, 2026-11-09). One row, nothing else.
 */
export function ConversationHeader({
  project,
  name,
  facts = [],
  git,
  right,
  onFiles,
}: {
  project: string
  name: string
  facts?: Fact[]
  /** its folder's git chip (shell/gitChip.tsx) */
  git?: React.ReactNode
  right?: React.ReactNode
  /** its folder's tree opened beside it (shell/folderView.tsx, on « Fichiers ») */
  onFiles?: () => void
}): React.JSX.Element {
  const any = facts.some((f) => (typeof f === 'string' ? f !== '' : !!f && f.text !== ''))
  const files = onFiles && (
    <Tooltip label={t('folderView.files')}>
      <Button variant="quiet" size="icon-md" type="button" aria-label={t('folderView.files')} onClick={onFiles} className="text-muted">
        <FolderFill className="size-4" />
      </Button>
    </Tooltip>
  )
  return (
    <IdentityBand
      project={project}
      name={name}
      crumb={<span className="font-sans text-sm">{t('desktop.discussion')}</span>}
      // 44 px, the height of every page's head (ui/section-header.tsx).
      className="h-11 justify-center py-0"
      right={
        (right || files) && (
          <>
            {right}
            {files}
          </>
        )
      }
      inline={
        (any || git) && (
          <>
            {any && (
              <>
                <span aria-hidden className="shrink-0 font-mono text-xs text-faint">·</span>
                <Facts items={facts} className="min-w-0" />
              </>
            )}
            {git}
          </>
        )
      }
    />
  )
}
