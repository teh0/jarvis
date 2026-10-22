import type { MissionRow } from '../../shared/entities'
import { t } from '../../shared/i18n'
import { Prose } from '@/components/design/prose'

/**
 * A mission's map, beside its conversation: what its brain declared with mission_write — the goal,
 * the decisions and who took them, what the tickets taught. Drawn as written: Jarvis decides nothing
 * of what is shown (the AI declares, the screen draws).
 */
export function MissionMap({ mission }: { mission: MissionRow }): React.JSX.Element {
  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto px-6 py-6">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-note text-muted-foreground">
          {t('mission.number', { n: mission.number })} · {t(`mission.status.${mission.status}`)}
        </span>
        {mission.title && <span className="text-[20px] leading-tight font-medium">{mission.title}</span>}
        {mission.goal && <p className="text-[15px] leading-snug text-foreground/85">{mission.goal}</p>}
      </div>
      <Section title={t('mission.decisions')} text={mission.decisions} />
      <Section title={t('mission.learned')} text={mission.learned} />
    </nav>
  )
}

function Section({ title, text }: { title: string; text: string }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2">
      <span className="text-note text-muted-foreground">{title}</span>
      {text.trim() ? <Prose text={text} /> : <span className="text-ui text-muted-foreground/60">{t('mission.nothing')}</span>}
    </section>
  )
}
