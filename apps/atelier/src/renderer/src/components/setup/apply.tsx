// The setup's end: the files it wrote beside the conversation, and applying what it wrote.
import { useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Check, X } from '@/components/ui/icons'
import { StateDot } from '@/components/ui/state-dot'
import { FileReader } from '@/components/project/files'
import { useApply } from '@/components/setup/useSetup'
import { SetupExplorer } from '@/components/setup/explorer'
import { SectionHeader } from '@/components/ui/section-header'

/**
 * Beside the conversation once the code changes: the project's tree, each file the setup wrote or changed marked, its
 * words beside the folders it declared; a click opens the file under it. Only that — what the inquiry learned is said
 * in the conversation, never a second time here.
 */
export function SetupFiles({ project, cwd, sketch }: { project: Project; cwd: string; sketch: ProjectSketch }): React.JSX.Element {
  const [file, setFile] = useState<string | null>(null)
  return (
    <aside className="stream-in flex w-[360px] shrink-0 flex-col border-l border-subtle bg-base-low" aria-label={t('assistant.tracker')}>
      <div className={cn('min-h-0 overflow-hidden', file ? 'h-1/2 border-b border-subtle' : 'flex-1')}>
        <SetupExplorer project={project.path} s={sketch} open={file} onOpen={setFile} />
      </div>
      {file && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex h-8 shrink-0 items-center gap-2 border-b border-subtle bg-base-lowest px-3">
            <span className="min-w-0 flex-1 truncate font-mono text-small text-muted">{file}</span>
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

/** The end page's one thing to do: applying what the setup changed — a pull request, or a new GitHub repository. */
export function Apply({ apply: a, changed, applied }: { apply: ReturnType<typeof useApply>; changed: number; applied: string | null }): React.JSX.Element {
  if (applied !== null && changed === 0)
    return (
      <p className="flex items-center gap-3 text-body">
        <Check className="size-3.5 shrink-0 text-success" aria-hidden />
        <span className="min-w-0 flex-1 text-default">{applied ? t('setupView.applied') : t('setupView.appliedLocal')}</span>
        {applied && (
          <Button variant="secondary" size="xs" onClick={() => window.open(applied, '_blank')}>
            {t('setupView.openPr')}
          </Button>
        )}
      </p>
    )
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-subtle bg-base-low px-4 py-3 text-body">
      <SectionHeader className="flex h-7 items-center px-0">{t('assistant.applyTitle')}</SectionHeader>
      {a.step === 'confirm' && a.preview && !a.preview.remote && a.owners.length > 0 ? (
        <>
          <span className="text-default">{t('setupView.publishTitle')}</span>
          <RadioGroup value={a.owner} onValueChange={a.setOwner} className="flex flex-wrap items-center gap-3">
            <span className="text-small text-muted">{t('setupView.publishOwner')}</span>
            {a.owners.map((o) => (
              <label key={o} className="flex items-center gap-1.5">
                <RadioGroupItem value={o} />
                <span className="font-mono text-small">{o}</span>
              </label>
            ))}
          </RadioGroup>
          <span className="font-mono text-small text-muted">
            {t('setupView.repoPath', { owner: a.owner, name: a.name })}
          </span>
          <RadioGroup value={a.visibility} onValueChange={(v) => a.setVisibility(v as 'private' | 'public')} className="flex flex-wrap items-center gap-3">
            {(['private', 'public'] as const).map((v) => (
              <label key={v} className="flex items-center gap-1.5">
                <RadioGroupItem value={v} />
                {v === 'private' ? t('setupView.publishPrivate') : t('setupView.publishPublic')}
              </label>
            ))}
            <span className="flex-1" />
            <Button variant="secondary" size="xs" onClick={a.apply}>
              {t('setupView.localOnly')}
            </Button>
            <Button size="xs" disabled={!a.owner} onClick={a.publish}>
              {t('setupView.publish')}
            </Button>
          </RadioGroup>
        </>
      ) : a.step === 'confirm' && a.preview ? (
        <>
          <span className="text-default">{a.preview.dirty ? t('setupView.applyDirty') : t('setupView.applyConfirm', { count: a.preview.commits, folders: a.preview.folders.join(', '), base: a.preview.base })}</span>
          <span className="flex justify-end gap-2">
            <Button variant="quiet" size="xs" onClick={() => a.setStep('idle')}>
              {t('common.cancel')}
            </Button>
            {!a.preview.dirty && (
              <Button size="xs" onClick={a.apply}>
                {t('setupView.apply')}
              </Button>
            )}
          </span>
        </>
      ) : (
        <>
          <span className={cn('text-default', a.failure && 'text-danger-text')}>
            {a.step === 'applying' ? (a.preview && !a.preview.remote ? t('setupView.publishing') : t('setupView.applying')) : a.failure || t('setupView.changedCount', { count: changed })}
          </span>
          {a.step === 'applying' ? (
            <span className="flex h-6 items-center gap-2 font-mono text-small text-muted" role="status">
              <StateDot state="active" pulse />
              {t('assistant.applying')}
            </span>
          ) : (
            <span className="flex justify-end">
              <Button size="xs" onClick={a.confirm}>
                {t('setupView.applyChanges')}
              </Button>
            </span>
          )}
        </>
      )}
    </section>
  )
}
