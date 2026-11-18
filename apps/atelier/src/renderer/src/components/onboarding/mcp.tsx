import { useEffect, useRef, useState } from 'react'
import { CATALOGUE, catalogueOf, presentAs, type McpServer } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'
import { RECOMMENDED_MCP } from '../../../../shared/onboarding'
import { t } from '../../../../shared/i18n'
import { Pill } from '@/components/ui/pill'
import { Switch } from '@/components/ui/switch'
import ServiceMark from '@/components/project/serviceMark'
import LoginButton from '@/components/project/loginButton'
import type { StepBodyProps, StepDef } from '@/components/onboarding/step'
import { AccountCard, OnboardingStatus } from '@/components/onboarding/marks'
import { Plug } from '@/components/ui/icons'

const RECOMMENDED = CATALOGUE.find((c) => c.id === RECOMMENDED_MCP)!
/** Turned off during this welcome: not put back when the step opens again. */
let declined = false

/** A brand colour too dark to read on the welcome's dark ground (Sentry's, Next's) gives way to the strong ink. */
const legible = (tint?: string): string | undefined => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(tint ?? '')
  return m && 0.2126 * parseInt(m[1], 16) + 0.7152 * parseInt(m[2], 16) + 0.0722 * parseInt(m[3], 16) < 70 ? 'var(--text-strong)' : tint
}

/** A server in the list, as it does: tried, signed into in the browser when it asks, or in trouble. */
function ServerState({ name, health, delay = 0 }: { name: string; health?: McpHealth; delay?: number }): React.JSX.Element {
  if (!health) return <OnboardingStatus state="checking" />
  if (health.state === 'needs_login') return <LoginButton project="" name={name} />
  if (health.state === 'ok' || health.state === 'local') return <OnboardingStatus state="done" label={t('onboarding.mcp.added')} delay={delay} />
  return <OnboardingStatus state="waiting" label={t(`mcpSection.health.${health.state}`)} />
}

/**
 * The MCP servers every project's sessions get (Jarvis's list, main/mcp.ts globalFile). One I recommend whatever the
 * project — Context7, the libraries' docs — on as the step opens unless you turned it off; what ties to a stack or a
 * product (Sentry, Supabase…) is each project's setup, not here. Any other server already in the list, ticked. Another
 * one: ask for it in a conversation, the session installs it (skills/mcp-install).
 */
function McpBody({ report }: StepBodyProps): React.JSX.Element {
  const [servers, setServers] = useState<Record<string, McpServer> | null>(null)
  const [health, setHealth] = useState<Record<string, McpHealth>>({})
  const [busy, setBusy] = useState(false)
  const offered = useRef(false)
  useEffect(() => {
    const read = (): void => {
      void window.atelier.mcpGlobals().then((g) => {
        setServers(g.servers)
        report(Object.keys(g.servers).length > 0)
        // On by default: put in the list the first time the step reads it without it.
        if (!offered.current && !declined && !presentAs(RECOMMENDED, g.servers)) void window.atelier.mcpAddGlobal(RECOMMENDED.id)
        offered.current = true
      })
      void window.atelier.mcpGlobalHealth().then(setHealth)
    }
    read()
    return window.atelier.onMcpChanged(read)
  }, [])

  if (!servers)
    return (
      <div className="flex flex-col gap-3">
        <AccountCard key={0} face="checking" before={<ServiceMark icon={RECOMMENDED.icon} tint={legible(RECOMMENDED.tint)} size={24} />} name={RECOMMENDED.name} detail={t('onboarding.mcp.checking')} state="checking" />
      </div>
    )
  const name = presentAs(RECOMMENDED, servers)
  // The list answers by `mcp:changed`, which reads it again.
  const toggle = (on: boolean): void => {
    declined = !on
    setBusy(true)
    void (on ? window.atelier.mcpAddGlobal(RECOMMENDED.id) : window.atelier.mcpRemoveGlobal(name!)).finally(() => setBusy(false))
  }
  const others = Object.entries(servers).filter(([n]) => n !== name)
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex w-full flex-col gap-3">
        <AccountCard
          key={0}
          face={RECOMMENDED.id}
          before={<ServiceMark icon={RECOMMENDED.icon} tint={legible(RECOMMENDED.tint)} size={24} />}
          name={
            <span className="flex items-center gap-2">
              {RECOMMENDED.name}
              <Pill size="sm">{t('onboarding.mcp.recommended')}</Pill>
            </span>
          }
          detail={t('onboarding.mcp.context7')}
          state={name ? 'on' : 'off'}
          aside={
            <span className="flex shrink-0 items-center gap-3">
              {name && <ServerState name={name} health={health[name]} />}
              <Switch checked={!!name} disabled={busy} onCheckedChange={toggle} aria-label={RECOMMENDED.name} />
            </span>
          }
        />
        {others.map(([n, s], i) => {
          const c = catalogueOf(n)
          return (
            <AccountCard
              key={n}
              index={i + 1}
              face={n}
              before={<ServiceMark icon={c?.icon} tint={legible(c?.tint)} size={24} />}
              name={c?.name ?? n}
              detail={<span className="font-mono">{'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}</span>}
              state="on"
              aside={<ServerState name={n} health={health[n]} delay={(i + 1) * 90} />}
            />
          )
        })}
      </div>
      <span className="scene-rise pt-1 text-xs text-muted" style={{ '--i': others.length + 1 } as React.CSSProperties}>
        {t('onboarding.mcp.ask')}
      </span>
    </div>
  )
}

export const mcpStep: StepDef = {
  brand: <Plug className="text-default" />,
  probe: () => window.atelier.mcpGlobals().then((g) => Object.keys(g.servers).length > 0),
  Body: McpBody,
}
