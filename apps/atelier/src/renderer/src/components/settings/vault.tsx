import { useEffect, useState } from 'react'
import { Locked, Plus } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { RowGroup, SettingsSection } from '@/components/settings/section'
import { SecretControls, SecretDialog, SecretRow } from '@/components/project/secretDialog'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]

/**
 * Settings › Coffre: Jarvis's vault for every project (shared/vault.mjs, scope `global`) — what Jarvis and its tools
 * need wherever they work: a service's token, a test account. Names only: a value is added or replaced, copied to the
 * clipboard by the main process, never shown. One added here reaches every project at once, the ones added later
 * too; a project may switch one off for itself (its Secrets tab). The app's own variables stay in each repo's `.env`.
 */
export function VaultSection(): React.JSX.Element {
  const [list, setList] = useState<Secret[] | null>(null)
  const [editing, setEditing] = useState<{ name?: string } | null>(null)
  const read = (): void => void window.atelier.secrets.list('').then((l) => setList(l.filter((s) => s.scope === 'global')))
  useEffect(read, [])
  const where = `${t('secretRequest.to.vault')} · ${t('secretRequest.to.globalReach')}`

  return (
    <SettingsSection
      icon={Locked}
      title={t('settings.vault.title')}
      lead={t('settings.vault.lead')}
      action={
        <Button size="sm" onClick={() => setEditing({})}>
          <Plus />
          {t('projectSecrets.add')}
        </Button>
      }
    >
      <RowGroup>
        {list && list.length === 0 && <EmptyState art="folder" small>{t('settings.vault.none')}</EmptyState>}
        {!list && <EmptyState inline>{t('settings.reading')}</EmptyState>}
        {(list ?? []).map((s) => (
          <SecretRow
            key={s.name}
            s={s}
            controls={
              <SecretControls
                copy={() => window.atelier.secrets.copy('global', '', s.name)}
                onReplace={() => setEditing({ name: s.name })}
                onRemove={() => void window.atelier.secrets.remove('global', '', s.name).then(read)}
              />
            }
          />
        ))}
      </RowGroup>
      {editing && (
        <SecretDialog
          title={editing.name ? t('projectSecrets.replaceTitle', { name: editing.name }) : t('projectSecrets.add')}
          name={editing.name}
          where={where}
          onSave={(name, value) => window.atelier.secrets.set('global', '', name, value).then((r) => (r.ok && read(), r))}
          onClose={() => setEditing(null)}
        />
      )}
    </SettingsSection>
  )
}
