import { useEffect, useRef, useState } from 'react'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { TodoList, useTodos } from '@/components/shell/todoPage'
import type { Place } from '@/components/shell/place'

/**
 * ⌘J: the « À faire » of the project on screen, in a window over it, from anywhere (Theo, 2026-12-09: « je suis obligé
 * de changer de page »); from Home, the first project. Again, or Escape, closes it; a click that leads elsewhere too.
 */
export function QuickTodos({ project, titleOf, go }: { project: Project | undefined; titleOf: (project: string, session: string) => string; go: (p: Place) => void }): React.JSX.Element | null {
  const [open, setOpen] = useState<{ project: Project; n: number } | null>(null)
  const now = useRef(project)
  now.current = project
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'j') return
      e.preventDefault()
      const p = now.current
      setOpen((was) => (was || !p ? null : { project: p, n: Date.now() }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  if (!open) return null
  return (
    <TodoWindow
      project={open.project}
      n={open.n}
      titleOf={(session) => titleOf(open.project.path, session)}
      onClose={() => setOpen(null)}
      go={(p) => {
        setOpen(null)
        go(p)
      }}
    />
  )
}

/** The window: the project's list, its field ready to type in. */
function TodoWindow({ project, n, titleOf, onClose, go }: { project: Project; n: number; titleOf: (session: string) => string; onClose: () => void; go: (p: Place) => void }): React.JSX.Element {
  const left = (useTodos(project.path) ?? []).filter((x) => !x.done_at).length
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[min(640px,80vh)] sm:max-w-xl"
        bodyClassName="flex min-h-0 flex-col gap-0 px-3 pt-0 pb-3"
        heading={
          <DialogTitle className="flex min-w-0 items-baseline gap-2 heading-md">
            {t('shell.todos')}
            {left > 0 && <span className="font-normal text-muted tabular-nums">{left}</span>}
            <span className="min-w-0 truncate text-sm font-normal text-muted">{project.name}</span>
          </DialogTitle>
        }
      >
        <TodoList project={project} focus={n} titleOf={titleOf} go={go} />
      </DialogContent>
    </Dialog>
  )
}
