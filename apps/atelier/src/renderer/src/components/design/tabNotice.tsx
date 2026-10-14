import { cn } from 'cn'
import type { StateName } from './state'

/**
 * A tab that holds something to do (Theo, 2026-10-14): a small dot under its name, in the state's
 * colour — waiting on you (a question, a demo to test), or in error. The tab's container must be
 * `relative`. Nothing else changes on the tab: the dot is enough to make the eye come back to it.
 */
export function TabNotice({ state }: { state: StateName }): React.JSX.Element {
  const tone =
    state === 'error'
      ? 'bg-etat-danger shadow-[0_0_6px_var(--etat-danger)]'
      : state === 'active'
        ? 'bg-etat-actif shadow-[0_0_6px_var(--etat-actif)]'
        : 'bg-etat-attention shadow-[0_0_6px_var(--etat-attention)]'
  return <span aria-hidden className={cn('pointer-events-none absolute bottom-[4px] left-1/2 size-[5px] -translate-x-1/2 rounded-full', tone)} />
}
