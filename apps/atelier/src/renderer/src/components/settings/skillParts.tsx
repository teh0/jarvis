// The pieces the skills page shares between its views.
import type { Step, StepPath } from '../../../../shared/flow'
import { Pressable } from '@/components/ui/pressable'

/** The step at a path, and the steps on the way to it. */
export function stepAt(root: Step, path: StepPath): Step[] {
  const chain = [root]
  for (const id of path.slice(1)) {
    const next = chain[chain.length - 1].steps.find((s) => s.id === id)
    if (!next) break
    chain.push(next)
  }
  return chain
}

/** A path in words: the titles from its workflow, « Mission › Un ticket › Relecture ». */
export function PathLink({ flows, path, onClick }: { flows: Step[]; path: StepPath; onClick: () => void }): React.JSX.Element {
  const root = flows.find((f) => f.id === path[0])
  if (!root) return <></>
  return (
    <Pressable onClick={onClick} className="block truncate rounded-xs py-0.5 text-left text-sm text-muted hover:text-default">
      {stepAt(root, path).map((s) => s.title).join(' › ')}
    </Pressable>
  )
}

/** A label above its value, as a detail panel reads. */
export function Field({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium text-faint">{label}</h3>
      {children}
    </section>
  )
}

export function Chip({ children, onClick }: { children: React.ReactNode; onClick?: () => void }): React.JSX.Element {
  return (
    <Pressable onClick={onClick} className="rounded-xs bg-input px-1.5 py-0.5 font-mono text-xs text-default hover:bg-surface-higher">
      {children}
    </Pressable>
  )
}

