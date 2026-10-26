import { useState } from 'react'
import { Loader2, Smartphone } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { t } from '../../shared/i18n'

/**
 * No device on screen yet: Jarvis starts one itself (serve-sim, serve-emu) and stops it when it quits.
 * A session that runs the app starts its own the same way, with its `device` tool.
 */
export function DeviceStart({ onStarted }: { onStarted: (url: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState<'ios' | 'android' | null>(null)
  const [failure, setFailure] = useState('')
  const start = (platform: 'ios' | 'android'): void => {
    setBusy(platform)
    setFailure('')
    void window.atelier.startDevice(platform).then((r) => {
      setBusy(null)
      if (r.ok) onStarted(r.url)
      else setFailure(r.reason || t('toolArea.deviceFailed'))
    })
  }
  return (
    <div className="m-auto flex max-w-[44ch] flex-col items-center gap-3 px-6 text-center">
      <p className="text-body text-muted-foreground">{busy ? t('toolArea.deviceStarting') : t('toolArea.noDevice')}</p>
      {failure && <p className="font-mono text-small text-state-danger-text">{failure}</p>}
      <div className="flex gap-2">
        <Button size="sm" className="h-7 gap-1.5 text-body" disabled={busy !== null} onClick={() => start('ios')}>
          {busy === 'ios' ? <Loader2 className="size-3.5 animate-spin" /> : <Smartphone className="size-3.5" />}
          {t('toolArea.startIos')}
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-body" disabled={busy !== null} onClick={() => start('android')}>
          {busy === 'android' && <Loader2 className="size-3.5 animate-spin" />}
          {t('toolArea.startAndroid')}
        </Button>
      </div>
    </div>
  )
}
