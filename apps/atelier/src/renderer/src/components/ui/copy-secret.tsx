// « Copy » for a secret: the main process puts its value on the clipboard; the screen never holds it.
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check, Copy } from '@/components/ui/icons'

/**
 * Copies a secret on a click (Theo, 2026-11-03: copy a token from one Jarvis to another). `copy` asks the main process,
 * which decrypts it onto the clipboard and empties it a minute later; the button says it worked, or that it couldn't.
 */
export function CopySecret({ copy, label }: { copy: () => Promise<boolean>; label?: string }): React.JSX.Element {
  const [done, setDone] = useState<'' | 'ok' | 'no'>('')
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(''), 2500)
    return () => clearTimeout(timer)
  }, [done])
  return (
    <Button variant="ghost" size="sm" type="button" title={t('copySecret.hint')} onClick={() => void copy().then((ok) => setDone(ok ? 'ok' : 'no'))}>
      {done === 'ok' ? <Check /> : <Copy />}
      {done === 'ok' ? t('copySecret.done') : done === 'no' ? t('copySecret.failed') : (label ?? t('copySecret.copy'))}
    </Button>
  )
}
