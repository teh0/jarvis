import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { StateIcon } from '@/components/design/state'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import ProjectSession from './ProjectSession'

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

  useEffect(() => {
    const read = (): void => void window.atelier.foundation(project.path).then(setF)
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [project.path])

  if (!f) return <div />
  const parts = f.foundation?.parts ?? []
  const TEXTS = ['guardrails.md', 'product.md', 'architecture.md', 'sign-in.md', 'release.md']

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <p className="max-w-[68ch] flex-1 text-ui text-muted-foreground">
          {f.source === null
            ? t('foundation.none')
            : f.error
              ? t('foundation.broken', { error: f.error })
              : f.source === 'setup'
                ? t('foundation.fromSetup')
                : t('foundation.fromRepo')}
        </p>
        <Button size="sm" className="h-7 shrink-0 gap-1.5" onClick={() => setSetup(true)}>
          <Sparkles className="size-3.5" />
          {f.source === null ? t('foundation.start') : t('foundation.resume')}
        </Button>
      </div>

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

      {setup && <ProjectSession project={project} kind="setup" onClose={() => setSetup(false)} />}
    </div>
  )
}
