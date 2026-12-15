// Continue a conversation on the phone, in the Claude app (main/away.ts): the button in its head.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { MobileSession } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { useLiveChat } from './atWork'
import { sentAgents } from './teamModel'
import { agentWorking } from './agentModel'

/**
 * « Continuer sur mon téléphone » (Theo, 2026-12-14: « continuer à parler dans une mission / conversation depuis l'app
 * mobile »): the session goes on in the Claude app, the thread here goes on showing it. Pressed while it's there: a
 * click takes it back. Only at rest: stepping aside would stop what runs.
 */
export function AwayButton({ chatKey, name }: { chatKey: string; name: string }): React.JSX.Element | null {
  const s = useLiveChat(chatKey)
  const [starting, setStarting] = useState(false)
  if (!s) return null
  const on = !!s.away
  const busy = s.busy || s.background.length > 0 || sentAgents(s).some(agentWorking)
  const empty = s.items.length === 0
  const label = starting ? t('conversation.away.starting') : on ? t('conversation.away.back') : busy ? t('conversation.away.busy') : empty ? t('conversation.away.empty') : t('conversation.away.go')
  // Not `disabled`: its tooltip says why it waits.
  const blocked = starting || (!on && (busy || empty))
  const go = async (): Promise<void> => {
    if (blocked) return
    if (on) return void window.atelier.chat.comeBack(chatKey)
    setStarting(true)
    try {
      await window.atelier.chat.away(chatKey, `Jarvis · ${name}`)
    } finally {
      setStarting(false)
    }
  }
  return (
    <Tooltip label={label}>
      <Button
        variant="quiet"
        size="icon-md"
        type="button"
        aria-label={label}
        aria-pressed={on}
        aria-busy={starting}
        aria-disabled={blocked}
        onClick={() => void go()}
        className={cn(on ? 'bg-selected text-active' : 'text-muted', blocked && 'opacity-50', starting && 'animate-pulse opacity-100')}
      >
        <MobileSession className="size-4" />
      </Button>
    </Tooltip>
  )
}
