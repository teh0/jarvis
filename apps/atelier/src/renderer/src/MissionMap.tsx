import { cn } from 'cn'
import { TICKET_STEPS, type TicketRow } from '../../shared/entities'
import { t } from '../../shared/i18n'

/**
 * A ticket's steps as a row of cells, in their order: the passed ones full, the current one lit — in
 * the active tone while it runs, amber while it waits on you —, the rest barely there.
 */
export function StepStrip({ ticket: x, small = false }: { ticket: TicketRow; small?: boolean }): React.JSX.Element {
  const at = x.step ? TICKET_STEPS.indexOf(x.step) : -1
  return (
    <span className={cn('flex', small ? 'gap-[2px]' : 'gap-[3px]')} title={x.step ? t(`mission.step.${x.step}`) : undefined}>
      {TICKET_STEPS.map((s, i) => {
        const passed = x.status === 'shipped' || (i < at && x.status !== 'upcoming')
        const current = i === at && (x.status === 'running' || x.status === 'waiting')
        return (
          <span
            key={s}
            className={cn(
              small ? 'size-[5px]' : 'size-[7px]',
              x.status === 'dropped'
                ? 'bg-white/[0.06]'
                : current
                  ? x.status === 'waiting'
                    ? 'bg-etat-attention'
                    : 'bg-etat-actif'
                  : passed
                    ? 'bg-foreground/70'
                    : 'bg-white/[0.1]',
            )}
          />
        )
      })}
    </span>
  )
}
