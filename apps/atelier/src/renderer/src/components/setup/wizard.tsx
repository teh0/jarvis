import { useEffect, useState } from 'react'
import type { Project } from '../../../../shared/types'
import type { Ask } from '../../../../shared/entities'
import type { ProjectSketch } from '../../../../shared/sketch'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check, CheckFilled } from '@/components/ui/icons'
import { navigation } from '@/lib/navigation'
import { FactRows, InstallerButtons, InstallerFrame, type InstallerStep } from '@/components/setup/installer'
import ChatThread from '../conversation/thread'
import { Kbd } from '@/components/ui/kbd'
import { StateDot } from '@/components/ui/state-dot'
import { Inline } from '../question/ask'
import { nowOf, useApply, useSetup } from './useSetup'
import { useChat } from '../conversation/useChat'
import { SectionHeader } from '@/components/ui/section-header'
import { READING, EVERY, NEW, journey, later } from '@/components/setup/steps'
import { SetupFiles, Apply } from '@/components/setup/apply'
import { BlankColumn, FlowColumn, useFlow } from '@/components/setup/flowColumn'
import { LivePiece, useLatestPiece } from '@/components/setup/livePiece'
import { flowPaths, stateAt, titlesUnder } from '../../../../shared/flowAt'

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
  const { session, failure, asks, sketch, changed, applied, setApplied, start, done } = useSetup(project.path, revision)
  const title = revision ? t('desktop.app.revise') : sketch.chapters.some((c) => c.name === READING) ? t('assistant.title.import') : t('assistant.title.new')
  // A project made here ('Create a project'): its column says 'Location' where an import says its source.
  const created = !revision && sketch.chapters.length > 0 && !sketch.chapters.some((c) => c.name === READING)
  if (session)
    return (
      <Journey
        project={project}
        revision={revision}
        title={title}
        created={created}
        chatKey={session.key}
        cwd={session.cwd}
        folder={session.folder}
        alive={session.alive}
        ask={asks[0] ?? null}
        sketch={sketch}
        done={done}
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
      steps={journey([{ name: t('assistant.step.reading'), look: 'current' }, ...later(created ? NEW : EVERY)], created)}
      column={revision ? undefined : <BlankColumn />}
      heading={t('assistant.step.reading')}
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
  revision,
  title,
  created,
  chatKey,
  cwd,
  folder,
  alive,
  ask,
  sketch,
  done,
  changed,
  applied,
  onApplied,
  onResume,
  onClose,
}: {
  project: Project
  revision: boolean
  title: string
  created: boolean
  chatKey: string
  cwd: string
  folder: string
  alive: boolean
  ask: Ask | null
  sketch: ProjectSketch
  done: boolean
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onResume: () => void
  onClose: () => void
}): React.JSX.Element {
  const { s } = useChat(chatKey, project.path)
  const chapters = sketch.chapters.filter((c) => c.state !== 'skipped' && c.name !== READING)
  const active = sketch.chapters.find((c) => c.state === 'active')
  const { helpers } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  // A setup that follows a workflow (create-project, import-project): its phases in the column, lit from the step the
  // session declared; a revision keeps its chapters.
  const flow = useFlow(sketch.flow)
  // The piece the step at work writes, shown live beside the conversation; the person may go to the tree instead.
  const latest = useLatestPiece(project.path)
  const piece = flow ? latest : null
  const [showFiles, setShowFiles] = useState(false)
  useEffect(() => setShowFiles(false), [piece])
  const named = flow?.title ?? title
  const creating = flow ? sketch.step.startsWith('build') : active?.name === 'Créer'


  // The column: the reading of the folder first for an import, then the chapters as the session declared them.
  const declared = sketch.chapters.filter((c) => c.state !== 'skipped')
  const listed = declared.length ? declared : (created ? NEW : [READING, ...EVERY]).map((n) => ({ name: n, state: 'pending' as const, note: '' }))
  const chapterSteps: InstallerStep[] = listed.map((c) => ({
    name: c.name === READING ? t('assistant.step.reading') : c.name,
    look: c.state === 'done' ? 'done' : c.state === 'active' ? 'current' : 'later',
    waiting: c.state === 'active' && ask !== null,
  }))
  // The end: the workflow's last step declared and its work over (nothing running, nothing asked).
  const last = flow ? flowPaths(flow).at(-1) : undefined
  const finishing = (flow ? !!last && sketch.step === last && !working : done) && !ask
  const steps = journey(chapterSteps, created, finishing)
  const apply = useApply(project.path, onApplied)

  // ── The end: what is written, what remains, applying it, opening the project ──
  if (finishing)
    return (
      <InstallerFrame
        title={named}
        steps={steps}
        column={flow ? <FlowColumn flow={flow} at={sketch.step} each={sketch.each} waiting={false} /> : revision ? undefined : <BlankColumn />}
        hint={t('assistant.hint.end')}
        onEscape={onClose}
        onEnter={() => {
          navigation.current?.openProject(project.path)
          onClose()
        }}
        buttons={
          <>
            <Button variant="quiet" size="sm" onClick={onClose}>
              {t('common.close')}
            </Button>
            <Button
              size="sm"
              className="pr-2"
              onClick={() => {
                navigation.current?.openProject(project.path)
                onClose()
              }}
            >
              {t('setupView.toProject')}
              <Kbd aria-hidden className="ml-1">↩</Kbd>
            </Button>
          </>
        }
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
          {flow ? (
            <section className="flex flex-col">
              <SectionHeader className="flex h-7 items-center px-0">{t('assistant.end.written')}</SectionHeader>
              <FactRows rows={flow.steps.filter((p) => stateAt(flow, p.id, sketch.step) === 'done').map((p) => [p.title, t('assistant.done'), CheckFilled])} />
            </section>
          ) : (
            chapters.some((c) => c.state === 'done') && (
              <section className="flex flex-col">
                <SectionHeader className="flex h-7 items-center px-0">{t('assistant.end.written')}</SectionHeader>
                <FactRows rows={chapters.filter((c) => c.state === 'done').map((c) => [c.name, c.note || t('assistant.done'), CheckFilled])} />
              </section>
            )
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
          {(changed > 0 || applied !== null) && <Apply apply={apply} changed={changed} applied={applied} />}
        </div>
      </InstallerFrame>
    )

  // ── The inquiry: the conversation, what it has established beside it ──
  // At work: the step the session declared, else the chapter of a revision.
  const chapter = flow ? ([flow.steps.find((p) => p.id === sketch.step.split('/')[0])?.title ?? '', ...titlesUnder(flow, sketch.step)].at(-1) ?? '') : active && active.name !== READING ? active.name : ''
  const hint = !alive ? t('assistant.hint.stopped') : ask ? t('assistant.hint.question') : creating ? t('assistant.hint.create') : working ? (flow ? t('assistant.hint.step', { name: chapter || flow.title }) : t('assistant.hint.writing', { name: chapter || t('assistant.step.reading') })) : t('assistant.hint.yourTurn')
  return (
    <InstallerFrame
      title={named}
      steps={steps}
      column={flow ? <FlowColumn flow={flow} at={sketch.step} each={sketch.each} waiting={ask !== null} /> : revision ? undefined : <BlankColumn />}
      bare
      // A setup that follows its workflow, now a page: its column says where it stands, it is left by going elsewhere —
      // no foot but 'Resume' when its session stopped (Theo, 2026-11-03). A revision keeps its hint and its 'Close'.
      hint={flow ? undefined : hint}
      onEscape={onClose}
      // Nothing beside the conversation until the code changes; then the project's tree with what changed (Theo,
      // 2026-10-26: nothing worth reading there until the code changes).
      aside={
        // While a piece is being written, the piece itself, live (Theo, 2026-11-03: « voir un brief s'écrire »);
        // else, once code changes, the project's tree.
        piece && !showFiles ? (
          <LivePiece project={project.path} file={piece} onFiles={() => setShowFiles(true)} />
        ) : changed > 0 || creating || showFiles ? (
          <SetupFiles project={project} cwd={cwd} sketch={sketch} />
        ) : undefined
      }
      buttons={
        !alive || !flow ? (
          <>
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
