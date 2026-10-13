import { t } from '../../shared/i18n'
import type { PrepStep, PrepStepState, Preparation } from '../../shared/preparation'
import { StateLabel, type StateName } from '@/components/design/state'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const STEP_STATE: Record<PrepStepState, StateName> = {
  pending: 'pending',
  running: 'active',
  done: 'done',
  failed: 'error',
}

/** A step's name, and what the machine runs for it (mono). */
function stepText(s: PrepStep): { name: string; command: string } {
  if (s.kind === 'worktree') return { name: t('ticketCapture.preparation.worktree'), command: t('ticketCapture.preparation.worktreeCommand') }
  if (s.kind === 'env') return { name: t('ticketCapture.preparation.env'), command: '' }
  const part = !s.part || s.part === '.' ? t('ticketCapture.preparation.root') : s.part
  return { name: t('ticketCapture.preparation.install', { part }), command: s.command ?? '' }
}

/**
 * What « Démarrer » waits for: the worktree, the env files, each part's install — a row per
 * step with its state, like the steps of a GitHub Actions run. It closes by itself when the
 * session starts; Esc only hides it (the preparation goes on).
 */
export default function PreparationDialog({
  preparation,
  open,
  onHide,
}: {
  preparation: Preparation | null
  open: boolean
  onHide: () => void
}): React.JSX.Element {
  const failed = preparation?.steps.some((s) => s.kind === 'install' && s.state === 'failed') ?? false
  return (
    <Dialog open={open && !!preparation} onOpenChange={(o) => !o && onHide()}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="text-page font-semibold">{t('ticketCapture.preparation.title')}</DialogTitle>
          <DialogDescription className="text-ui">{t('ticketCapture.preparation.detail')}</DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden rounded-md border">
          {preparation?.steps.map((s, i) => {
            const { name, command } = stepText(s)
            const running = s.state === 'running'
            return (
              <div key={i} className="flex h-8 items-center gap-2 border-b px-3 text-ui last:border-b-0">
                <StateLabel state={STEP_STATE[s.state]} showWord={false} />
                <span className={running ? 'shrink-0 text-foreground' : 'shrink-0 text-muted-foreground'}>{name}</span>
                {command && (
                  <span
                    className={`min-w-0 flex-1 truncate text-right font-mono text-note ${running ? 'text-foreground' : 'text-muted-foreground'}`}
                    title={command}
                  >
                    {command}
                  </span>
                )}
              </div>
            )
          })}
        </div>
        {failed && <p className="text-note text-muted-foreground">{t('ticketCapture.preparation.failed')}</p>}
      </DialogContent>
    </Dialog>
  )
}
