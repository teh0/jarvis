// The settings' section 'Editors': the editor files open in.
import { useEffect, useState } from 'react'
import { Code } from '@/components/ui/icons'
import { OnboardingTick } from '@/components/onboarding/marks'
import { setDefaultEditor, useEditors } from '@/lib/editors'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * The editors found, and the one opened by default — ⌘K, a ticket's 'Open'
 * button, the diff. The others stay one level down.
 */
export function EditorsSection(): React.JSX.Element {
  const { editors, defaultEditor } = useEditors()
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    void window.atelier.editors().then(() => setLoaded(true))
  }, [])
  return (
    <SettingsSection icon={Code} title={t('settings.sections.editors')} lead={t('settings.editors.lead')}>
      <RowGroup>
        {editors.map((e) => (
          <SettingsRow
            key={e.id}
            icon={Code}
            label={e.name}
            description={
              <span className="font-mono">
                {e.path.replace(/^\/Users\/[^/]+/, '~')}
                {e.opensAtLine ? '' : ` · ${t('settings.editors.noLineOpening')}`}
              </span>
            }
          >
            {e.id === defaultEditor?.id ? (
              <span className="flex h-8 items-center gap-1.5 px-2 text-sm text-muted">
                <OnboardingTick className="size-4" />
                {t('settings.editors.default')}
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => void setDefaultEditor(e.id)}>
                {t('settings.editors.makeDefault')}
              </Button>
            )}
          </SettingsRow>
        ))}
        {loaded && editors.length === 0 && <EmptyState inline>{t('settings.editors.none')}</EmptyState>}
        {!loaded && <EmptyState inline>{t('settings.reading')}</EmptyState>}
      </RowGroup>
    </SettingsSection>
  )
}
