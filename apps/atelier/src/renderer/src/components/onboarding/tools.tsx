import { useEffect, useRef, useState } from 'react'
import type { ToolCheck, ToolName } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { stillMotion } from '@/components/ui/scene'
import { Check, Copy, RotateCw } from '@/components/ui/icons'
import ServiceMark from '@/components/project/serviceMark'
import { home, type StepDef, type StepBodyProps } from '@/components/onboarding/step'
import { OnboardingStatus } from '@/components/onboarding/marks'

/** Their names, as their makers write them. */
const NAMES: Record<ToolName, string> = { claude: 'Claude Code', gh: 'GitHub CLI', git: 'git', node: 'Node.js' }
/** Their marks, in one ink: a tool found lights up, its mark with it. */
const MARKS: Record<ToolName, string> = { claude: 'siClaude', gh: 'siGithub', git: 'siGit', node: 'siNodedotjs' }

const ORDER: ToolName[] = ['claude', 'gh', 'git', 'node']
const allThere = (l: ToolCheck[]): boolean => l.every((x) => x.path)
/** The least time I look before answering, so the rows are seen lighting up rather than already lit. */
const LOOK_MS = 700
/** How long each tool waits after the one before to light up (onboarding.css, `--i`). */
const STEP_MS = 220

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
 * One tool, dim while I look for it, a light passing over it; found, it lights up in its turn — its mark, its name, its
 * path — and its version comes with the check; missing, it says so in amber with the command that installs it.
 */
function ToolItem({ name, tool, i }: { name: ToolName; tool?: ToolCheck; i: number }): React.JSX.Element {
  const state = !tool ? 'looking' : tool.path ? 'found' : 'missing'
  return (
    <li className="scene-rise" style={{ '--i': i } as React.CSSProperties}>
      <div className="onboarding-tool flex flex-col gap-3 px-5 py-4" data-state={state} style={{ '--i': i } as React.CSSProperties}>
        <span className="flex items-center gap-4">
          <span className="onboarding-tool-mark flex size-9 shrink-0 items-center justify-center rounded-card border">
            <ServiceMark icon={MARKS[name]} tint="currentColor" size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-md font-medium text-strong">{NAMES[name]}</span>
            {tool?.path && <span className="truncate font-mono text-xs text-muted">{home(tool.path)}</span>}
          </span>
          {state === 'found' && <OnboardingStatus state="done" label={tool!.version ?? t('onboarding.tools.found')} mono={!!tool!.version} delay={i * STEP_MS + 260} />}
          {state === 'missing' && <OnboardingStatus state="waiting" label={t('settings.absent')} />}
        </span>
        {state === 'missing' && (
          <span className="flex items-center gap-2 pl-13">
            <code className="min-w-0 flex-1 truncate rounded-xs bg-base-lower px-2.5 py-1.5 font-mono text-xs text-default">{tool!.install}</code>
            <CopyCommand command={tool!.install} />
          </span>
        )}
      </div>
    </li>
  )
}

/**
 * The tools a session needs (main/tools.ts), lighting up one after the other as I find them: each its version and
 * path; a missing one the command that installs it, to copy; 'Check again' once it is installed.
 */
function ToolsBody({ report }: StepBodyProps): React.JSX.Element {
  const [tools, setTools] = useState<ToolCheck[] | null>(null)
  const [checking, setChecking] = useState(false)
  const opened = useRef(Date.now())
  const check = (): void => {
    setChecking(true)
    void window.atelier.onboarding
      .tools()
      .then((l) => {
        const wait = stillMotion() ? 0 : Math.max(0, LOOK_MS - (Date.now() - opened.current))
        setTimeout(() => (setTools(l), report(allThere(l))), wait)
      })
      .finally(() => setChecking(false))
  }
  useEffect(check, [])

  return (
    <div className="flex flex-col items-center gap-4">
      <ul className="onboarding-panel flex w-full flex-col">
        {ORDER.map((name, i) => (
          <ToolItem key={name} name={name} tool={tools?.find((y) => y.name === name)} i={i} />
        ))}
      </ul>
      {tools && !allThere(tools) && (
        <span className="scene-arrive flex flex-col items-center gap-2">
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
