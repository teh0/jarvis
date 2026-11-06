// The Git tool: every project's working folders — its own and its worktrees — and where each one's git stands.
import { useEffect, useState } from 'react'
import type { RepoState } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { ChevronRight, GitBranch } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'
import { Pressable } from '@/components/ui/pressable'
import { ProjectSquare } from '@/components/project/projectSquare'
import { useGitWatch } from '@/lib/gitWatch'

type Folders = Awaited<ReturnType<typeof window.atelier.git.folders>>

/**
 * Git across the projects (Theo, 2026-11-06: « voir l'état git pour un projet », with worktrees everywhere): a group per
 * project, a line per working folder — the project's own first, then each worktree, wherever it lives —: its branch, its
 * folder, what lies uncommitted, how far from its remote. Each line follows its folder live (lib/gitWatch.ts); a click
 * unfolds its uncommitted files.
 */
export function GitView(): React.JSX.Element {
  const [projects, setProjects] = useState<Folders | null>(null)
  useEffect(() => {
    void window.atelier.git.folders().then(setProjects)
  }, [])
  const shown = (projects ?? []).filter((p) => p.folders.length > 0)
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-space-md">
      {projects && shown.length === 0 && <EmptyState className="pt-10">{t('gitView.empty')}</EmptyState>}
      {shown.map((p) => (
        <section key={p.project} aria-label={p.name} className="flex flex-col">
          <h3 className="flex h-9 items-center gap-2 bg-surface-high px-4 text-sm font-medium text-default">
            <ProjectSquare project={p.project} name={p.name} size={18} radius="4px" />
            {p.name}
            <span className="font-normal text-muted tabular-nums">{p.folders.length}</span>
          </h3>
          {p.folders.map((f, i) => (
            <FolderLine key={f.path} path={f.path} own={i === 0} project={p.project} />
          ))}
        </section>
      ))}
    </div>
  )
}

/** A working folder: its branch, where it is, what waits uncommitted, its distance to its remote; its files unfolded. */
function FolderLine({ path, own, project }: { path: string; own: boolean; project: string }): React.JSX.Element {
  const [s, setS] = useState<RepoState | null>(null)
  const [open, setOpen] = useState(false)
  useGitWatch(path, () => void window.atelier.git.state(path).then(setS).catch(() => undefined))
  const where = own ? t('gitView.own') : path.startsWith(`${project}/`) ? path.slice(project.length + 1) : path.replace(/^\/Users\/[^/]+/, '~')
  const n = s?.changes.length ?? 0
  return (
    <>
      <Pressable
        onClick={() => setOpen(!open)}
        disabled={n === 0}
        aria-expanded={n > 0 ? open : undefined}
        title={path}
        className="flex h-10 w-full min-w-0 items-center gap-3 border-b border-subtle px-4 text-left transition-colors duration-120 enabled:hover:bg-hover"
      >
        <ChevronRight className={cn('size-3.5 shrink-0 text-muted transition-transform duration-120', open && 'rotate-90', n === 0 && 'invisible')} />
        <GitBranch className="size-4 shrink-0 text-muted" />
        <span className="max-w-[40%] min-w-0 truncate font-mono text-sm text-strong">{s ? (s.branch && s.branch !== 'HEAD' ? s.branch : t('gitView.detached')) : '…'}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-faint">{where}</span>
        {s && (
          <span className="flex shrink-0 items-center gap-3 text-xs text-muted tabular-nums">
            {n > 0 ? <span className="text-warning-text">{t('gitView.changes', { count: n })}</span> : <span>{t('gitView.clean')}</span>}
            {s.upstream ? (
              (s.ahead > 0 || s.behind > 0) && (
                <span title={t('gitView.distance', { ahead: s.ahead, behind: s.behind })}>
                  {s.ahead > 0 && `↑${s.ahead}`} {s.behind > 0 && `↓${s.behind}`}
                </span>
              )
            ) : (
              <span>{t('gitView.local')}</span>
            )}
          </span>
        )}
      </Pressable>
      {open &&
        s?.changes.map((c) => (
          <div key={c.path} className="flex h-8 min-w-0 items-center gap-3 border-b border-subtle bg-base-lowest pr-4 pl-15 text-xs">
            <span className="w-5 shrink-0 font-mono text-muted">{c.code}</span>
            <span className="min-w-0 flex-1 truncate font-mono text-default">{c.path}</span>
            {(c.added > 0 || c.removed > 0) && (
              <span className="shrink-0 font-mono tabular-nums">
                <span className="text-success-text">+{c.added}</span> <span className="text-danger-text">−{c.removed}</span>
              </span>
            )}
          </div>
        ))}
    </>
  )
}
