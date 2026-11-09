import { useEffect, useState } from 'react'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Explorer, type FolderFile } from '../project/files'

/**
 * The setup's folder in the explorer, read from the disk from the first second — each file as the
 * session writes it; beside a folder it described, its note and its stack's logo. The files themselves
 * are the disk's, never declared.
 */
export function SetupExplorer({ project, cwd, s, open, onOpen }: { project: string; cwd: string; s: ProjectSketch; open: string | null; onOpen: (path: string) => void }): React.JSX.Element {
  const [files, setFiles] = useState<FolderFile[]>([])
  useEffect(() => {
    if (typeof window.atelier.setupView.files !== 'function') return
    const read = (): void => void window.atelier.setupView.files(project).then(setFiles).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project])

  // The session's words, by the full path of each line it declared (its indentation nests them).
  const words = new Map<string, { note: string; stack: string }>()
  const parents: string[] = []
  for (const l of s.tree) {
    const depth = (l.path.match(/^ */)?.[0].length ?? 0) / 2
    parents.length = depth
    const full = [...parents, l.path.trim().replace(/\/$/, '')].filter(Boolean).join('/')
    parents.push(l.path.trim().replace(/\/$/, ''))
    words.set(full, { note: l.note, stack: l.stack })
  }
  // What git ignores is neither counted nor to commit: the folder's own files are.
  const own = files.filter((f) => f.mark !== 'I' && !f.dir)
  const toCommit = own.filter((f) => f.mark).length
  return (
    <Explorer
      files={files}
      title={t('setupView.files')}
      summary={
        <>
          <span className="font-mono text-muted tabular-nums">{t('setupView.filesCount', { count: own.length })}</span>
          {toCommit > 0 && <span className="text-success-text">{t('setupView.toCommit', { count: toCommit })}</span>}
        </>
      }
      empty={t('setupView.emptyFolder')}
      words={words}
      open={open}
      onOpen={onOpen}
      cwd={cwd}
    />
  )
}
