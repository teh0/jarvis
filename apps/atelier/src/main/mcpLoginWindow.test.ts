import { describe, expect, it, vi } from 'vitest'

const opened: string[] = []
vi.mock('electron', () => ({ shell: { openExternal: async (u: string) => void opened.push(u) } }))

describe('loginInBrowser: the sign-in page in the person own browser', () => {
  it('opens the page there and ends once the new token has landed', async () => {
    vi.useFakeTimers()
    const { loginInBrowser } = await import('./mcpLoginWindow')
    let tries = 0
    const page = loginInBrowser('https://mcp.railway.com/authorize?x=1', () => false, async () => ++tries >= 3)
    expect(opened).toEqual(['https://mcp.railway.com/authorize?x=1'])
    for (let i = 0; i < 3; i++) await vi.advanceTimersByTimeAsync(1500)
    expect(await page.done).toBe('reached')
    expect(tries).toBe(3)
    vi.useRealTimers()
  })

  it('stops watching once closed', async () => {
    vi.useFakeTimers()
    const { loginInBrowser } = await import('./mcpLoginWindow')
    const signedIn = vi.fn(async () => false)
    loginInBrowser('https://example.test/auth', () => false, signedIn).close()
    await vi.advanceTimersByTimeAsync(6000)
    expect(signedIn).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
