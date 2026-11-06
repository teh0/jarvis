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
        <ProjectGit key={p.project} project={p.project} name={p.name} folders={p.folders} />
      ))}
    </div>
  )
}

/**
 * A project: its name and the branch its own folder is on, in its head (Theo, 2026-11-06: « on ne sait pas la branche
 * actuelle du projet »); its worktrees under it, folded, a line each.
 */
function ProjectGit({ project, name, folders }: { project: string; name: string; folders: Folders[number]['folders'] }): React.JSX.Element {
  const [trees, setTrees] = useState(false)
  const [own, ...others] = folders
  return (
    <section aria-label={name} className="flex flex-col border-b border-subtle">
      <FolderLine path={own.path} project={project} name={name} />
      {others.length > 0 && (
        <>
          <Pressable onClick={() => setTrees(!trees)} aria-expanded={trees} className="flex h-8 w-full items-center gap-2 pr-4 pl-11 text-left text-xs text-muted transition-colors duration-120 hover:bg-hover hover:text-default">
            <ChevronRight className={cn('size-3.5 shrink-0 transition-transform duration-120', trees && 'rotate-90')} />
            {t('gitView.worktrees', { count: others.length })}
          </Pressable>
          {trees && (
            <div className="mb-2 ml-13 flex flex-col border-l border-subtle">
              {others.map((f) => (
                <FolderLine key={f.path} path={f.path} project={project} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** A working folder: its branch, where it is, what waits uncommitted, its distance to its remote; its files unfolded. */
function FolderLine({ path, project, name }: { path: string; project: string; /** the project's own folder: its name leads the line */ name?: string }): React.JSX.Element {
  const [s, setS] = useState<RepoState | null>(null)
  const [open, setOpen] = useState(false)
  useGitWatch(path, () => void window.atelier.git.state(path).then(setS).catch(() => undefined))
  const where = path.startsWith(`${project}/`) ? path.slice(project.length + 1) : path.replace(/^\/Users\/[^/]+/, '~')
  const n = s?.changes.length ?? 0
  return (
    <>
      <Pressable
        onClick={() => setOpen(!open)}
        disabled={n === 0}
        aria-expanded={n > 0 ? open : undefined}
        title={path}
        className={cn('flex w-full min-w-0 items-center gap-3 pr-4 text-left transition-colors duration-120 enabled:hover:bg-hover', name ? 'h-12 pl-4' : 'h-9 pl-3')}
      >
        <ChevronRight className={cn('size-3.5 shrink-0 text-muted transition-transform duration-120', open && 'rotate-90', n === 0 && 'invisible')} />
        {name && (
          <>
            <ProjectSquare project={project} name={name} size={20} radius="5px" />
            <span className="shrink-0 text-sm font-medium text-strong">{name}</span>
          </>
        )}
        <span className={cn('flex min-w-0 items-center gap-1.5', name && 'rounded-control border border-subtle bg-surface-high px-2 py-0.5')}>
          <GitBranch className="size-3.5 shrink-0 text-muted" />
          <span className={cn('min-w-0 truncate font-mono', name ? 'text-sm text-strong' : 'text-xs text-default')}>{s ? (s.branch && s.branch !== 'HEAD' ? s.branch : t('gitView.detached')) : '…'}</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-faint">{name ? '' : where}</span>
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
          <div key={c.path} className="flex h-8 min-w-0 items-center gap-3 bg-base-lowest pr-4 pl-10 text-xs">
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
