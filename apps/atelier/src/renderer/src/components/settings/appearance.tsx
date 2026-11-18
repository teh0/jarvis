// The settings' section 'Appearance': the theme and the density.
import { Palette } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { useAppearance } from '@/components/theme'
import { Swatches } from '@/components/ui/swatches'
import { DENSITIES, THEMES } from '../../../../shared/appearance'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { Tabs } from '@/components/ui/tabs'

/**
 * How Jarvis looks, as Discord's own settings: the theme in three swatches — Cendre, Sombre, Onyx —, each filled with
 * that theme's ground, and the density in three words; a choice shows at once and is kept for the next launch.
 */
export function AppearanceSection(): React.JSX.Element {
  const { appearance, change } = useAppearance()
  return (
    <SettingsSection icon={Palette} title={t('settings.sections.appearance')} lead={t('settings.appearance.lead')}>
      <RowGroup>
        <SettingsRow label={t('settings.appearance.theme')} description={t('settings.appearance.themeHelp')} className="py-3">
          <Swatches
            label={t('settings.appearance.theme')}
            value={appearance.theme}
            onChange={(theme) => change({ theme })}
            items={THEMES.map((id) => ({ id, name: t(`settings.appearance.themes.${id}`), fill: `theme-${id} bg-base-lower` }))}
          />
        </SettingsRow>
        <SettingsRow label={t('settings.appearance.density')} description={t('settings.appearance.densityHelp')}>
          <Tabs
            role="radio"
            glide
            label={t('settings.appearance.density')}
            value={appearance.density}
            onChange={(density) => change({ density })}
            tabs={DENSITIES.map((id) => ({ id, name: t(`settings.appearance.densities.${id}`) }))}
          />
        </SettingsRow>
      </RowGroup>
    </SettingsSection>
  )
}
