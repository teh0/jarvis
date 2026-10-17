import { describe, expect, it } from 'vitest'
import { announced } from './devices'

describe('announced', () => {
  it('reads the address and the device from the last JSON line, past the startup chatter', () => {
    const out = 'Booting…\n{not json\n{"url":"http://127.0.0.1:3200","device":"ABC-123"}\n'
    expect(announced(out)).toEqual({ url: 'http://127.0.0.1:3200', device: 'ABC-123' })
  })
  it('says nothing when the helper gave no address', () => {
    expect(announced('error: no booted simulator\n')).toBeNull()
  })
})
