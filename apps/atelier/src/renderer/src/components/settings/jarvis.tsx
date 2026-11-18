// The settings' section 'Jarvis': its version and its updates.
import { useEffect, useState } from 'react'
import { Bot, RotateCw } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { Tabs } from '@/components/ui/tabs'
import { newer, type UpdateState } from '../../../../shared/update'
import { StateIcon } from '@/components/ui/state'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * Jarvis itself: its version, and its update ('local version', main/update.ts).
 * A newer `jarvis-v*` tag on the repo is built on this Mac, then swapped in.
 */
export function JarvisSection(): React.JSX.Element {
  const u = useUpdateState()
  const [language, setLanguage] = useState('French')
  useEffect(() => {
    void window.atelier.language().then(setLanguage)
  }, [])
  if (!u) return <SettingsSection icon={Bot} title={t('settings.sections.jarvis')}><RowGroup><EmptyState inline>{t('settings.reading')}</EmptyState></RowGroup></SettingsSection>
  const available = u.latest !== null && (u.dev || newer(u.latest, u.current.version))
  const v = u.latest ? `v${u.latest}` : ''
  const status =
    u.phase === 'checking'
      ? t('settings.jarvis.checking')
      : u.phase === 'building'
        ? t('settings.jarvis.building', { version: v })
        : u.phase === 'ready'
          ? u.dev
            ? t('settings.jarvis.readyDev', { version: v })
            : t('settings.jarvis.ready', { version: v })
          : u.phase === 'failed'
            ? t('settings.jarvis.failed', { error: u.error.split('\n')[0] })
            : u.latest === null && u.checkedAt
              ? t('settings.jarvis.noRelease')
              : available
                ? t('settings.jarvis.available', { version: v })
                : u.checkedAt
                  ? t('settings.jarvis.upToDate', { when: new Date(u.checkedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) })
                  : u.dev
                    ? t('settings.jarvis.devHint')
                    : ''
  return (
    <SettingsSection icon={Bot} title={t('settings.sections.jarvis')} lead={t('settings.jarvis.lead')}>
      <RowGroup>
        <SettingsRow label={t('settings.jarvis.language')} description={t('settings.jarvis.languageHelp')}>
          <Tabs role="radio" glide
            label={t('settings.jarvis.language')}
            value={language}
            tabs={[
              { id: 'French', name: 'Français' },
              { id: 'English', name: 'English' },
            ]}
            onChange={(v) => {
              setLanguage(v)
              void window.atelier.setLanguage(v)
            }}
          />
        </SettingsRow>
        <SettingsRow
          label={t('settings.jarvis.version')}
          description={
            <span className="font-mono">
              {u.dev
                ? t('settings.jarvis.fromRepo', { commit: u.current.commit })
                : t('settings.jarvis.builtFrom', { commit: u.current.commit, date: new Date(u.current.builtAt).toLocaleDateString('fr-FR') })}
            </span>
          }
        >
          <span className="px-2 font-mono text-sm text-muted tabular-nums">{u.current.version}</span>
        </SettingsRow>
        <SettingsRow
          label={t('settings.jarvis.updates')}
          description={<span className={cn(u.phase === 'failed' && 'text-danger-text')}>{status}</span>}
        >
          {u.phase === 'building' ? (
            <StateIcon state="active" />
          ) : u.phase === 'ready' ? (
            <Button size="sm" onClick={() => void window.atelier.installUpdate()}>
              {u.dev ? t('settings.jarvis.installApps') : t('settings.jarvis.restart')}
            </Button>
          ) : available ? (
            <Button size="sm" onClick={() => void window.atelier.buildUpdate()}>
              {u.dev ? t('settings.jarvis.installBuild', { version: v }) : t('settings.jarvis.update', { version: v })}
            </Button>
          ) : (
            <Button variant="secondary" size="sm" disabled={u.phase === 'checking'} onClick={() => void window.atelier.checkUpdate()}>
              <RotateCw />
              {t('settings.jarvis.check')}
            </Button>
          )}
        </SettingsRow>
        {(u.phase === 'building' || u.phase === 'failed') && u.log.length > 0 && (
          <pre className="settings-open mx-3 my-3 max-h-48 overflow-auto rounded-md bg-input px-3 py-2 font-mono text-xs leading-4 text-muted">
            {u.log.slice(-12).join('\n')}
          </pre>
        )}
      </RowGroup>
    </SettingsSection>
  )
}

/** Where Jarvis's update stands, kept current by the main process. */
export function useUpdateState(): UpdateState | null {
  const [u, setU] = useState<UpdateState | null>(null)
  useEffect(() => {
    if (typeof window.atelier.updateState !== 'function') return
    void window.atelier.updateState().then(setU)
    return window.atelier.onUpdateState(setU)
  }, [])
  return u
}
