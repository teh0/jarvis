import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { StateIcon, type StateName } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import type { Project } from '../../../shared/types'
import { isLocked, stepsOf, type SetupMode, type SetupStep } from '../../../shared/setup'
import { t } from '../../../shared/i18n'
import StartStep from './StartStep'
import FolderStep, { type Folder } from './FolderStep'
import FoundStep from './FoundStep'
import SoonStep from './SoonStep'
import McpStep from './McpStep'
import ProjectWorkflows from '../ProjectWorkflows'

/** The OS drag strip: the tunnel covers the top bar, its buttons must opt out. */
const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

/**
 * The set-up tunnel, full screen (.scratch/onboarding/issues/07, the validated
 * mock-up on `prototype/mise-en-place`): the steps rail on the left, the step
 * on the right, « Retour » / « Continuer ⌘↵ » at the bottom.
 *
 * The project exists from the folder chosen on: from then on every step
 * reached is stored, and quitting loses nothing — « Reprendre » in Settings ›
 * Projects reopens here (`resume`).
 */
export default function SetupTunnel({
  resume,
  onClose,
  onProjectsChanged,
  onFirstTicket,
}: {
  /** a project whose set-up is not finished: the tunnel reopens at its step */
  resume: Project | null
  onClose: () => void
  onProjectsChanged: () => void
  onFirstTicket: (project: string) => void
}): React.JSX.Element {
  const [mode, setMode] = useState<SetupMode>('import')
  const steps = stepsOf(mode)
  const [step, setStep] = useState<SetupStep>(resume?.setup?.step ?? 'start')
  const index = Math.max(0, steps.indexOf(step))
  const [project, setProject] = useState<{ path: string; name: string } | null>(
    resume ? { path: resume.path, name: resume.name } : null,
  )
  const [folder, setFolder] = useState<Folder | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const goTo = (s: SetupStep): void => {
    setStep(s)
    setError(null)
    if (project) void window.atelier.setup.step(project.path, s)
  }

  const canContinue =
    !busy &&
    (step === 'folder'
      ? !!folder && folder.isRepo && !folder.declared
      : step === 'create'
        ? false
        : step === 'ready'
          ? !!project
          : true)

  const next = async (): Promise<void> => {
    if (!canContinue) return
    if (step === 'folder' && folder) {
      // The project is created here: what follows is stored as it goes.
      setBusy(true)
      try {
        const p = await window.atelier.addProject(folder.path)
        if (!p) throw new Error(folder.path)
        setProject({ path: p.path, name: p.name })
        onProjectsChanged()
        setStep('found')
      } catch (e) {
        setError(t('setup.failed', { reason: e instanceof Error ? e.message : String(e) }))
      } finally {
        setBusy(false)
      }
      return
    }
    if (step === 'ready' && project) {
      await window.atelier.setup.finish(project.path)
      onProjectsChanged()
      onFirstTicket(project.path)
      return
    }
    if (index < steps.length - 1) goTo(steps[index + 1])
  }

  const previous = steps[index - 1]
  const canGoBack = !!previous && !isLocked(previous, !!project)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'Enter' && e.metaKey) {
        e.preventDefault()
        void next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const title = project?.name ?? folder?.name ?? t('setup.untitled')

  return (
    <div className="fixed inset-0 z-50 flex bg-surface-travail text-foreground">
      <aside className="flex w-[240px] shrink-0 flex-col border-r bg-surface-cadre px-3 pt-12 pb-4">
        <div className="mb-4 px-2">
          <div className="text-note text-muted-foreground">
            {mode === 'create' ? t('setup.creating') : t('setup.importing')}
          </div>
          <div className="truncate text-ui font-semibold">{title}</div>
        </div>
        <ol className="flex flex-col gap-0.5">
          {steps.map((s, i) => {
            const state: StateName = i < index ? 'done' : 'pending'
            const reachable = i <= index && !isLocked(s, !!project)
            return (
              <li key={s}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => goTo(s)}
                  aria-current={i === index ? 'step' : undefined}
                  className={cn(
                    'flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-ui',
                    i === index ? 'bg-accent font-medium' : reachable ? 'hover:bg-accent/60' : 'text-muted-foreground',
                  )}
                >
                  {i === index ? (
                    <span className="flex size-3.5 items-center justify-center font-mono text-micro">{i}</span>
                  ) : (
                    <StateIcon state={state} muted />
                  )}
                  {t(`setup.steps.${s}`)}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-auto px-2 text-note text-muted-foreground">{t('setup.quitKeeps')}</div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-3 border-b px-4" style={drag}>
          <h1 className="flex-1 text-page font-semibold">{t(`setup.steps.${step}`)}</h1>
          <span className="font-mono text-note text-muted-foreground">
            {index}/{steps.length - 1}
          </span>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose} style={noDrag}>
            <X className="size-3.5" />
            {t('setup.quit')} <Shortcut keys="Esc" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[760px] px-6 py-6">
            {step === 'start' && <StartStep mode={mode} onMode={setMode} />}
            {step === 'folder' && <FolderStep picked={folder} onPick={setFolder} />}
            {step === 'found' && project && <FoundStep project={project.path} onChanged={onProjectsChanged} />}
            {step === 'workflows' && project && <ProjectWorkflows project={project.path} />}
            {step === 'mcp' && project && <McpStep project={project.path} />}
            {!['start', 'folder', 'found', 'workflows', 'mcp'].includes(step) && <SoonStep />}
            {error && <p className="mt-3 text-ui text-etat-danger-texte">{error}</p>}
          </div>
        </div>

        <footer className="flex h-13 shrink-0 items-center gap-2 border-t px-4">
          <Button variant="ghost" size="sm" className="h-7 text-ui" disabled={!canGoBack} onClick={() => previous && goTo(previous)}>
            {t('setup.back')}
          </Button>
          <span className="flex-1" />
          <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!canContinue} onClick={() => void next()}>
            {step === 'ready' ? t('setup.firstTicket') : t('setup.continue')} <Shortcut keys="⌘↵" />
          </Button>
        </footer>
      </main>
    </div>
  )
}
