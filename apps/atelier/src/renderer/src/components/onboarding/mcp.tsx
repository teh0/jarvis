import { t } from '../../../../shared/i18n'
import { StateLabel } from '@/components/ui/state'
import { Plug } from '@/components/ui/icons'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import type { StepDef } from '@/components/onboarding/step'

/** The MCP tools every project gets, for now (tranche 3 replaces this file): a word that it comes soon. */
function McpBody(): React.JSX.Element {
  return (
    <RowGroup>
      <SettingsRow icon={Plug} label={t('onboarding.mcp.none')} description={t('onboarding.mcp.soon')}>
        <StateLabel state="pending" label={t('onboarding.later')} />
      </SettingsRow>
    </RowGroup>
  )
}

export const mcpStep: StepDef = { Body: McpBody }
