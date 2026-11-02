import { describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ active: '', loggedIn: true }))
vi.mock('./claudeAccounts.js', () => ({ activeAccount: () => state.active, loggedIn: async () => state.loggedIn }))

const { checkLogin, lostAccount, markFound, markLost, onLoginChange } = await import('./claudeLogin.js')

describe('whether Jarvis can reach Claude', () => {
  it('is down once Claude refuses the account, up again once it is logged back in, each change told once', async () => {
    const told = vi.fn()
    onLoginChange(told)
    state.active = 'work'
    markLost()
    markLost()
    expect(lostAccount()).toBe('work')
    expect(told).toHaveBeenCalledTimes(1)
    markFound()
    expect(lostAccount()).toBeNull()
    expect(told).toHaveBeenCalledTimes(2)
  })

  it('is down from the start when the account sessions run on is logged out', async () => {
    state.active = ''
    state.loggedIn = true
    await checkLogin()
    expect(lostAccount()).toBeNull()
    state.loggedIn = false
    await checkLogin()
    expect(lostAccount()).toBe('')
  })
})
