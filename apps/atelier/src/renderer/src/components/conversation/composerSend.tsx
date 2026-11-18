// The box's last button: send, or stop while I work and nothing is written.
import { cn } from 'cn'
import { ArrowUp, Stop } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'

/**
 * Send, at the right of the box's bar: a ghost until there is something to send, then full in the ink — its arrow
 * rising into it as it fills (composer.css, loaded by the box). While I work and nothing is written, Stop in its place, coming in the same
 * way. Each change of state plays once; nothing moves under reduced motion.
 */
export function SendButton({ busy, ready, onSend, onStop }: { busy: boolean; ready: boolean; onSend: () => void; onStop: () => void }): React.JSX.Element {
  const stop = busy && !ready
  return (
    <Button
      variant={stop ? 'ghost' : ready ? 'primary' : 'quiet'}
      size="icon-sm"
      type="button"
      title={stop ? `${t('chatView.stop')} (Esc)` : `${t('chatView.send')} (↵)`}
      aria-label={stop ? t('chatView.stop') : t('chatView.send')}
      disabled={!stop && !ready}
      onClick={stop ? onStop : onSend}
      className="composer-send"
    >
      {/* Keyed by its state: the icon comes in again when it changes. */}
      <span key={stop ? 'stop' : ready ? 'ready' : 'idle'} className={cn('composer-send-icon flex', stop ? 'composer-send-stop' : ready && 'composer-send-ready')}>
        {stop ? <Stop className="size-4" /> : <ArrowUp className="size-4" />}
      </span>
    </Button>
  )
}
