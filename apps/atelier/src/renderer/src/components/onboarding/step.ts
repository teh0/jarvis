/**
 * One step of the welcome, as the frame (onboarding.tsx) plugs it in: `probe` reads at start whether it is already
 * satisfied (its check in the column), `Body` draws the page and `report`s when what it shows changes that.
 */
export type StepBodyProps = {
  /** the step is satisfied now, or no longer */
  report: (done: boolean) => void
}

export type StepDef = {
  /** a service's mark: the step's picture joins it to my face, and it stands beside the title */
  brand?: React.ReactNode
  probe?: () => Promise<boolean>
  Body: (p: StepBodyProps) => React.JSX.Element
}

/** A Mac path as people say it: '~/Sites'. */
export const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')
