import type { Project } from '../../../../shared/types'
import type { Ask } from '../../../../shared/entities'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check, CheckFilled } from '@/components/ui/icons'
import { navigation } from '@/lib/navigation'
import { FactRows, InstallerButtons, InstallerFrame } from '@/components/setup/installer'
import ChatThread from '../conversation/thread'
import { Kbd } from '@/components/ui/kbd'
import { StateDot } from '@/components/ui/state-dot'
import { Inline } from '../question/ask'
import { nowOf, useApply, useSetup } from './useSetup'
import { useChat } from '../conversation/useChat'
import { SectionHeader } from '@/components/ui/section-header'
import { SetupFiles, Apply } from '@/components/setup/apply'
import { BlankColumn, FlowColumn, shownPhases, useFlow } from '@/components/setup/flowColumn'
import { flowPaths, stateAt } from '../../../../shared/flowAt'

/**
 * Bringing a project into Jarvis (langage.md, 'Jarvis OS', slice 4 of the redesign): the structure of a setup
 * program of the era, which Theo kept — it needs more steps — in the desktop's clothes. Every step down
 * the left (welcome, the code, the reading of the folder, what Jarvis understood, each chapter of the interview, the
 * end), the current one lit; the page at the right says what Jarvis read and understood before it asks anything —
 * one chapter a step, never a lone question —; 'Previous' and 'Next' at the bottom. Where Jarvis works, the
 * page shows its live line and the rows of what it reads; a question comes in the conversation's own card.
 */

/**
 * The installer once the project exists: the reading of the folder (its live line and its log), what Jarvis
 * understood, then each chapter — what is known, the question in its card —, Jarvis's writing between them; the end
 * page. 'Talk to Jarvis' opens the conversation beside the page, for whatever doesn't fit a question.
 */
export function SetupAssistant({ project, revision = false, onClose }: { project: Project; revision?: boolean; onClose: () => void }): React.JSX.Element {
  const { session, failure, asks, sketch, changed, applied, setApplied, start } = useSetup(project.path, revision)
  // A new project or an import, from what the session declared: the reading of the repo passed, or entered.
  const title = revision ? t('desktop.app.revise') : sketch.passed.includes('repo/read') ? t('assistant.title.new') : sketch.step.startsWith('repo') ? t('assistant.title.import') : t('assistant.step.setup')
  if (session)
    return (
      <Journey
        project={project}
        title={title}
        chatKey={session.key}
        cwd={session.cwd}
        folder={session.folder}
        alive={session.alive}
        ask={asks[0] ?? null}
        sketch={sketch}
        changed={changed}
        applied={applied}
        onApplied={setApplied}
        onResume={start}
        onClose={onClose}
      />
    )
  return (
    <InstallerFrame
      title={title}
      column={<BlankColumn />}
      heading={t('assistant.step.setup')}
      lead={t('assistant.reading.sub', { name: project.name })}
      hint={t('assistant.hint.reading')}
      onEscape={onClose}
      buttons={<InstallerButtons onClose={onClose} closeLabel={t('common.close')} />}
    >
      {failure ? (
        <p className="text-xs text-danger-text">{failure}</p>
      ) : (
        <span className="flex h-8 items-center gap-2 font-mono text-xs text-muted" role="status">
          <StateDot state="active" pulse />
          {t('assistant.starting')}
        </span>
      )}
    </InstallerFrame>
  )
}

/**
 * The setup as a conversation (Theo, 2026-10-26: the setup should be a conversation, Jarvis leading a real
 * inquiry, a bit like grilling): the installer's frame and column stay, its page becomes the conversation
 * — what Jarvis read, what it understood, its questions in rounds in their cards, your answers in your words — and at
 * the right what the inquiry has established (`SetupTracker`). No page to turn: the column follows the chapters as the
 * session goes; once every chapter is done and nothing waits, the end comes — what is written, applying it, the project.
 */
function Journey({
  project,
  title,
  chatKey,
  cwd,
  folder,
  alive,
  ask,
  sketch,
  changed,
  applied,
  onApplied,
  onResume,
  onClose,
}: {
  project: Project
  title: string
  chatKey: string
  cwd: string
  folder: string
  alive: boolean
  ask: Ask | null
  sketch: ProjectSketch
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onResume: () => void
  onClose: () => void
}): React.JSX.Element {
  const { s } = useChat(chatKey, project.path)
  const { helpers } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  // The foundation's workflow: its phases in the column, lit from the step the session declared (a revision too).
  const flow = useFlow(sketch.flow)
  const creating = sketch.step.startsWith('build')
  // The end: the session declared its workflow done — never guessed from a pause between two commands — and nothing asked.
  const finishing = sketch.done && !ask
  // Stopped at the last step without the session saying it was over: the person ends it.
  const atEnd = !!flow && !sketch.done && sketch.step === flowPaths(flow).at(-1) && !working && !ask
  const apply = useApply(project.path, onApplied)
  const unapplied = changed > 0 && applied === null
  const toProject = (): void => {
    navigation.current?.openProject(project.path)
    onClose()
  }

  // ── The end: what is written, what remains, applying it, opening the project ──
  if (finishing)
    return (
      <InstallerFrame
        title={title}
        column={flow ? <FlowColumn flow={flow} at={sketch.step} each={sketch.each} waiting={false} over passed={sketch.passed} /> : <BlankColumn />}
        // No footer (Theo, 2026-11-03: « je ne t'avais pas demandé de virer ce bloc ? »): the page holds its one way to
        // finish — applying what the setup wrote, then opening the project —; one leaves by going elsewhere.
        onEscape={onClose}
        onEnter={unapplied ? undefined : toProject}
        buttons={undefined}
      >
        <div className="flex max-w-[64ch] flex-col gap-6 pt-2">
          {/* The 48 px check on the success ground: the one piece of colour on the page. */}
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-success/15" aria-hidden>
            <Check className="size-6 text-success" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 className="heading-lg text-default">{t('assistant.end.title')}</h2>
            <p className="text-sm text-muted">{t('setupView.readyTitle', { name: project.name })}</p>
          </div>
          {/* The one thing left to do, first: applying what is written (then « Ouvrir le projet » below). */}
          {(changed > 0 || applied !== null) && <Apply apply={apply} changed={changed} applied={applied} />}
          {!unapplied && (
            <Button className="self-start pr-2" onClick={toProject}>
              {t('setupView.toProject')}
              <Kbd aria-hidden className="ml-1">↩</Kbd>
            </Button>
          )}
          {flow && (
            <section className="flex flex-col">
              <SectionHeader className="flex h-7 items-center px-0">{t('assistant.end.written')}</SectionHeader>
              <FactRows rows={shownPhases(flow, sketch.passed).filter((p) => stateAt(flow, p.id, sketch.step, sketch.done) === 'done').map((p) => [p.title, t('assistant.done'), CheckFilled])} />
            </section>
          )}
          {sketch.todo.length > 0 && (
            <section className="flex flex-col">
              <SectionHeader className="flex h-7 items-center px-0" count={sketch.todo.length}>{t('assistant.understood.todo')}</SectionHeader>
              {sketch.todo.map((x) => (
                <span key={x} className="flex min-h-6 items-center gap-2 text-sm text-default">
                  <StateDot state="todo" />
                  <Inline text={x} />
                </span>
              ))}
            </section>
          )}
        </div>
      </InstallerFrame>
    )

  // ── The inquiry: the conversation, what it has established beside it ──
  return (
    <InstallerFrame
      title={title}
      column={flow ? <FlowColumn flow={flow} at={sketch.step} each={sketch.each} waiting={ask !== null} passed={sketch.passed} /> : <BlankColumn />}
      bare
      // A setup that follows its workflow, now a page: its column says where it stands, it is left by going elsewhere —
      // no foot but 'Resume' when its session stopped (Theo, 2026-11-03).
      onEscape={onClose}
      // Beside the conversation, the project's tree with what changed — from the start of a workflow, a file opened
      // by a click, never one put up large by the step at work (Theo, 2026-11-03: « affiche juste la structure du
      // projet »); a revision, once the code changes.
      aside={flow || changed > 0 || creating ? <SetupFiles project={project} cwd={cwd} sketch={sketch} /> : undefined}
      buttons={
        !alive || !flow || atEnd ? (
          <>
            {atEnd && (
              <Button size="sm" onClick={() => void window.atelier.setupView.finish(project.path)} title={t('setupView.finishWhy')}>
                {t('setupView.finish')}
              </Button>
            )}
            {!alive && (
              <Button variant="secondary" size="sm" onClick={onResume}>
                {t('setupView.resume')}
              </Button>
            )}
            {!flow && (
              <Button variant="quiet" size="sm" onClick={onClose} title={t('assistant.closeWhy')}>
                {t('common.close')}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {/* The setup stays in the conversation (Theo, 2026-11-03): its questions are cards in the stream, no window. */}
      <ChatThread chatKey={chatKey} project={project.path} cwd={cwd} folder={folder} ask={ask} askWindow={false} intro="" onOpenInside={(u) => navigation.current?.openUrl(u, project.path)} />
    </InstallerFrame>
  )
}
