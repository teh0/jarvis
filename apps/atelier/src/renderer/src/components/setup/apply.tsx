// Beside a setup's conversation: the files it wrote.
import { useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { X } from '@/components/ui/icons'
import { FileReader } from '@/components/project/fileReader'
import { SetupExplorer } from '@/components/setup/explorer'

/**
 * Beside the conversation once the code changes: the project's tree, each file the setup wrote or changed marked, its
 * words beside the folders it declared; a click opens the file under it. Only that — what the inquiry learned is said
 * in the conversation, never a second time here.
 */
export function SetupFiles({ project, cwd, sketch }: { project: Project; cwd: string; sketch: ProjectSketch }): React.JSX.Element {
  const [file, setFile] = useState<string | null>(null)
  return (
    <aside className="stream-in flex w-sheet shrink-0 flex-col border-l border-subtle bg-base-low" aria-label={t('assistant.tracker')}>
      <div className={cn('min-h-0 overflow-hidden', file ? 'h-1/2 border-b border-subtle' : 'flex-1')}>
        <SetupExplorer project={project.path} cwd={cwd} s={sketch} open={file} onOpen={setFile} />
      </div>
      {file && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex h-8 shrink-0 items-center gap-2 border-b border-subtle bg-base-lowest px-3">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{file}</span>
            <Button variant="quiet" size="icon-xs" onClick={() => setFile(null)} aria-label={t('common.close')}>
              <X />
            </Button>
          </div>
          <FileReader cwd={cwd} path={file} />
        </div>
      )}
    </aside>
  )
}
