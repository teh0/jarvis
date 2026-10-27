// The settings' section « Téléphone »: the Telegram bot and its steps.
import { useEffect, useState } from 'react'
import { Smartphone } from '@/components/design/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/design/settings'
import { StateIcon } from '@/components/design/state'
import { Checkbox } from '@/components/ui/checkbox'
import type { TelegramStatus } from '../../../../shared/telegram'
import { Count } from '@/components/ui/pill'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * Jarvis on the phone (main/telegram.ts): a Telegram bot in a private group with Topics, one topic per mission. The
 * bot's token goes in once, encrypted, never shown back; the group binds itself with the one-time code shown here.
 */
export function PhoneSection(): React.JSX.Element {
  const [s, setS] = useState<TelegramStatus | null>(null)
  const [token, setToken] = useState('')
  const [changing, setChanging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState('')
  useEffect(() => {
    void window.atelier.telegram.status().then(setS)
    return window.atelier.telegram.onStatus(setS)
  }, [])
  if (!s) return <SettingsSection icon={Smartphone} title={t('settings.sections.phone')}><RowGroup><EmptyState inline>{t('settings.reading')}</EmptyState></RowGroup></SettingsSection>
  const save = (): void => {
    setBusy(true)
    setRefusal('')
    void window.atelier.telegram
      .setToken(token)
      .then((r) => {
        if (r.ok) {
          setToken('')
          setChanging(false)
          void window.atelier.telegram.status().then(setS)
        } else setRefusal(t(`settings.phone.tokenError.${r.reason || 'refused'}` as 'settings.phone.tokenError.refused'))
      })
      .finally(() => setBusy(false))
  }
  const command = `/start ${s.code}`
  return (
    <>
      <SettingsSection id="bot" icon={Smartphone} title={t('settings.sections.phone')} lead={t('settings.phone.intro')}>
        <RowGroup>
          <SettingsRow label={t('settings.phone.token')} description={s.hasToken && !changing ? t('settings.phone.tokenStored', { bot: s.bot }) : t('settings.phone.tokenHelp')}>
            {s.hasToken && !changing && (
              <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
                {t('settings.phone.changeToken')}
              </Button>
            )}
          </SettingsRow>
          {(!s.hasToken || changing) && (
            <form
              className="mt-3 flex flex-col gap-2 px-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (token.trim() && !busy) save()
              }}
            >
              <div className="flex items-center gap-3">
                <Input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t('settings.phone.tokenPlaceholder')}
                  aria-label={t('settings.phone.token')}
                  autoComplete="off"
                  className="h-9 min-w-0 flex-1 font-mono text-small"
                />
                <Button type="submit" size="sm" disabled={!token.trim() || busy}>
                  {t('settings.phone.saveToken')}
                </Button>
              </div>
              {refusal && <span className="text-small text-danger-text">{refusal}</span>}
            </form>
          )}
          <SettingsRow label={t('settings.phone.on')} description={t('settings.phone.onHelp')}>
            <Checkbox
              checked={s.on}
              disabled={!s.hasToken}
              aria-label={t('settings.phone.on')}
              onCheckedChange={(v) => void window.atelier.telegram.setOn(v === true).then(() => window.atelier.telegram.status().then(setS))}
            />
          </SettingsRow>
          <SettingsRow
            label={t('settings.phone.group')}
            description={s.paired ? t('settings.phone.pairedHelp') : s.hasToken && s.on ? t('settings.phone.codeHelp') : t('settings.phone.waiting')}
          >
            {s.paired && (
              <>
                <span className="flex items-center gap-1.5 text-body">
                  <StateIcon state={s.error ? 'error' : 'done'} />
                  {t('settings.phone.pairedTo', { group: s.group })}
                </span>
                <Button variant="secondary" size="sm" onClick={() => void window.atelier.telegram.unlink().then(() => window.atelier.telegram.status().then(setS))}>
                  {t('settings.phone.unlink')}
                </Button>
              </>
            )}
          </SettingsRow>
          {!s.paired && s.hasToken && s.on && s.code && (
            <div className="mt-3 flex items-center gap-3 px-3">
              <Input readOnly value={command} aria-label={t('settings.phone.codeHelp')} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 font-mono text-small tracking-wider" />
              <Button variant="secondary" size="sm" onClick={() => window.atelier.copyToClipboard(command)}>
                {t('settings.phone.copy')}
              </Button>
            </div>
          )}
          {s.error && (
            <EmptyState inline className="text-danger-text">
              <span className="flex items-center gap-1.5">
                <StateIcon state="error" />
                {t(`settings.phone.error.${s.error}`)}
              </span>
            </EmptyState>
          )}
        </RowGroup>
      </SettingsSection>
      <SettingsSection id="steps" title={t('settings.phone.steps')}>
        <RowGroup>
          {(['step1', 'step2', 'step3', 'step4'] as const).map((k, i) => (
            <div key={k} className="flex min-h-9 items-center gap-3 px-3 py-1.5">
              <Count n={i + 1} className="text-default" />
              <span className="text-body text-default">{t(`settings.phone.${k}`)}</span>
            </div>
          ))}
        </RowGroup>
      </SettingsSection>
    </>
  )
}
