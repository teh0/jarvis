// A working folder's git in a word, the same wherever it shows: a conversation's head, a mission's, the Git tool.
import type { RepoState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { GitBranch } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'

/** A folder as one reads it: from the home, the worktrees' folders cut to their name. */
export const folderWord = (path: string): string => path.replace(/^\/Users\/[^/]+/, '~').replace(/^~\/\.jarvis[^/]*\/worktrees\//, '')

/**
 * Which folder, which branch, what moved (Theo, 2026-11-06: « je ne savais pas ce qui était affiché, si c'était main ou
 * l'état du worktree »): the branch of the folder the conversation works in, what lies uncommitted, its distance to its
 * remote, a mission's diff against its base. Its title names the folder; a click opens it in the folder view.
 */
export function GitChip({ cwd, s, diff, onOpen, className }: { cwd: string; s: RepoState | null; diff?: { plus: number; minus: number } | null; onOpen?: () => void; className?: string }): React.JSX.Element | null {
  if (!s) return null
  const n = s.changes.length
  const branch = s.branch && s.branch !== 'HEAD' ? s.branch : t('gitView.detached')
  const body = (
    <>
      <GitBranch className="size-3.5 shrink-0 text-muted" />
      <span className="min-w-0 truncate">{branch}</span>
      {n > 0 && <span className="shrink-0 font-sans text-warning-text">{t('gitChip.modified', { count: n })}</span>}
      {diff && (diff.plus > 0 || diff.minus > 0) && (
        <span className="shrink-0 tabular-nums">
          <span className="text-success-text">+{diff.plus}</span> <span className="text-danger-text">−{diff.minus}</span>
        </span>
      )}
      {(s.ahead > 0 || s.behind > 0) && (
        <span className="shrink-0 text-muted tabular-nums" title={t('gitView.distance', { ahead: s.ahead, behind: s.behind })}>
          {s.ahead > 0 && `↑${s.ahead}`}
          {s.ahead > 0 && s.behind > 0 && ' '}
          {s.behind > 0 && `↓${s.behind}`}
        </span>
      )}
    </>
  )
  const look = 'flex h-6 min-w-0 shrink items-center gap-1.5 rounded-control border border-subtle bg-surface-high px-2 font-mono text-xs text-default'
  // Inside the folder view itself it only says; elsewhere it opens it.
  if (!onOpen) return <span className={cn(look, className)} title={cwd}>{body}</span>
  return (
    <Pressable onClick={onOpen} title={t('gitChip.open', { where: folderWord(cwd) })} className={cn(look, 'transition-colors duration-120 hover:bg-hover', className)}>
      {body}
    </Pressable>
  )
}
