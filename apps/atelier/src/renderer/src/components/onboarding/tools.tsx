import { useEffect, useState } from 'react'
import type { ToolCheck, ToolName } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RowGroup, SettingsRow } from '@/components/settings/section'
import { Check, Copy, RotateCw, Terminal } from '@/components/ui/icons'
import { home, type StepDef, type StepBodyProps } from '@/components/onboarding/step'
import { OnboardingStatus } from '@/components/onboarding/marks'

/** Their names, as their makers write them. */
const NAMES: Record<ToolName, string> = { claude: 'Claude Code', gh: 'GitHub CLI', git: 'git', node: 'Node.js' }

const ORDER: ToolName[] = ['claude', 'gh', 'git', 'node']
const allThere = (l: ToolCheck[]): boolean => l.every((x) => x.path)

/** A missing tool's command, copied for the terminal; ticked a moment once copied. */
function CopyCommand({ command }: { command: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => void navigator.clipboard.writeText(command).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? t('onboarding.tools.copied') : t('onboarding.tools.copy')}
    </Button>
  )
}

/**
 * The tools a session needs (main/tools.ts): a row each, its version and path once found; a missing one says the
 * command that installs it, to copy; 'Check again' once it is installed.
 */
function ToolsBody({ report }: StepBodyProps): React.JSX.Element {
  const [tools, setTools] = useState<ToolCheck[] | null>(null)
  const [checking, setChecking] = useState(false)
  const check = (): void => {
    setChecking(true)
    void window.atelier.onboarding
      .tools()
      .then((l) => {
        setTools(l)
        report(allThere(l))
      })
      .finally(() => setChecking(false))
  }
  useEffect(check, [])

  // The four rows come one after the other while I look, each filled once its answer is in.
  return (
    <div className="flex flex-col gap-3">
      <RowGroup>
        {ORDER.map((name, i) => {
          const x = tools?.find((y) => y.name === name)
          return (
            <div key={name} className="onboarding-rise" style={{ '--i': i } as React.CSSProperties}>
            <SettingsRow icon={Terminal} label={NAMES[name]} description={<span className="font-mono">{!x ? '…' : x.path ? home(x.path) : x.install}</span>}>
              {!x ? (
                <OnboardingStatus state="checking" />
              ) : x.path ? (
                <OnboardingStatus state="done" label={x.version ?? t('onboarding.tools.found')} mono={!!x.version} delay={i * 90} />
              ) : (
                <>
                  <CopyCommand command={x.install} />
                  <OnboardingStatus state="waiting" label={t('settings.absent')} />
                </>
              )}
            </SettingsRow>
            </div>
          )
        })}
      </RowGroup>
      {tools && !allThere(tools) && (
        <span className="flex items-center gap-3">
          <Button variant="secondary" size="sm" disabled={checking} onClick={check}>
            <RotateCw />
            {checking ? t('onboarding.tools.checking') : t('onboarding.tools.again')}
          </Button>
          <span className="text-xs text-muted">{t('onboarding.tools.how')}</span>
        </span>
      )}
    </div>
  )
}

export const toolsStep: StepDef = {
  probe: () => window.atelier.onboarding.tools().then(allThere),
  Body: ToolsBody,
}
