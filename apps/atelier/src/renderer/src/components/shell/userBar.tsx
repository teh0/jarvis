import { Avatar, githubPicture } from '@/components/ui/avatar'
import { t } from '../../../../shared/i18n'
import { Settings } from '@/components/ui/icons'
import { AiGauge } from '@/components/shell/aiGauge'
import { planName, usePlan } from '../../lib/plan'
import { Button } from '@/components/ui/button'
import { StateDot } from '@/components/ui/state-dot'

/**
 * The user bar (GLOSSARY.md, 'The screen'), as Discord's panel in Linear's calm (2026-11-03): one 48 px line over the
 * bottom of both left columns, on their ground, no card. You at its left — your GitHub face at 24 with its green dot,
 * your name at 14/500 over one quiet line at 12, the Claude plan (« Claude Max »), else « En ligne » —;
 * at its right, apart, the AI gauge and the gear of the settings (Theo, 2026-10-28: the music crammed in made it
 * « trop compact » — it went to the foot of the project column).
 */
export function UserBar({ account, onSettings }: { account: string | null; onSettings: () => void }): React.JSX.Element {
  const reading = usePlan()
  const name = account ?? t('shell.you')
  const plan = planName(reading?.plan ?? '')
  return (
    <div className="absolute bottom-2 left-2 z-20 flex h-12 w-user-bar items-center gap-2.5 rounded-control bg-column px-2 select-none">
      <span className="relative shrink-0">
        <Avatar name={name} src={githubPicture(account)} size={24} />
        <StateDot state="success" size="md" className="absolute -right-0.5 -bottom-0.5 ring-2 ring-bg-column" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm leading-tight font-medium text-default">{name}</span>
        <span className="truncate text-xs leading-tight text-muted">{plan ? t('shell.plan', { plan }) : t('shell.online')}</span>
      </div>
      <span className="flex shrink-0 items-center gap-1">
        <AiGauge reading={reading} />
        <Button
          variant="quiet"
          size="icon-sm"
          type="button"
          onClick={onSettings}
          title={`${t('shell.settings')}  (⌘,)`}
          aria-label={t('shell.settings')}
        >
          <Settings className="size-4.5" />
        </Button>
      </span>
    </div>
  )
}
