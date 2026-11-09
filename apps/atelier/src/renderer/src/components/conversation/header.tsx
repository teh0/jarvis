// A conversation's head in the main area.
import { t } from '../../../../shared/i18n'
import { Facts, type Fact } from '@/components/ui/misc'
import { IdentityBand } from '@/components/shell/identityRow'

// ── The facts in the chrome, and the sample ────────────────────────────────

/**
 * A discussion's head under the window's title bar (langage.md, 'The conversation'): the identity row every window
 * shares — the project's square, its name, '› Discussion' — and on the same line its folder's git chip, the branch
 * it works on and what moved there; at the right, its glyphs (the team view's). One row, nothing else.
 */
export function ConversationHeader({ project, name, facts = [], git, right }: { project: string; name: string; facts?: Fact[]; /** its folder's git chip (shell/gitChip.tsx) */ git?: React.ReactNode; right?: React.ReactNode }): React.JSX.Element {
  const any = facts.some((f) => (typeof f === 'string' ? f !== '' : !!f && f.text !== ''))
  return (
    <IdentityBand
      project={project}
      name={name}
      crumb={<span className="font-sans text-sm">{t('desktop.discussion')}</span>}
      // 44 px, the height of every page's head (ui/section-header.tsx).
      className="h-11 justify-center py-0"
      right={right}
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
