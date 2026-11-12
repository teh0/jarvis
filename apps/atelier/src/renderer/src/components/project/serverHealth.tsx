import { useEffect, useState } from 'react'
import type { McpServer } from '../../../../shared/mcp'
import type { McpHealth } from '../../../../shared/mcpHealth'

/**
 * Whether each server of a repo really works (shared/mcpHealth.ts): read as the page opens and whenever the file as
 * written changes, tried again on « Revérifier » (`check(true)`) and once a token is pasted (`tick`). `checkedAt`: when
 * it was tried.
 */
export function useMcpHealth(
  repo: string,
  onDisk: Record<string, McpServer>,
  loaded: boolean,
  tick: number,
): { health: Record<string, McpHealth> | null; checking: boolean; checkedAt: string | undefined; check: (force: boolean) => void } {
  const [health, setHealth] = useState<Record<string, McpHealth> | null>(null)
  const [checking, setChecking] = useState(false)
  const check = (force: boolean): void => {
    if (typeof window.atelier.mcpHealth !== 'function') return
    setChecking(true)
    void window.atelier.mcpHealth(repo, force).then((h) => {
      setHealth(h)
      setChecking(false)
    })
  }
  useEffect(() => {
    if (loaded) check(tick > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onDisk, loaded, tick])
  const checkedAt = Object.values(health ?? {}).map((h) => h.checkedAt).sort()[0]
  return { health, checking, checkedAt, check }
}
