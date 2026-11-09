// A working folder's git in a word, the same wherever it shows: a conversation's head, a mission's, the Git tool.
import type { RepoState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { CloudUpload, FolderFill, GitBranch } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'

/** A folder as one reads it: from the home, the worktrees' folders cut to their name. */
export const folderWord = (path: string): string => path.replace(/^\/Users\/[^/]+/, '~').replace(/^~\/\.jarvis[^/]*\/worktrees\//, '')

/** What the marks say, in words, for the pointer held over them: what waits uncommitted, the distance to the remote. */
export function gitWords(s: RepoState, cwd = ''): string {
  const n = s.changes.length
  return [
    n > 0 ? t('gitView.changes', { count: n }) : t('gitView.clean'),
    s.upstream ? (s.ahead > 0 || s.behind > 0 ? t('gitView.distance', { ahead: s.ahead, behind: s.behind }) : '') : t('gitView.local'),
    cwd && folderWord(cwd),
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * A branch and its state as git tools write it (veille, 2026-11-06: VS Code's `main*` and `↓3 ↑1`, the prompts' `⇡`, Fork's
 * grey `853↓`): the branch in mono, a `*` when something waits uncommitted, a branch's diff in its two colours, how far
 * behind and ahead of its remote — nothing when even —, a small cloud when it has no remote yet. No words: they are in
 * the title (`gitWords`).
 */
export function BranchState({ s, diff, className }: { s: RepoState; diff?: { plus: number; minus: number } | null; className?: string }): React.JSX.Element {
  const branch = s.branch && s.branch !== 'HEAD' ? s.branch : t('gitView.detached')
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5 font-mono text-xs', className)}>
      <GitBranch className="size-3.5 shrink-0 text-muted" />
      <span className="min-w-0 truncate">
        {branch}
        {s.changes.length > 0 && <span className="text-warning-text">*</span>}
      </span>
      {diff && (diff.plus > 0 || diff.minus > 0) && (
        <span className="shrink-0 tabular-nums">
          <span className="text-success-text">+{diff.plus}</span> <span className="text-danger-text">−{diff.minus}</span>
        </span>
      )}
      {s.upstream && (s.behind > 0 || s.ahead > 0) && (
        <span className="shrink-0 text-muted tabular-nums">
          {s.behind > 0 && `↓${s.behind}`}
          {s.behind > 0 && s.ahead > 0 && ' '}
          {s.ahead > 0 && `↑${s.ahead}`}
        </span>
      )}
      {!s.upstream && <CloudUpload className="size-3.5 shrink-0 text-faint" />}
    </span>
  )
}

/**
 * Which folder, which branch, what moved (Theo, 2026-11-06: « je ne savais pas ce qui était affiché, si c'était main ou
 * l'état du worktree »): the branch of the folder the conversation works in and its state (`BranchState`); the pointer
 * held on it says it in words and names the folder; a click opens it in the folder view.
 */
export function GitChip({
  cwd,
  s,
  diff,
  onOpen,
  onFiles,
  className,
}: {
  cwd: string
  s: RepoState | null
  diff?: { plus: number; minus: number } | null
  onOpen?: () => void
  /** its folder's whole tree in one click: a « Fichiers » chip right beside it (Theo, 2026-11-09: the chip then its tab was two clicks) */
  onFiles?: () => void
  className?: string
}): React.JSX.Element | null {
  if (!s) return null
  const look = 'flex h-6 min-w-0 shrink items-center rounded-control border border-subtle bg-surface-high px-2 text-default'
  const body = <BranchState s={s} diff={diff} />
  // Inside the folder view itself it only says; elsewhere it opens it.
  if (!onOpen) return <span className={cn(look, className)} title={gitWords(s, cwd)}>{body}</span>
  const chip = (
    <Pressable onClick={onOpen} title={`${gitWords(s, cwd)}\n${t('gitChip.open', { where: folderWord(cwd) })}`} className={cn(look, 'transition-colors duration-120 hover:bg-hover', !onFiles && className)}>
      {body}
    </Pressable>
  )
  if (!onFiles) return chip
  return (
    <span className={cn('flex min-w-0 shrink items-center gap-1.5', className)}>
      {chip}
      <Pressable onClick={onFiles} title={t('folderView.files')} className={cn(look, 'shrink-0 gap-1.5 text-xs transition-colors duration-120 hover:bg-hover')}>
        <FolderFill className="size-3.5 text-muted" />
        {t('folderView.files')}
      </Pressable>
    </span>
  )
}
