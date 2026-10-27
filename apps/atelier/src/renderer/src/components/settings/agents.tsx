// The settings' section « Agents »: the model and effort of each kind of session.
import { useEffect, useState } from 'react'
import { Brain, Check, ChevronDown, UserMultiple } from '@/components/design/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/design/settings'
import { SESSION_KINDS, type Effort, type ModelChoice, type SessionAgent, type SessionAgents } from '../../../../shared/models'

/**
 * Who works with which model: the sessions Jarvis launches (a discussion, the setup). The models are the
 * account's own list; the effort, what each model accepts.
 */
export function AgentsSection(): React.JSX.Element {
  const [sessions, setSessions] = useState<SessionAgents | null>(null)
  const [models, setModels] = useState<ModelChoice[] | null>(null)
  useEffect(() => {
    void window.atelier.sessionAgents().then(setSessions)
    void window.atelier.models().then(setModels)
  }, [])
  return (
    <SettingsSection icon={UserMultiple} title={t('settings.agents.sessions')} lead={t('settings.agents.sessionsHelp')}>
      <RowGroup>
        {SESSION_KINDS.map((k) => (
          <SettingsRow key={k} label={t(`settings.agents.session.${k}.label`)} description={t(`settings.agents.session.${k}.help`)}>
            {sessions && (
              <AgentChoice
                agent={sessions[k]}
                models={models}
                onChange={(a) => void window.atelier.setSessionAgents({ [k]: a }).then(setSessions)}
              />
            )}
          </SettingsRow>
        ))}
      </RowGroup>
    </SettingsSection>
  )
}

/** A model, from the account's list, and its effort when the model has one. */
function AgentChoice({
  agent,
  models,
  onChange,
}: {
  agent: SessionAgent
  models: ModelChoice[] | null
  onChange: (a: SessionAgent) => void
}): React.JSX.Element {
  const model = models?.find((m) => m.value === agent.model)
  const efforts = model?.efforts ?? []
  return (
    <div className="flex items-center gap-2">
      {efforts.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="quiet" size="sm" title={t('settings.agents.effort')}>
              <Brain />
              {t(`settings.agents.efforts.${agent.effort || 'auto'}`)}
              <ChevronDown className="size-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(['', ...efforts] as (Effort | '')[]).map((e) => (
              <DropdownMenuItem key={e || 'auto'} onSelect={() => onChange({ model: agent.model, effort: e })} className="justify-between gap-6">
                {t(`settings.agents.efforts.${e || 'auto'}`)}
                {e === agent.effort && <Check className="size-3.5" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" className="w-[160px] justify-between gap-2">
            <span className="truncate">{model?.name ?? agent.model}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-[360px] w-72 overflow-y-auto">
          {models === null && <div className="px-2 py-1.5 text-small text-muted">{t('settings.agents.loading')}</div>}
          {models?.map((m) => (
            <DropdownMenuItem
              key={m.value}
              onSelect={() => onChange({ model: m.value, effort: m.efforts.includes(agent.effort as Effort) ? agent.effort : '' })}
              className="flex items-start gap-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body">{m.name}</span>
                <span className="block text-small text-muted">{m.description}</span>
              </span>
              {m.value === agent.model && <Check className="mt-0.5 size-3.5 shrink-0" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
