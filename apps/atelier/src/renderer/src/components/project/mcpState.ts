// The one state a card of the MCP library says, and the one gesture it calls for: the most urgent first — a secret in
// plain text, then what keeps the server from working, then how it works.
import type { SecretKind } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'
import { t } from '../../../../shared/i18n'
import type { CardState } from './mcpCard'

/** What a state asks of you: a secret to move into a variable, a token to paste, one to replace, a sign-in in the browser, turning it on here. */
export type Need = 'toVariable' | 'token' | 'replace' | 'login' | 'turnOn' | null

/** How a server answered, as a card says it. */
export function healthState(h: McpHealth): { state: CardState; need: Need } {
  const word = t(`mcpSection.health.${h.state}`)
  switch (h.state) {
    case 'ok':
      return { state: { dot: 'success', word: h.tools === null ? word : t('mcpSection.health.okTools', { count: h.tools.length }) }, need: null }
    case 'missing_token':
      return { state: { dot: 'attention', word }, need: 'token' }
    case 'refused':
      return { state: { dot: 'danger', word }, need: 'replace' }
    case 'needs_login':
      return { state: { dot: 'attention', word }, need: 'login' }
    case 'local':
      return { state: { dot: 'neutral', word }, need: null }
    default:
      return { state: { dot: 'danger', word }, need: null }
  }
}

/**
 * A server of the project's file: a secret written in plain text first; then how it answered once tried; before
 * that, whether its tokens reach the sessions.
 */
export function repoState({ secret, health, vars, env }: { secret: SecretKind; health?: McpHealth; vars: string[]; env: Record<string, boolean> }): { state: CardState; need: Need } {
  if (secret === 'inline' || secret === 'argv') return { state: { dot: 'danger', word: t(`mcpSection.risk.${secret}`) }, need: 'toVariable' }
  if (health) return healthState(health)
  if (vars.some((v) => !env[v])) return { state: { dot: 'attention', word: t('mcpSection.health.missing_token') }, need: 'token' }
  return { state: { dot: 'neutral', word: vars.length ? t('mcpSection.tokenReady') : t('mcpSection.state.unchecked') }, need: null }
}

/** A server for every project: replaced here by the project's own, switched off here, else how it answered. */
export function globalState({ shadowed, off, health }: { shadowed: boolean; off: boolean; health?: McpHealth }): { state: CardState; need: Need } {
  if (shadowed) return { state: { dot: 'neutral', word: t('mcpSection.state.shadowed') }, need: null }
  if (off) return { state: { dot: 'neutral', word: t('mcpSection.state.off') }, need: 'turnOn' }
  if (!health) return { state: { dot: 'neutral', word: t('mcpSection.state.unchecked') }, need: null }
  // Its token is asked by the session that installs it (secret_request, for every project), not here.
  const s = healthState(health)
  return s.need === 'login' ? s : { ...s, need: null }
}

/** A service not installed: what made me propose it, or nothing; « I'm installing it » once you asked me. */
export function offerState({ because, asked }: { because?: string; asked: boolean }): CardState {
  if (asked) return { dot: 'active', word: t('mcpSection.state.asked'), live: true }
  return { dot: 'neutral', word: because ? t('mcpSection.state.proposed', { what: because }) : t('mcpSection.state.available') }
}
