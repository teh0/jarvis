import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import { cn } from 'cn'
import { PIECES, type PieceStatus, type SetupState } from '../../shared/setupPieces'
import SetupView from './SetupView'

type Read = Awaited<ReturnType<typeof window.atelier.foundation>>

/**
 * A project's foundation (decision 018, « Les champs de jarvis.yaml »): what
 * Jarvis reads in `.jarvis/jarvis.yaml` — the parts, where each result is
 * seen, the commands Jarvis runs itself — and which texts exist. Written and
 * rewritten with the AI (`setup` skill), never by a form: the button opens the
 * setup session.
 */
export default function ProjectFoundation({ project }: { project: Project }): React.JSX.Element {
  const [f, setF] = useState<Read | null>(null)
  const [setup, setSetup] = useState(false)
  // A setup already started: its pieces, as its worktree has them.
  const [started, setStarted] = useState<SetupState | null>(null)

  useEffect(() => {
    const read = (): void => {
      void window.atelier.foundation(project.path).then(setF)
      void window.atelier.setupView.state(project.path).then(setStarted)
    }
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [project.path])

  if (!f) return <div />
  const parts = f.foundation?.parts ?? []
  const TEXTS = ['guardrails.md', 'product.md', 'glossary.md', 'architecture.md', 'sign-in.md', 'release.md']

  // The pieces: the setup's when one is under way, otherwise what the repo holds.
  const statuses: PieceStatus[] =
    started?.statuses ??
    PIECES.map((p) =>
      f.source === 'repo' && (p.file === '.jarvis/jarvis.yaml' ? f.foundation !== null : p.file === 'AGENTS.md' ? f.agents : f.texts.includes(p.file.replace('.jarvis/', '')))
        ? 'done'
        : 'todo',
    )
  const done = statuses.filter((x) => x === 'done').length
  const inRepo = f.source === 'repo'
  const underway = !inRepo && started !== null && statuses.some((x) => x !== 'todo')
  const title = inRepo
    ? t('foundation.titleOf', { name: project.name })
    : underway
      ? t('foundation.titleStarted')
      : t('foundation.titleNone')
  const text = f.error
    ? t('foundation.broken', { error: f.error })
    : inRepo
      ? t('foundation.fromRepo')
      : underway
        ? t('foundation.started', { done, total: PIECES.length })
        : t('foundation.none')

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border bg-card px-8 pt-9 pb-8 text-center">
        <p className="text-[15px] font-semibold">{title}</p>
        <p className="mx-auto mt-1.5 max-w-[56ch] text-ui text-muted-foreground">{text}</p>
        {/* The seven pieces, the setup screen's progression: what will be written, or what is. */}
        <div className="mx-auto mt-7 grid max-w-[620px] grid-cols-9 gap-1.5 text-left">
          {PIECES.map((p, i) => (
            <div key={p.id} className={cn('flex min-w-0 flex-col gap-1.5', statuses[i] === 'done' && 'mep-done', statuses[i] === 'skip' && 'mep-skip')}>
              <span className={cn('truncate text-note', statuses[i] === 'done' ? 'text-foreground' : 'text-muted-foreground')}>
                {p.name}
                {p.optional && <span className="text-trait"> ·</span>}
              </span>
              <div className="mep-bar" />
            </div>
          ))}
        </div>
        <Button size="sm" className="mt-7 h-8 gap-1.5 px-3.5" onClick={() => setSetup(true)}>
          <Sparkles className="size-3.5" />
          {inRepo ? t('foundation.resume') : underway ? t('foundation.continue') : t('foundation.start')}
        </Button>
        {!inRepo && <p className="mt-2.5 text-note text-muted-foreground">{t('foundation.hint')}</p>}
      </section>

      {parts.length > 0 && (
        <section className="flex flex-col gap-1.5">
        <h3 className="text-ui font-medium">{t('foundation.parts')}</h3>
        <RowGroup>
          {parts.map((p) => (
            <div key={p.path} className="flex min-h-9 items-center gap-3 px-3 py-1.5">
              <span className="w-36 shrink-0 truncate font-mono text-note">{p.path}</span>
              <span className="min-w-0 flex-1 truncate text-ui">{p.role}</span>
              <span className="w-24 shrink-0 text-note text-muted-foreground" title={t('foundation.see')}>
                {p.see}
              </span>
              <span
                className="w-64 shrink-0 truncate text-right font-mono text-note text-muted-foreground"
                title={[p.install && `install: ${p.install}`, p.run && `run: ${p.run}`, p.verify && `verify: ${p.verify}`]
                  .filter(Boolean)
                  .join('\n')}
              >
                {[p.install && 'install', p.run && 'run', p.verify && 'verify'].filter(Boolean).join(' · ')}
              </span>
            </div>
          ))}
        </RowGroup>
        </section>
      )}

      {f.source !== null && (
        <section className="flex flex-col gap-1.5">
        <h3 className="text-ui font-medium">{t('foundation.texts')}</h3>
        <RowGroup>
          {TEXTS.map((name) => {
            const has = f.texts.includes(name)
            return (
              <div key={name} className="flex h-9 items-center gap-3 px-3">
                <StateIcon state={has ? 'done' : 'pending'} muted />
                <span className="font-mono text-note">.jarvis/{name}</span>
                {!has && <span className="text-note text-muted-foreground">{t('foundation.missing')}</span>}
              </div>
            )
          })}
          {!f.agents && <EmptyRow>AGENTS.md — {t('foundation.missing')}</EmptyRow>}
        </RowGroup>
        </section>
      )}

      {setup && <SetupView project={project} onClose={() => setSetup(false)} />}
    </div>
  )
}
