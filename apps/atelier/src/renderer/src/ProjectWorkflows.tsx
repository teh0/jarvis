import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Checkbox } from '@/components/ui/checkbox'
import { SettingsSection, RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'
import {
  launchable,
  makeDefault,
  toggleWorkflow,
  type RepoSkill,
  type WorkflowChoice,
  type WorkflowSummary,
} from '../../shared/workflows'
import { t } from '../../shared/i18n'

/**
 * « Les workflows » of a project — the tunnel's step and the project page's
 * tab (.scratch/onboarding-tickets/issues/05, the validated mock-up on
 * `prototype/mise-en-place`): the atelier's workflow sheets, checked if a
 * ticket of the project can launch them, one of them by default; then the
 * skills the repo already carries, read-only, in gray. Nothing is installed,
 * nothing is copied into the repo. Every change is stored at once.
 */
export default function ProjectWorkflows({
  project,
  onCount,
}: {
  project: string
  /** the number of workflows a ticket can launch, for the tab */
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [sheets, setSheets] = useState<WorkflowSummary[] | null>(null)
  const [choice, setChoice] = useState<WorkflowChoice | null>(null)
  const [skills, setSkills] = useState<RepoSkill[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.atelier.projectWorkflows(project).then((r) => {
      setSheets(r.sheets)
      setChoice(r.choice)
      setSkills(r.skills)
    })
  }, [project])

  const names = (sheets ?? []).map((s) => s.name)
  const enabled = launchable(names, choice)
  const byDefault = enabled[0] ?? ''

  useEffect(() => {
    if (sheets) onCount?.(enabled.length)
  }, [sheets, enabled.length, onCount])

  const save = (next: WorkflowChoice): void => {
    setChoice(next)
    setError(null)
    window.atelier.setProjectWorkflows(project, next).catch((e: unknown) => {
      setError(t('workflowsStep.failed', { reason: e instanceof Error ? e.message : String(e) }))
    })
  }

  return (
    <>
      <SettingsSection title={t('workflowsStep.workflows')}>
        <RowGroup>
          {sheets === null && <EmptyRow>{t('settings.reading')}</EmptyRow>}
          {sheets !== null && sheets.length === 0 && <EmptyRow>{t('workflowsStep.none')}</EmptyRow>}
          {(sheets ?? []).map((w) => {
            const on = enabled.includes(w.name)
            // The last checked one stays: a project always has a workflow.
            const last = on && enabled.length === 1
            return (
              <label key={w.name} className="flex min-h-11 items-center gap-3 px-3 py-2">
                <Checkbox
                  checked={on}
                  disabled={last}
                  title={last ? t('workflowsStep.lastOne') : undefined}
                  onCheckedChange={(c) => save(toggleWorkflow(names, choice, w.name, c === true))}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-ui font-medium">{w.name}</span>
                  <span className="block truncate text-note text-muted-foreground">{w.detail}</span>
                </span>
                {on && (
                  <button
                    type="button"
                    disabled={byDefault === w.name}
                    onClick={(e) => {
                      e.preventDefault()
                      save(makeDefault(names, choice, w.name))
                    }}
                    className={cn(
                      'h-5 rounded-[4px] px-2 text-note outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                      byDefault === w.name ? 'bg-accent font-medium' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {byDefault === w.name ? t('workflowsStep.byDefault') : t('workflowsStep.makeDefault')}
                  </button>
                )}
              </label>
            )
          })}
        </RowGroup>
      </SettingsSection>

      <SettingsSection title={t('workflowsStep.skills')}>
        <RowGroup>
          {sheets !== null && skills.length === 0 && <EmptyRow>{t('workflowsStep.noSkills')}</EmptyRow>}
          {skills.map((s) => (
            <SettingsRow
              key={s.path}
              mono
              label={<span className="text-muted-foreground">{s.name}</span>}
              description={s.description ? <span className="line-clamp-1">{s.description}</span> : undefined}
            >
              <span className="font-mono text-note text-muted-foreground">{s.path}</span>
            </SettingsRow>
          ))}
        </RowGroup>
      </SettingsSection>
      {error && <p className="mt-3 text-ui text-etat-danger-texte">{error}</p>}
    </>
  )
}
