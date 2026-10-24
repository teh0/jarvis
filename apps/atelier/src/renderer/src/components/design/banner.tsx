import { StateIcon } from './state'

/**
 * A "waiting on you" banner: a plain amber line, full width, under the page
 * header, with ONE action. It stays visible wherever you are in the page — tab,
 * scroll — because an agent that asks a question is blocked until it gets an
 * answer. No animation: amber is enough, and amber is used for nothing else
 * (docs/design/langage.md, « Bannière »).
 */
export function Banner({
  title,
  detail,
  action,
}: {
  title: string
  detail?: React.ReactNode
  action: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      role="status"
      className="flex h-9 shrink-0 items-center gap-2.5 border-b border-[var(--bureau-ambre-tete-bord)] bg-[image:var(--bureau-ambre-bandeau)] px-3"
    >
      <StateIcon state="waitingOnYou" />
      <span className="shrink-0 text-[12.5px] font-semibold text-[var(--bureau-ambre-encre)]">{title}</span>
      {detail && <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--bureau-encre-douce)]">{detail}</span>}
      {!detail && <span className="flex-1" />}
      {action}
    </div>
  )
}
