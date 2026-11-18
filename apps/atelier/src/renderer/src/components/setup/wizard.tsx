import type { Project } from '../../../../shared/types'
import type { Ask } from '../../../../shared/entities'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { navigation } from '@/lib/navigation'
import { InstallerButtons, InstallerFrame } from '@/components/setup/installer'
import ChatThread from '../conversation/thread'
import { nowOf, useSetup } from './useSetup'
import { useChat } from '../conversation/useChat'
import { SetupFiles } from '@/components/setup/apply'
import { SetupArrival } from '@/components/setup/arrival'
import { BlankColumn, FlowColumn, useFlow } from '@/components/setup/flowColumn'
import { flowPaths, titlesUnder } from '../../../../shared/flowAt'
import { SetupNow, SetupOpening } from '@/components/setup/setupLive'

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
  // Before the session is there: the scene already, my face and what comes — or why it could not start.
  return (
    <InstallerFrame title={title} column={<BlankColumn />} bare scene={{ entrance: true }} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} closeLabel={t('common.close')} />}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <SetupOpening name={project.name} lead={failure || t('assistant.starting')} failed={!!failure} />
      </div>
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
  const { helpers, doing } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  // The foundation's workflow: its phases in the column, lit from the step the session declared (a revision too).
  const flow = useFlow(sketch.flow)
  const creating = sketch.step.startsWith('build')
  // The end: the session declared its workflow done — never guessed from a pause between two commands — and nothing asked.
  const finishing = sketch.done && !ask
  // Stopped at the last step without the session saying it was over: the person ends it.
  const atEnd = !!flow && !sketch.done && sketch.step === flowPaths(flow).at(-1) && !working && !ask

  // ── The end: the project ready, applying what is written, what remains, the first discussion ──
  if (finishing)
    return <SetupArrival project={project} title={title} flow={flow} sketch={sketch} changed={changed} applied={applied} onApplied={onApplied} onClose={onClose} />

  // ── The inquiry: the conversation, what it has established beside it ──
  return (
    <InstallerFrame
      title={title}
      column={flow ? <FlowColumn flow={flow} at={sketch.step} each={sketch.each} waiting={ask !== null} now={working && alive && !ask ? helpers || doing : undefined} passed={sketch.passed} /> : <BlankColumn />}
      bare
      // On the scenes' ground, as the pages before it: the add-project journey one piece (Theo, 2026-11-18).
      scene={{ entrance: true }}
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
      {/* The setup stays in the conversation (Theo, 2026-11-03): its questions are cards in the stream, no window. Before
          I say anything, the opening in its middle; while I work, what I do above the box, with its picture. */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {s.items.length === 0 && !s.streaming && !ask && <SetupOpening name={project.name} lead={sketch.passed.includes('repo/read') ? t('assistant.starting') : t('assistant.reading.sub', { name: project.name })} />}
        <ChatThread
          chatKey={chatKey}
          project={project.path}
          cwd={cwd}
          folder={folder}
          ask={ask}
          askWindow={false}
          intro=""
          onOpenInside={(u) => navigation.current?.openUrl(u, project.path)}
          live={working && alive && !ask ? <SetupNow phase={sketch.step.split('/')[0]} step={flow ? (titlesUnder(flow, sketch.step).at(-1) ?? '') : ''} doing={doing} helpers={helpers} /> : null}
        />
      </div>
    </InstallerFrame>
  )
}
