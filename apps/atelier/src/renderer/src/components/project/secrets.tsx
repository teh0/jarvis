import { useEffect, useState } from 'react'
import { FileText, Locked, Plus } from '@/components/ui/icons'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { openSettings } from '@/components/settings/window'
import { SecretControls, SecretDialog, SecretRow } from './secretDialog'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]
type EnvFile = Awaited<ReturnType<typeof window.atelier.secrets.envNames>>[number]

/**
 * A project's secrets, by who reads them (shared/vault.mjs), names only — a value goes in and never comes back:
 *   - « Ce projet »: Jarvis's vault for this project only, managed here;
 *   - « Reçus de tous tes projets »: the vault's global secrets, managed in the Coffre of the settings; here each is
 *     only switched off or on for this project;
 *   - the project's git-ignored `.env` files: the app's own variables, where they are — Jarvis copies none of them.
 */
export default function ProjectSecrets({ project }: { project: Project }): React.JSX.Element {
  const [list, setList] = useState<Secret[]>([])
  const [envs, setEnvs] = useState<EnvFile[]>([])
  // The window open: a new secret of this project, or the value of one replaced.
  const [editing, setEditing] = useState<{ name?: string } | null>(null)

  const read = (): void => {
    void window.atelier.secrets.list(project.path).then(setList)
    void window.atelier.secrets.envNames(project.path).then(setEnvs)
  }
  useEffect(read, [project.path])

  const own = list.filter((s) => s.scope === 'project')
  const global = list.filter((s) => s.scope === 'global')
  const where = `${t('secretRequest.to.vault')} · ${t('secretRequest.to.projectReach', { project: project.name })}`

  return (
    <div className="flex max-w-reading flex-col">
      <SettingsSection
        title={t('projectSecrets.project')}
        lead={t('projectSecrets.projectLead')}
        action={
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus />
            {t('projectSecrets.add')}
          </Button>
        }
      >
        <RowGroup>
          {own.length === 0 && <EmptyState inline>{t('projectSecrets.none')}</EmptyState>}
          {own.map((s) => (
            <SecretRow
              key={s.name}
              s={s}
              controls={
                <SecretControls
                  copy={() => window.atelier.secrets.copy('project', project.path, s.name)}
                  onReplace={() => setEditing({ name: s.name })}
                  onRemove={() => void window.atelier.secrets.remove('project', project.path, s.name).then(read)}
                />
              }
            />
          ))}
        </RowGroup>
      </SettingsSection>

      <SettingsSection
        title={t('projectSecrets.global')}
        lead={t('projectSecrets.globalLead')}
        action={
          <Button size="sm" variant="secondary" onClick={() => openSettings('vault')}>
            <Locked />
            {t('projectSecrets.openVault')}
          </Button>
        }
      >
        <RowGroup>
          {global.length === 0 && <EmptyState inline>{t('projectSecrets.noneGlobal')}</EmptyState>}
          {global.map((s) => (
            <SecretRow
              key={s.name}
              s={s}
              dim={s.off}
              controls={
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <Checkbox checked={!s.off} onCheckedChange={(v) => void window.atelier.secrets.setOff(project.path, s.name, v !== true).then(read)} />
                  {t('projectSecrets.here')}
                </label>
              }
            />
          ))}
        </RowGroup>
      </SettingsSection>

      <SettingsSection title={t('projectSecrets.env')} lead={t('projectSecrets.envLead')}>
        <RowGroup>
          {envs.length === 0 && <EmptyState inline>{t('projectSecrets.noneEnv')}</EmptyState>}
          {envs.map((e) => (
            <SettingsRow
              key={e.file}
              icon={FileText}
              mono
              label={e.file}
              description={
                <span className="flex flex-wrap gap-x-2 font-mono">
                  {e.names.length === 0 && <span className="font-sans">{t('projectSecrets.envEmpty')}</span>}
                  {e.names.map((n) => (
                    <span key={n.name} className={n.leaked_at ? 'text-danger-text' : undefined} title={n.leaked_at ? t('projectSecrets.leakedWhy') : undefined}>
                      {n.name}
                      {n.leaked_at && ` · ${t('projectSecrets.leaked')}`}
                    </span>
                  ))}
                </span>
              }
            />
          ))}
        </RowGroup>
      </SettingsSection>

      {editing && (
        <SecretDialog
          title={editing.name ? t('projectSecrets.replaceTitle', { name: editing.name }) : t('projectSecrets.add')}
          name={editing.name}
          where={where}
          onSave={(name, value) => window.atelier.secrets.set('project', project.path, name, value).then((r) => (r.ok && read(), r))}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
