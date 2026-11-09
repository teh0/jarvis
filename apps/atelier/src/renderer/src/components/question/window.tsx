import { t } from '../../../../shared/i18n'
import { StateDot } from '@/components/ui/state-dot'

/** A round's place in the window's head: '2 / 4' and a small round step per question, the answered ones green. */
export function RoundSteps({ at, count, done, bare = false }: { at: number; count: number; done: (k: number) => boolean; /** the steps alone, the place said elsewhere */ bare?: boolean }): React.JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-2.5" aria-label={t('questionCard.ofRound', { n: at + 1, count })}>
      {!bare && (
        <span className="font-mono text-xs text-muted tabular-nums">
          {at + 1} / {count}
        </span>
      )}
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: count }, (_, k) => (
          <StateDot key={k} size="md" state={k === at ? 'attention' : done(k) ? 'success' : 'idle'} />
        ))}
      </span>
    </span>
  )
}

/** A tile tinted with what is asked, its icon in that colour: the face of a window that isn't a question of mine. */
export function AskTile({ color, icon: Icon }: { color: string; icon: React.ComponentType<{ className?: string }> }): React.JSX.Element {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }} aria-hidden>
      <Icon className="size-4.5" />
    </span>
  )
}
