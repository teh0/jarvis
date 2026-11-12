// What a project's MCP page reads besides its own file: which variables reach its sessions, and Jarvis's servers for
// every project with whether each is switched off here.
import { useEffect, useState } from 'react'
import type { McpServer } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'
import { navigation } from '@/lib/navigation'

/**
 * Whether each variable reaches the project's sessions (its secrets, or the machine's environment),
 * read once the names are known and again when `tick` moves. Never a value.
 */
export function useEnvHas(names: string[], project: string, tick = 0): Record<string, boolean> {
  const [has, setHas] = useState<Record<string, boolean>>({})
  const key = [...new Set(names)].sort().join(',')
  useEffect(() => {
    if (key) void window.atelier.envHas(key.split(','), project).then(setHas)
  }, [key, project, tick])
  return has
}

export type Globals = { file: string; servers: Record<string, McpServer>; off: string[] }

/**
 * Jarvis's MCP servers for every project (main/mcp.ts globalFile), whether each works here, and the switch that turns
 * one off for this project. Added by asking me (`mcp_add`), never by a form. Read again whenever a session changes a list.
 */
export function useGlobalMcp(project: string): { globals: Globals | null; health: Record<string, McpHealth>; setOff: (name: string, off: boolean) => void } {
  const [globals, setGlobals] = useState<Globals | null>(null)
  const [health, setHealth] = useState<Record<string, McpHealth>>({})
  useEffect(() => {
    const read = (force = false): void => {
      void window.atelier.mcpGlobals(project).then(setGlobals)
      void window.atelier.mcpGlobalHealth(project, force).then(setHealth)
    }
    read()
    return window.atelier.onMcpChanged(() => read(true))
  }, [project])
  const setOff = (name: string, off: boolean): void =>
    void window.atelier
      .mcpSetOff(project, name, off)
      .then(() => setGlobals((g) => g && { ...g, off: off ? [...g.off, name] : g.off.filter((x) => x !== name) }))
  return { globals, health, setOff }
}

/**
 * Asks me for something about this project: a fresh discussion that starts on these words, opened beside the page so it
 * stays in view and shows what lands; where views can't sit side by side, the discussion takes the page's place.
 */
export function askJarvis(project: string, message: string): void {
  const nav = navigation.current
  if (nav?.askBeside) nav.askBeside(project, message)
  else nav?.startDiscussion(project, message)
}
