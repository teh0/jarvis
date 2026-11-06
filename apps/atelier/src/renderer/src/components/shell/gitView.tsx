// The Git tool: every project's working folders — its own and its worktrees — and where each one's git stands.
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { ChevronRight, Folders } from '@/components/ui/icons'
import { EmptyState } from '@/components/ui/empty-state'
import { Pressable } from '@/components/ui/pressable'
import { ProjectSquare } from '@/components/project/projectSquare'
import { useRepoState } from '@/lib/gitWatch'
import { navigation } from '@/lib/navigation'
import { BranchState, folderWord, gitWords } from '@/components/shell/gitChip'

type Folders = Awaited<ReturnType<typeof window.atelier.git.folders>>

/**
 * Git across the projects (Theo, 2026-11-06: « voir l'état git pour un projet », with worktrees everywhere): a group per
 * project, a line per working folder — the project's own first, then each worktree, wherever it lives —: its branch, its
 * folder, what lies uncommitted, how far from its remote. Each line follows its folder live (lib/gitWatch.ts); a click
 * opens it in the folder view, its changes and its files.
 */
export function GitView(): React.JSX.Element {
  const [projects, setProjects] = useState<Folders | null>(null)
  useEffect(() => {
    void window.atelier.git.folders().then(setProjects)
  }, [])
  const shown = (projects ?? []).filter((p) => p.folders.length > 0)
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-space-md">
      {projects && shown.length === 0 && <EmptyState className="pt-10">{t('gitView.empty')}</EmptyState>}
      {shown.map((p) => (
        <ProjectGit key={p.project} project={p.project} name={p.name} folders={p.folders} />
      ))}
    </div>
  )
}

/**
 * A project, as a git tool lists its repositories (veille, 2026-11-06: VS Code's repositories, JetBrains's worktrees):
 * one dense line — its square, its name, its branch and state —; its worktrees under it, folded behind a small count at
 * the line's end, a line each.
 */
function ProjectGit({ project, name, folders }: { project: string; name: string; folders: Folders[number]['folders'] }): React.JSX.Element {
  const [trees, setTrees] = useState(false)
  const [own, ...others] = folders
  return (
    <section aria-label={name} className="flex flex-col border-b border-subtle py-1">
      <div className="flex items-center gap-1 pr-2">
        <FolderLine path={own.path} project={project} name={name} />
        {others.length > 0 && (
          <Pressable
            onClick={() => setTrees(!trees)}
            aria-expanded={trees}
            title={t('gitView.worktrees', { count: others.length })}
            className="flex h-7 shrink-0 items-center gap-1.5 rounded-control px-2 font-mono text-xs text-muted tabular-nums transition-colors duration-120 hover:bg-hover hover:text-default"
          >
            <Folders className="size-3.5" />
            {others.length}
            <ChevronRight className={cn('size-3 transition-transform duration-120', trees && 'rotate-90')} />
          </Pressable>
        )}
      </div>
      {trees && (
        <div className="mb-1 ml-6.5 flex flex-col border-l border-subtle pl-1">
          {others.map((f) => (
            <FolderLine key={f.path} path={f.path} project={project} />
          ))}
        </div>
      )}
    </section>
  )
}

/**
 * A working folder in a line: the project's own leads with its square and name, a worktree with its folder's name; then
 * its branch and state (gitChip.tsx, `BranchState`), the same marks as in a conversation's head; the words on the pointer
 * held. A click opens it in the folder view.
 */
function FolderLine({ path, project, name }: { path: string; project: string; /** the project's own folder: its name leads the line */ name?: string }): React.JSX.Element {
  const s = useRepoState(path)
  const tree = path.split('/').pop() ?? path
  return (
    <Pressable
      onClick={() => navigation.current?.openFolder?.({ project, cwd: path, tab: s && s.changes.length > 0 ? 'changes' : 'files' })}
      title={s ? gitWords(s, path) : folderWord(path)}
      className={cn('flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 text-left transition-colors duration-120 hover:bg-hover', name ? 'h-8' : 'h-7')}
    >
      {name ? (
        <>
          <ProjectSquare project={project} name={name} size={18} radius="5px" />
          <span className="w-40 shrink-0 truncate text-sm font-medium text-strong">{name}</span>
        </>
      ) : (
        <span className="w-39 shrink-0 truncate font-mono text-xs text-subtle">{tree}</span>
      )}
      {s ? <BranchState s={s} className={name ? 'text-default' : 'text-subtle'} /> : <span className="font-mono text-xs text-faint">…</span>}
    </Pressable>
  )
}
