import { describe, expect, it, vi } from 'vitest'
vi.mock('electron', () => ({ session: { fromPartition: () => ({}) } }))
import { PANES_CLOSED, PRELOAD } from './simPanes'

describe("serve-sim's panes", () => {
  const load = (config: unknown): { initialState?: { panes?: string[] } } => {
    const win: Record<string, unknown> = {}
    new Function('window', PANES_CLOSED)(win)
    win.__SIM_PREVIEW__ = config
    return win.__SIM_PREVIEW__ as { initialState?: { panes?: string[] } }
  }
  it('opens none when the page names none, keeping the rest of its config', () => {
    const c = load({ basePath: '/', execToken: 'x' }) as Record<string, unknown>
    expect(c.basePath).toBe('/')
    expect((c as { initialState: { panes: string[] } }).initialState.panes).toEqual([])
  })
  it('keeps the panes the page asked for itself', () => {
    expect(load({ initialState: { panes: ['tools'] } }).initialState?.panes).toEqual(['tools'])
  })
  it('runs the same code in the page through its preload', () => {
    const ran: string[] = []
    const require = () => ({ contextBridge: { executeInMainWorld: ({ func }: { func: () => void }) => ran.push(func.toString()) } })
    new Function('require', PRELOAD)(require)
    expect(ran[0]).toContain('__SIM_PREVIEW__')
  })
})
