// The settings' section « Skills »: the map of the skills.
import { useEffect, useState } from 'react'
import { Idea } from '@/components/ui/icons'
import type { SkillNode } from '../../../../shared/skillMap'
import { t } from '../../../../shared/i18n'
import SkillTree from '@/components/settings/skillTree'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * Jarvis's skills in layers, from brain (Theo, 2026-10-15): what brain names, then what each of
 * them has under it — read from the skills, so it says what they really load. A doc, not a setting.
 */
function SkillMapSection(): React.JSX.Element {
  const [map, setMap] = useState<SkillNode | null | undefined>(undefined)
  useEffect(() => {
    void window.atelier.skillMap().then(setMap)
  }, [])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="flex h-11 shrink-0 items-center gap-2.5 border-b border-subtle px-5 text-heading font-semibold text-default">
        <Idea className="size-5 text-muted" aria-hidden />
        {t('settings.skills.mapTitle')}
      </h2>
      {map === undefined ? (
        <EmptyState inline>{t('settings.reading')}</EmptyState>
      ) : map === null ? (
        <EmptyState inline>{t('settings.skills.mapNone')}</EmptyState>
      ) : (
        <SkillTree root={map} />
      )}
    </div>
  )
}

export function SkillsSection(): React.JSX.Element {
  return <SkillMapSection />
}
