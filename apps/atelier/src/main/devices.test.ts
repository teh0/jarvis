import { describe, expect, it } from 'vitest'
import { announced, helperArgs, pickSimulator } from './devices'

describe('announced', () => {
  it('reads the address and the device from the last JSON line, past the startup chatter', () => {
    const out = 'Booting…\n{not json\n{"url":"http://127.0.0.1:3200","device":"ABC-123"}\n'
    expect(announced(out)).toEqual({ url: 'http://127.0.0.1:3200', device: 'ABC-123' })
  })
  it('says nothing when the helper gave no address', () => {
    expect(announced('error: no booted simulator\n')).toBeNull()
  })
})

describe('pickSimulator', () => {
  const phone = (udid: string, name: string, state = 'Shutdown') => ({ udid, name, state, isAvailable: true })
  it('leaves the choice to serve-sim when a simulator already runs', () => {
    expect(pickSimulator({ devices: { 'com.apple.CoreSimulator.SimRuntime.iOS-26-4': [phone('A', 'iPhone 17 Pro', 'Booted')] } })).toBe('')
  })
  it('takes the first iPhone of the newest iOS, by its identifier', () => {
    const list = {
      devices: {
        'com.apple.CoreSimulator.SimRuntime.iOS-18-5': [phone('OLD', 'iPhone 16 Pro')],
        'com.apple.CoreSimulator.SimRuntime.iOS-26-4': [phone('PAD', 'iPad Air'), phone('NEW', 'iPhone 17 Pro')],
        'com.apple.CoreSimulator.SimRuntime.watchOS-11-0': [phone('W', 'Apple Watch')],
      },
    }
    expect(pickSimulator(list)).toBe('NEW')
  })
})

describe('helperArgs', () => {
  it('streams iOS detached, on the port and the simulator given, if any', () => {
    expect(helperArgs('ios', '', '')).toEqual(['-y', 'serve-sim@0.1.47', '--detach', '-q'])
    expect(helperArgs('ios', 'UDID-1', '3149')).toEqual(['-y', 'serve-sim@0.1.47', '--detach', '-q', '--port', '3149', 'UDID-1'])
    expect(helperArgs('ios', '', 'abc')).toEqual(['-y', 'serve-sim@0.1.47', '--detach', '-q'])
  })
  it('starts Android by its emulator', () => {
    expect(helperArgs('android', 'Pixel', '3149')).toEqual(['-y', 'serve-emu', '-d', 'Pixel'])
  })
})
